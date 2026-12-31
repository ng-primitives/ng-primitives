import { FocusMonitor, FocusOrigin, InteractivityChecker } from '@angular/cdk/a11y';
import { ViewportRuler } from '@angular/cdk/scrolling';
import { DOCUMENT } from '@angular/common';
import {
  DestroyRef,
  Injector,
  NgZone,
  Provider,
  Signal,
  TemplateRef,
  Type,
  ViewContainerRef,
  computed,
  inject,
  isSignal,
  runInInjectionContext,
  signal,
} from '@angular/core';
import { ControlContainer } from '@angular/forms';
import {
  VirtualElement,
  arrow,
  autoUpdate,
  computePosition,
  flip,
  hide,
  offset,
  shift,
  size,
} from '@floating-ui/dom';
import { explicitEffect, fromResizeEvent, NgpFocusRestoration } from 'ng-primitives/internal';
import { injectDisposables, safeTakeUntilDestroyed, uniqueId } from 'ng-primitives/utils';
import { Subject, Subscription } from 'rxjs';
import { NgpFlip, NgpFlipOptions } from './flip';
import { NgpOffset } from './offset';
import { NgpHidingLayer, NgpOutsideHiding } from './outside-hiding';
import { CooldownOverlay, NgpOverlayCooldownManager } from './overlay-cooldown';
import { NgpDismissGuard, NgpOverlayRef, NgpOverlayRegistry } from './overlay-registry';
import { provideOverlayContext } from './overlay-token';
import { NgpPortal, createPortal } from './portal';
import { NgpPosition } from './position';
import { NgpMiddleware, NgpPlacement, NgpPositioningStrategy } from './positioning';
import {
  BlockScrollStrategy,
  CloseScrollStrategy,
  NoopScrollStrategy,
  ScrollStrategy,
} from './scroll-strategy';
import { NgpShift, NgpShiftOptions } from './shift';

/**
 * Bit values of the internal inject flags used by Angular's DI system. These are
 * part of Angular's ABI and are stable across versions 19+.
 * @see InjectFlags / InternalInjectFlags
 */
const HOST_FLAG = 1;
const SKIP_SELF_FLAG = 4;

/**
 * Check whether the given inject flags include `Host` or `SkipSelf` - the flags a
 * form directive uses when resolving its parent `ControlContainer`. Angular 20 and
 * earlier tagged `FormControlName`/`FormGroupName` lookups with `SkipSelf`; Angular
 * 21 tags them with `Host` instead (the flag `NgModel` has always used). Either flag
 * means "resolve the ancestor control container", the lookup the overlay intercepts.
 */
function hasHostOrSkipSelfFlag(flags: unknown): boolean {
  if (typeof flags === 'number') {
    return (flags & (HOST_FLAG | SKIP_SELF_FLAG)) !== 0;
  }
  if (flags != null && typeof flags === 'object') {
    return !!(flags as { host?: unknown }).host || !!(flags as { skipSelf?: unknown }).skipSelf;
  }
  return false;
}

/**
 * An injector wrapper that intercepts `ControlContainer` lookups carrying the
 * `Host` or `SkipSelf` flag and short-circuits them to `notFoundValue`.
 *
 * ## Why this is needed
 *
 * Angular's `lookupTokenUsingEmbeddedInjector` consults the embedded view's injector
 * before the element-injector walk for these lookups. A form directive resolving its
 * parent `ControlContainer` (`FormControlName`, `FormGroupName`, `NgModel`) reaches
 * this injector; if it returns the delegate's `ControlContainer: null` record, that
 * `null` short-circuits the lookup and the element-injector walk never runs, so a
 * `formControlName` declared inside an inner form within the overlay can no longer
 * find that inner form and throws NG01050.
 *
 * Angular 20 and earlier tagged `FormControlName`/`FormGroupName` lookups with
 * `SkipSelf`; Angular 21 tags them with `Host` (the flag `NgModel` has always used),
 * so the intercept must cover both flags.
 *
 * ## The fix
 *
 * For `ControlContainer` + `Host`/`SkipSelf`, return `notFoundValue` so the
 * element-injector walk runs and finds an inner form's `ControlContainer` when one
 * exists. To stop a control with **no** inner form from escaping to the *outer*
 * form, each overlay-content root directive (`NgpPopover`, `NgpTooltip`, `NgpMenu`,
 * …) applies `provideControlContainerIsolation()` (a `ControlContainer: null` at
 * element level): an inner form sits closer in the injector chain and still wins,
 * while a bare control resolves to `null` there instead of leaking the outer form.
 *
 * @see https://github.com/angular/angular/issues/57390
 * @see https://github.com/ng-primitives/ng-primitives/issues/677
 * @internal
 */
class EmbeddedViewInjector extends Injector {
  constructor(private readonly delegate: Injector) {
    super();
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  get(token: any, notFoundValue?: any, flags?: any): any {
    if (token === ControlContainer && hasHostOrSkipSelfFlag(flags)) {
      return notFoundValue;
    }
    return this.delegate.get(token, notFoundValue, flags);
  }
}

/**
 * Normalise a `boolean | options | undefined` middleware config to its options object, or
 * `undefined` when the middleware is disabled. Both middleware are enabled by default.
 */
function resolveOverflowOptions<T extends NgpFlipOptions | NgpShiftOptions>(
  config: boolean | T | undefined,
): T | undefined {
  if (config === false) {
    return undefined;
  }

  return config === true || config === undefined ? ({} as T) : config;
}

/** Read an option that is given either as a plain value or as a signal. */
function readOption<T>(option: T | Signal<T>): T {
  return isSignal(option) ? option() : option;
}

/**
 * Configuration options for creating an overlay
 * @internal
 */
export interface NgpOverlayConfig<T = unknown> {
  /**
   * Content to display in the overlay (component or template). Read whenever the
   * overlay opens, and while it is open a change swaps the rendered content, so a
   * trigger can hand over an input signal and let it change.
   *
   * Clearing it closes the overlay immediately - there is nothing left to render, so
   * neither the hide delay nor the exit animation applies - and an overlay with no
   * content will not open.
   */
  content: Signal<NgpOverlayContent<T> | null | undefined>;

  /**
   * Capture the lifetime of the trigger and its owning overlay when opening.
   * @internal
   */
  captureOpenGuard?: () => () => boolean;

  /** The element that triggers the overlay */
  triggerElement: HTMLElement;

  /**
   * The element to use for positioning the overlay (if different from trigger).
   *
   * Pass a signal to re-anchor an overlay that is already open - a plain element is
   * read once, when the overlay is created, and never revisited.
   */
  anchorElement?: Element | null | Signal<Element | null | undefined>;

  /** The injector to use for creating the portal */
  injector: Injector;
  /** ViewContainerRef to use for creating the portal */
  viewContainerRef: ViewContainerRef;

  /** Context data to pass to the overlay content */
  context?: Signal<T | undefined>;

  /**
   * Container element or selector to attach the overlay to (defaults to document.body).
   * A signal is re-resolved each time the overlay opens; an open overlay is not moved.
   */
  container?: HTMLElement | string | null | Signal<HTMLElement | string | null | undefined>;

  /** Preferred placement of the overlay relative to the trigger. */
  placement?: Signal<NgpPlacement>;

  /**
   * Offset distance between the overlay and trigger. Can be a number or an object with
   * axis-specific offsets. Pass a signal to move an open overlay when it changes.
   */
  offset?: NgpOffset | Signal<NgpOffset>;

  /** Shift configuration to keep the overlay in view. Can be a boolean, an object with options, or undefined */
  shift?: NgpShift;

  /** Whether to enable flip behavior when space is limited, or an object with flip options */
  flip?: NgpFlip;

  /** Delay before showing the overlay in milliseconds. A signal is read on each show. */
  showDelay?: number | Signal<number>;

  /** Delay before hiding the overlay in milliseconds. A signal is read on each hide. */
  hideDelay?: number | Signal<number>;

  /** Whether the overlay should be positioned with fixed or absolute strategy */
  strategy?: NgpPositioningStrategy;

  /** The scroll strategy to use for the overlay */
  scrollBehaviour?: 'reposition' | 'block' | 'close';
  /** Whether to close the overlay when clicking outside, or a guard function */
  closeOnOutsideClick?: NgpDismissGuard<Element>;
  /** Whether to close the overlay when pressing escape, or a guard function */
  closeOnEscape?: NgpDismissGuard<KeyboardEvent>;
  /**
   * Whether the overlay is modal: while it is open the rest of the page is `inert`, and a press
   * outside it only closes it. Read each time the overlay opens.
   * @default false
   */
  modal?: boolean | Signal<boolean>;

  /**
   * Whether to restore focus to the trigger element when hiding the overlay.
   * Can be a boolean or a signal that returns a boolean.
   */
  restoreFocus?: boolean | Signal<boolean>;

  /**
   * Optional callback to update an external close origin signal.
   * Called when the overlay is hidden with the focus origin.
   * @internal
   */
  onClose?: (origin: FocusOrigin) => void;

  /**
   * Asked before a show or hide takes effect, once any delay has passed. Returning false
   * leaves the overlay as it is, so a trigger whose open state is bound can report the
   * request and wait for the binding instead. Closes the overlay cannot refuse - its trigger
   * disappearing, its content being cleared, its parent closing - are not asked.
   * @internal
   */
  requestOpenChange?: (open: boolean) => boolean;

  /**
   * Whether the owner's open state is bound. `requestOpenChange` is only asked while it is, so
   * an overlay whose open state is not bound opens and closes as it would without the hook.
   * Defaults to bound whenever `requestOpenChange` is set.
   * @internal
   */
  isOpenControlled?: () => boolean;

  /** Additional middleware for floating UI positioning */
  additionalMiddleware?: NgpMiddleware[];

  /** Additional providers */
  providers?: Provider[];

  /** Whether to track the trigger element position on every animation frame. Useful for moving elements like slider thumbs. */
  trackPosition?: boolean;

  /**
   * Programmatic position for the overlay. When provided, the overlay will be positioned
   * at these coordinates instead of anchoring to the trigger element.
   * Use with trackPosition for smooth cursor following.
   */
  position?: Signal<NgpPosition | null>;

  /**
   * If true, clicks on the trigger element count as outside clicks for dismiss purposes.
   * Useful for context menus where the trigger area is large and clicks on it should dismiss the menu.
   */
  treatTriggerClickAsOutside?: boolean;

  /**
   * Overlay type identifier. Overlays of the same type share a cooldown
   * period. For example, 'tooltip' ensures quickly moving between tooltips shows
   * the second one immediately without the showDelay.
   */
  overlayType?: string;

  /**
   * Whether the overlay opens on hover or focus rather than a press. A dialog's backdrop click
   * then closes the dialog instead of this overlay.
   * @internal
   */
  passive?: boolean;

  /**
   * When true, hiding the overlay removes its content from the DOM but keeps the
   * underlying component/view instance alive in memory instead of destroying it -
   * a later `show()` re-inserts the same instance rather than creating a new one, so
   * the content is not re-instantiated and any one-time setup is not repeated.
   * The kept-alive view stays attached to change detection while it is hidden.
   *
   * Read on each hide, so a trigger can hand over an input signal and let it change.
   * @default false
   */
  keepMounted?: Signal<boolean>;

  /**
   * Cooldown duration in milliseconds.
   * When moving from one overlay of the same type to another within this duration,
   * the showDelay is skipped for the new overlay.
   * @default 300
   */
  cooldown?: number;
}

/** Type for overlay content which can be either a template or component */
export type NgpOverlayContent<T> = TemplateRef<NgpOverlayTemplateContext<T>> | Type<unknown>;

/**
 * Where focus goes when an overlay closes: an element, `false` to leave focus alone, `null` for
 * the default (the element focused when it opened, usually the trigger), or `true` for the
 * default even where the overlay does not restore focus on its own. A function receives the
 * close origin.
 */
export type NgpOverlayFinalFocus =
  | boolean
  | HTMLElement
  | ((origin: FocusOrigin) => HTMLElement | boolean | null);

/** Context for template-based overlays */
export type NgpOverlayTemplateContext<T> = {
  $implicit: T;
};

interface NgpPanelParent {
  id: string;
  overlay: NgpOverlayRef;
}

/** A view that `keepMounted` keeps alive while the overlay is closed. */
interface KeptMountedView<T> {
  portal: NgpPortal;
  content: NgpOverlayContent<T>;
  outletElement: HTMLElement | null;
}

interface OverlayAttachment<T> {
  isCurrent: () => boolean;
  portal?: NgpPortal;
  /** The kept-mounted view being put back, if this attach reuses one. */
  reused?: KeptMountedView<T>;
  releaseOwner?: () => void;
  close?: () => void;
}

interface OverlayCloseFocus {
  outsidePressTarget?: Element;
  triggerGone?: boolean;
  forceRestore?: boolean;
  onlyIfInside?: boolean;
}

interface OverlayOpenRequest {
  isCurrent: () => boolean;
  /** Where the press that asked for the open landed, if one did. */
  press: Element | null;
  /** Whether the owner is among those who asked. */
  fromOwner: boolean;
  /** Set while the owner is asked, so an open it makes in answer is a request of its own. */
  asking?: boolean;
  cancelTimer?: () => void;
  resolvers: (() => void)[];
}

/**
 * NgpOverlay manages the lifecycle and positioning of overlay UI elements.
 * It abstracts the common behavior shared by tooltips, popovers, menus, etc.
 * @internal
 */
export class NgpOverlay<T = unknown> implements CooldownOverlay {
  private readonly disposables = injectDisposables();
  private readonly document = inject(DOCUMENT);
  private readonly viewportRuler = inject(ViewportRuler);
  private readonly destroyRef = inject(DestroyRef);
  private readonly ngZone = inject(NgZone);
  private readonly viewContainerRef: ViewContainerRef;
  private readonly focusMonitor = inject(FocusMonitor);
  private readonly interactivityChecker = inject(InteractivityChecker);
  private readonly focusRestoration = inject(NgpFocusRestoration);
  private readonly cooldownManager = inject(NgpOverlayCooldownManager);
  private readonly registry = inject(NgpOverlayRegistry);
  private readonly outsideHiding = inject(NgpOutsideHiding);

  /** The `inert` layer while a modal overlay is open. */
  private hidingLayer: NgpHidingLayer | null = null;
  /** Access any parent overlays */
  private readonly parentOverlay = inject(NgpOverlay, { optional: true });
  /** Signal tracking the portal instance */
  private readonly portal = signal<NgpPortal | null>(null);
  /** The dedicated outlet element registered by the overlay directive (e.g. NgpMenu) */
  private registeredOutletElement: HTMLElement | null = null;
  /** The content the current portal was built from, to tell a real change from a repeat */
  private renderedContent: NgpOverlayContent<T> | null = null;

  /** Signal tracking the overlay position */
  readonly position = signal<{ x: number | undefined; y: number | undefined }>({
    x: undefined,
    y: undefined,
  });

  /**
   * Determine if the overlay has been positioned
   * @internal
   */
  readonly isPositioned = computed(
    () => this.position().x !== undefined && this.position().y !== undefined,
  );

  /** Signal tracking the trigger element width */
  readonly triggerWidth = signal<number | null>(null);

  /** The transform origin for the overlay */
  readonly transformOrigin = signal<string>('center center');

  /** Signal tracking the available width before the overlay overflows the viewport */
  readonly availableWidth = signal<number | null>(null);

  /** Signal tracking the available height before the overlay overflows the viewport */
  readonly availableHeight = signal<number | null>(null);

  private availableSizePrefix: string | null = null;

  /** Signal tracking the final placement of the overlay */
  readonly finalPlacement = signal<NgpPlacement | undefined>(undefined);

  /** Whether the reference element is clipped out of view, e.g. scrolled out of its container */
  readonly referenceHidden = signal(false);

  /** Function to dispose the positioning auto-update */
  private disposePositioning?: () => void;

  /**
   * Bumped by every positioning pass and every teardown. Passes run concurrently, so one
   * that resolves after a newer pass or a close drops its result instead of overwriting.
   */
  private positionPass = 0;

  private readonly openGeneration = signal(0);
  private readonly closeRequested = signal(false);

  // The same request owns the show delay and the synchronous portal attach.
  private opening: OverlayOpenRequest | null = null;
  private attaching: OverlayAttachment<T> | null = null;

  // While swapping content, the overlay stays open even though neither portal is mounted.
  private readonly replacement = signal<{ previousPortal: NgpPortal; hadFocus: boolean } | null>(
    null,
  );

  /** Timeout handle for hiding the overlay */
  private closeTimeout?: () => void;

  /** Portal currently being destroyed (for cancel support during exit animations) */
  private destroyingPortal: NgpPortal | null = null;
  // Bumped by every close and cancelled close: a reopened overlay closes again on the same
  // portal, so the portal alone cannot tell a stale close from the current one.
  private closeRun = 0;

  /**
   * Portal kept alive (detached from the DOM but not destroyed) after a keepMounted hide,
   * with the content it was built from so a later show can check it is still reusable.
   * The registered outlet is kept too: the reused view does not construct its directive
   * again, so nothing would re-register it.
   */
  private keptMounted: KeptMountedView<T> | null = null;

  /**
   * The container the current open attached into. A content swap while open re-attaches
   * here rather than re-resolving `config.container`, so a container change never moves
   * an open overlay - it takes effect on the next open.
   */
  private openContainer: HTMLElement | null = null;

  /** The `dir` that `syncDirection` gave each element, to tell it from one set by the author. */
  private readonly appliedDirections = new WeakMap<HTMLElement, string>();

  /** This overlay's place in the registry stack, restored when a close is interrupted. */
  private registryOrder?: number;

  /**
   * Whether the overlay itself has been torn down. A hide already in flight when that happens
   * finishes on its own clock, so it checks this before keeping its view mounted for reuse.
   */
  private forceDestroyed = false;

  /** Where focus goes on close, as set by the overlay's content. */
  private finalFocus: NgpOverlayFinalFocus | null = null;

  /** Whether the content let go of `finalFocus` while open, so it is dropped once closed. */
  private finalFocusReleased = false;

  /** The element focused when the overlay opened, where focus returns on close. */
  private focusBeforeOpen: HTMLElement | null = null;

  /** Whether a press opened the overlay, which then decides where focus returns. */
  private openedByPress = false;

  /**
   * The last request `requestOpenChange` declined. The show or hide with which the owner answers
   * it (`fromOwner`) handles focus as the request itself would have. `isOpenChangeAllowed()`
   * sets it, and only `takeDeclinedRequest()` reads and clears it.
   */
  private declinedRequest: DeclinedRequest | null = null;

  /** Signal tracking whether the overlay is open */
  readonly isOpen = signal(false);

  /**
   * Whether the overlay is on its way out: `isOpen()` stays true until the exit
   * animation ends, while this is true from the moment the close starts.
   */
  readonly isClosing = computed(
    () =>
      this.isOpen() &&
      this.portal() === null &&
      (this.replacement() === null || this.closeRequested()),
  );

  /** The mounted cycle, including when a close and reopen share one render. @internal */
  readonly activeOpenGeneration = computed(() =>
    this.isOpen() && !this.isClosing() && !this.closeRequested() ? this.openGeneration() : null,
  );

  /** A unique id for the overlay */
  readonly id = signal<string>(uniqueId('ngp-overlay'));

  /**
   * Signal tracking the focus origin used to close the overlay.
   * Updated when hide() is called.
   * @internal
   */
  readonly closeOrigin = signal<FocusOrigin>('program');

  /** The aria-describedby attribute for accessibility */
  readonly ariaDescribedBy = computed(() => (this.isOpen() ? this.id() : undefined));

  /** The scroll strategy */
  private scrollStrategy = new NoopScrollStrategy();

  /**
   * An observable that emits when the overlay is closing - as soon as a hide starts, or while
   * the owner's open state is bound, once `requestOpenChange` has allowed the close.
   */
  readonly closing = new Subject<void>();

  /** Where the outside press that the close now under way answers landed, if one did. */
  private closingPress: Element | null = null;

  /**
   * Signal tracking whether the current transition is instant due to cooldown.
   * When true, CSS can skip animations using the data-instant attribute.
   */
  readonly instantTransition = signal(false);

  /**
   * The configured anchor as given, kept in a signal of its own so `updateConfig()`
   * can replace it wholesale - including swapping between an element and a signal.
   */
  private readonly anchorSource = signal<NgpOverlayConfig<T>['anchorElement']>(undefined);

  /**
   * The anchor resolved to an element, so a caller passing an element, a caller passing
   * a signal, and a later `updateConfig()` are all handled the same way downstream.
   */
  private readonly anchorElement = computed(() => {
    const source = this.anchorSource();
    return isSignal(source) ? source() : source;
  });

  /**
   * Resize monitoring for the current reference element. Held so it can be moved to a
   * new element when the anchor changes.
   */
  private resizeSubscription?: Subscription;

  /** The element resizeSubscription is currently watching. */
  private monitoredElement?: Element;

  /**
   * The reference the anchor-bound bindings were last built against. Kept apart from
   * `monitoredElement` so that whether the anchor has moved is not answered by where the
   * resize observer happens to be pointed - they agree today, and a second reason to move
   * the observer would silently stop anchor changes being noticed at all.
   */
  private boundReference?: Element;

  /** Store the arrow element */
  private arrowElement: HTMLElement | null = null;

  /** Store the arrow padding signal */
  private arrowPadding: Signal<number | undefined> | undefined = undefined;

  /** @internal The position of the arrow */
  readonly arrowPosition = signal<{ x: number | undefined; y: number | undefined }>({
    x: undefined,
    y: undefined,
  });

  /** @internal The injector of the trigger this overlay was opened from. */
  get triggerInjector(): Injector {
    return this.config.injector;
  }

  /**
   * Creates a new overlay instance
   * @param config Initial configuration for the overlay
   * @param destroyRef Reference for automatic cleanup
   */
  constructor(private config: NgpOverlayConfig<T>) {
    // we cannot inject the viewContainerRef as this can throw an error during hydration in SSR
    this.viewContainerRef = config.viewContainerRef;

    this.anchorSource.set(config.anchorElement);

    // Listen for placement signal changes to update position
    // eslint-disable-next-line @angular-eslint/no-uncalled-signals -- checking whether the optional signal was provided, not its value
    if (config.placement !== undefined) {
      explicitEffect([config.placement], () => this.updatePosition());
    }

    // Listen for offset signal changes to update position
    if (isSignal(config.offset)) {
      explicitEffect([config.offset], () => this.updatePosition());
    }

    // Listen for position signal changes to update position
    // eslint-disable-next-line @angular-eslint/no-uncalled-signals -- checking whether the optional signal was provided, not its value
    if (config.position !== undefined) {
      explicitEffect([config.position], () => this.updatePosition());
    }

    // Listen for content changes to re-render what is on screen. A closed overlay needs
    // nothing here - it reads the content when it opens.
    explicitEffect([config.content], () => this.replaceContent());

    // this must be done after the config is set
    this.transformOrigin.set(this.getTransformOrigin());

    // Monitor trigger element resize
    this.monitorReferenceResize();

    // The anchor can change while the overlay is open, and everything bound to the
    // previous element has to follow it - not just the computed position. Seeded with the
    // reference monitored above, so the effect's first run - which carries the initial
    // anchor, not a change - has nothing to move.
    this.boundReference = this.referenceElement;
    explicitEffect([this.anchorElement], () => this.handleAnchorChange());

    // Ensure cleanup on destroy
    this.destroyRef.onDestroy(() => {
      this.destroy();
    });
  }

  /**
   * Watch the reference element for resizes, replacing any previous subscription so a
   * changed anchor is measured instead of the element it replaced.
   */
  private monitorReferenceResize(): void {
    const element = this.referenceElement;

    // Re-running for the same element would restart the zero-measurement guard below,
    // which is what keeps a trigger that has not been laid out yet from closing itself.
    if (this.monitoredElement === element) {
      return;
    }

    this.monitoredElement = element;
    this.resizeSubscription?.unsubscribe();

    let hasMeasuredNonZeroReference = false;
    // An anchor change reaches this from an effect, where there is no injection context.
    this.resizeSubscription = fromResizeEvent(element, { injector: this.config.injector })
      .pipe(safeTakeUntilDestroyed(this.destroyRef))
      .subscribe(({ width, height }) => {
        this.triggerWidth.set(width);

        if (width !== 0 && height !== 0) {
          hasMeasuredNonZeroReference = true;
          return;
        }

        // If the element *has been* hidden, hide immediately. That means a transition
        // from a real size to none — not merely a zero reading, of which there can be
        // several before the trigger ever has a box (an empty inline trigger measures
        // 0x0, and both the initial measurement and the observer's first callback
        // report it). Closing on those tears down an overlay that was only just
        // opened, and the trigger may still be about to grow.
        if (hasMeasuredNonZeroReference) {
          this.hideImmediate();
        }
      });
  }

  /**
   * Move everything bound to the previous anchor across to the new one. The resize
   * observer, the close-scroll strategy's overflow ancestors and floating-ui's
   * `autoUpdate` reference all capture the element when they are created, so a changed
   * anchor has to rebuild them rather than just recompute the position.
   */
  private handleAnchorChange(): void {
    const reference = this.referenceElement;

    // A controlled input can notify without the resolved element differing. Rebuilding for
    // a reference that has not moved would tear down `autoUpdate` under an overlay
    // mid-flight for nothing.
    if (this.boundReference === reference) {
      return;
    }

    this.boundReference = reference;
    this.monitorReferenceResize();

    // `isOpen` stays true for the length of the exit animation, but the portal is
    // cleared and the scroll strategy disabled as soon as teardown begins. Rebuilding
    // either of them in that window installs listeners nothing disables again, so the
    // live portal - not `isOpen` - is what says there is something to move.
    const portal = this.portal();

    if (!portal || !this.isOpen()) {
      return;
    }

    // A modal overlay exposes its anchor, so the new one has to leave the inert content.
    if (this.hidingLayer) {
      this.outsideHiding.refresh();
    }

    // CloseScrollStrategy resolves the reference's overflow ancestors in enable().
    if (this.config.scrollBehaviour === 'close') {
      this.scrollStrategy.disable();
      this.enableScrollStrategy();
    }

    const outletElement = this.findOutletElement(portal);

    if (outletElement && this.disposePositioning) {
      this.disposePositioning();
      // `autoUpdate` positions once as it binds, so the overlay is already over the new
      // anchor - repositioning again here would compute a second time and run change
      // detection over the portal twice for one anchor change.
      this.setupPositioning(outletElement);
      return;
    }

    this.updatePosition();
  }

  /**
   * The element the overlay is positioned and tracked against - the anchor when one is
   * configured, otherwise the trigger.
   */
  private get referenceElement(): Element {
    return this.anchorElement() ?? this.config.triggerElement;
  }

  /**
   * Show the overlay with the specified delay
   * @param options Optional options for showing the overlay
   * @param options.fromTriggerPress Whether a press on the trigger opened it, which makes the
   * trigger the place to return focus to even when the browser did not focus it.
   * @param options.pressTarget Where in the trigger the press that opened it landed: focus returns
   * to the element that press would focus, if any.
   * @param options.immediate Whether to skip the show delay.
   * @param options.fromOwner Whether the owner of the open state opens it to answer a declined
   * open request; only then does focus return to that request's press.
   */
  show(options?: {
    skipCooldown?: boolean;
    fromTriggerPress?: boolean;
    pressTarget?: Element;
    immediate?: boolean;
    fromOwner?: boolean;
  }): Promise<void> {
    return new Promise<void>(resolve => {
      const permission = this.captureOpenPermission();
      if (!permission.granted) {
        resolve();
        return;
      }

      this.closeRequested.set(false);
      // If closing is in progress, cancel it
      if (this.closeTimeout) {
        this.closeTimeout();
        this.closeTimeout = undefined;
      }

      // If destruction is in progress (exit animation running), cancel it
      // and reuse the existing overlay instead of creating a new one.
      if (this.destroyingPortal) {
        this.cancelDestruction(this.pressOf(options), options?.fromOwner);
        resolve();
        return;
      }

      // Reconcile content that changed while a pending close owned the view.
      if (this.isOpen() && !this.attaching?.close) {
        this.replaceContent();
        resolve();
        return;
      }

      // An open is already scheduled: join it rather than starting a second one, so this
      // caller settles when that open completes (or when it is cancelled).
      const scheduled = this.opening?.isCurrent() && !this.opening.asking ? this.opening : null;
      const canReschedule = options?.immediate && scheduled?.cancelTimer !== undefined;
      if (scheduled && !canReschedule) {
        scheduled.press = this.pressOf(options) ?? scheduled.press;
        scheduled.fromOwner ||= !!options?.fromOwner;
        scheduled.resolvers.push(resolve);
        return;
      }

      // An immediate show reschedules it without the delay, keeping whoever already waits.
      const waiting = scheduled?.resolvers.splice(0) ?? [];
      this.cancelOpening();

      // Use the provided delay or fall back to config
      let delay = options?.immediate ? 0 : (readOption(this.config.showDelay) ?? 0);
      let isInstantDueToCooldown = false;

      // Check cooldown regardless of delay value - we need to detect instant transitions
      // even when showDelay is 0, so CSS can skip animations via data-instant attribute.
      // However, if cooldown is explicitly set to 0, disable cooldown behavior entirely.
      // Skip cooldown detection entirely when skipCooldown is true (e.g. programmatic show).
      if (!options?.skipCooldown && this.config.overlayType) {
        const cooldownDuration = this.config.cooldown ?? 300;
        if (
          cooldownDuration > 0 &&
          (this.cooldownManager.isWithinCooldown(this.config.overlayType, cooldownDuration) ||
            this.cooldownManager.hasActiveOverlay(this.config.overlayType))
        ) {
          delay = 0; // Skip delay (no-op if already 0)
          isInstantDueToCooldown = true;
        }
      }

      // Set instant transition flag based on whether delay was skipped due to cooldown
      this.instantTransition.set(isInstantDueToCooldown);

      const request: OverlayOpenRequest = {
        isCurrent: () => this.opening === request && permission.isCurrent(),
        press: this.pressOf(options) ?? scheduled?.press ?? null,
        fromOwner: !!options?.fromOwner || !!scheduled?.fromOwner,
        resolvers: [...waiting, resolve],
      };
      this.opening = request;
      request.cancelTimer = this.disposables.setTimeout(() => {
        request.cancelTimer = undefined;

        try {
          if (request.isCurrent()) {
            // Triggers listen outside the Angular zone, and the content's listeners and timers stay
            // in the zone that creates it.
            this.ngZone.run(() => this.createOverlay(request, options?.skipCooldown));
          }
        } finally {
          this.releaseAttachment();
          if (this.opening === request) {
            this.cancelOpening();
          }
        }
      }, delay);
    });
  }

  /**
   * Whether `show()` would be accepted now, for callers that announce an open before it happens.
   * @internal
   */
  canShow(): boolean {
    return this.captureOpenPermission().granted;
  }

  /**
   * Whether a requested open has yet to mount. A `show()` that was cancelled can settle after
   * another one has taken its place.
   * @internal
   */
  isOpenPending(): boolean {
    return this.opening !== null;
  }

  /**
   * Whether the overlay may open, and a check whether that still holds when it is about to.
   *
   * The panel the trigger sits in has to stay open. The injected parent alone does not decide:
   * content of a dialog opened from a menu item injects the menu, and outlives it.
   */
  private captureOpenPermission(): { granted: boolean; isCurrent: () => boolean } {
    const trigger = this.config.triggerElement;
    const guard = this.config.captureOpenGuard?.();
    const panel = this.findTriggerPanel();
    const parent = panel ?? this.injectedParent();
    const parentIsCurrent =
      parent?.overlay instanceof NgpOverlay ? parent.overlay.captureOpenCycle() : () => true;

    const panelIsCurrent = () => {
      const current = this.findTriggerPanel();

      if (panel) {
        return current?.id === panel.id && parentIsCurrent();
      }
      // The trigger was put into a panel after the request, or that panel was still mounting.
      if (current) {
        return !(current.overlay instanceof NgpOverlay) || current.overlay.captureOpenCycle()();
      }
      // A trigger outside the document can only be in a view its parent took away.
      return trigger.isConnected || parentIsCurrent();
    };
    const isAllowed = () => !this.forceDestroyed && (guard?.() ?? true);

    return {
      granted: isAllowed() && (!panel || parentIsCurrent()),
      isCurrent: () => isAllowed() && panelIsCurrent(),
    };
  }

  private cancelOpening(): void {
    const request = this.opening;
    this.opening = null;
    request?.cancelTimer?.();
    request?.resolvers.forEach(resolve => resolve());
  }

  private invalidateOpening(): void {
    this.invalidatePanel();
    this.closeRequested.set(true);
    this.cancelOpening();
  }

  private invalidatePanel(): void {
    this.openGeneration.update(generation => generation + 1);
  }

  /**
   * Capture the opening lifetime for work deferred by the content or by a submenu.
   * @internal
   */
  captureOpenCycle(): () => boolean {
    // Old view destruction and the rollback of a cancelled attach can both run user code.
    // Work requested there must never capture the lifetime of the incoming view.
    if (
      this.attaching
        ? !this.attaching.portal || !this.attaching.isCurrent()
        : this.replacement() !== null
    ) {
      return () => false;
    }

    const generation = this.openGeneration();
    const canOpen = this.config.captureOpenGuard?.();
    const isCurrent = () =>
      generation === this.openGeneration() &&
      !this.closeRequested() &&
      !this.forceDestroyed &&
      !this.isClosing() &&
      (this.isOpen() || this.attaching !== null) &&
      (canOpen?.() ?? true);
    return isCurrent() ? isCurrent : () => false;
  }

  /** Whether `requestOpenChange` decides opens and closes: it is set and the open state is bound. */
  private canDeclineOpenChange(): boolean {
    return !!this.config.requestOpenChange && (this.config.isOpenControlled?.() ?? true);
  }

  /** Ask `requestOpenChange`, and keep the request when it is declined. */
  private isOpenChangeAllowed(request: DeclinedRequest): boolean {
    if (!this.canDeclineOpenChange()) {
      return true;
    }

    // Kept before asking: an owner that renders inside its handler answers before this returns.
    const previous = this.declinedRequest;
    this.declinedRequest = request;
    const allowed = this.config.requestOpenChange?.(request.open) ?? true;

    if (allowed) {
      this.declinedRequest = previous;
    }

    return allowed;
  }

  /**
   * Called by every open and close that goes through, which ends the declined request. Returns
   * the request when the change answers it: the owner's own change, in the direction asked for.
   */
  private takeDeclinedRequest(open: true, fromOwner?: boolean): DeclinedOpen | null;
  private takeDeclinedRequest(open: false, fromOwner?: boolean): DeclinedClose | null;
  private takeDeclinedRequest(open: boolean, fromOwner = false): DeclinedRequest | null {
    const request = this.declinedRequest;
    this.declinedRequest = null;
    return fromOwner && request?.open === open ? request : null;
  }

  /** Emit `closing`, with the outside press the close answers readable while it does. */
  private emitClosing(outsidePressTarget?: Element): void {
    this.closingPress = outsidePressTarget ?? null;
    this.closing.next();
    this.closingPress = null;
  }

  /**
   * Stop any pending close operation. This is useful for example, if we move the mouse from the tooltip trigger to the tooltip itself.
   * This will prevent the tooltip from closing immediately when the mouse leaves the trigger.
   * @internal
   */
  cancelPendingClose(): void {
    this.closeRequested.set(false);
    if (this.closeTimeout) {
      this.closeTimeout();
      this.closeTimeout = undefined;
    }

    // Also cancel in-progress destruction (exit animation running)
    if (this.destroyingPortal) {
      this.cancelDestruction();
    } else {
      this.replaceContent();
    }
  }

  /**
   * Cancel an in-progress overlay destruction. This cancels exit animations,
   * restores the portal, and re-enables positioning and scroll strategy.
   * Used when show() or cancelPendingClose() is called during exit animation.
   */
  private cancelDestruction(press: Element | null = null, fromOwner = false): void {
    const portal = this.destroyingPortal;

    // Teardown is terminal - a destroyed overlay must not be brought back, and its portal
    // stays on the destroy path so the view is released when the detach settles.
    if (!portal || this.forceDestroyed) {
      return;
    }

    if (!this.isOpenChangeAllowed({ open: true, press })) {
      // The exit carries on, unless the owner's answer has already brought the overlay back.
      if (this.destroyingPortal) {
        this.closeRequested.set(true);
      }
      return;
    }

    const answered = this.takeDeclinedRequest(true, fromOwner);
    press ??= answered?.press ?? null;

    // A press that reopens it names where focus returns, as a press that opens it does. When it
    // lands on nothing focusable, the first target stays: unlike in `createOverlay()`, the active
    // element may be inside the content that is closing.
    if (press) {
      this.focusBeforeOpen = this.findFocusableAncestor(press) ?? this.focusBeforeOpen;
      this.openedByPress = true;
    }

    this.destroyingPortal = null;
    this.closeRun++;
    this.registry.releaseClosing(this.id());
    portal.cancelDetach();

    // An immediate keepMounted detach has already pulled the live view out of the DOM.
    const reattachTo =
      portal.getElements().length > 0 && !portal.getAttached() ? this.openContainer : null;
    if (reattachTo) {
      portal.reattach(reattachTo, { immediate: true });
    }

    // Restore the portal
    this.portal.set(portal);

    // Re-setup positioning
    const outletElement = this.findOutletElement(portal);
    if (outletElement) {
      this.setupPositioning(outletElement);
    }

    // Re-enable scroll strategy
    this.enableScrollStrategy();

    // destroyOverlay() deregistered before the exit animation started. An immediate detach
    // leaves nothing on screen to route dismissals to. The stack mirrors the DOM: a view that
    // never left keeps its place, a reattached one is now last in its container.
    if (portal.getElements().length > 0) {
      this.registerWithRegistry(reattachTo ? undefined : this.registryOrder);
    }

    // Re-register with cooldown if needed
    if (this.config.overlayType) {
      this.cooldownManager.registerActive(this.config.overlayType, this, this.config.cooldown ?? 0);
    }

    // Content changes are skipped while a close is under way, so the restored portal can
    // be rendering content the trigger has already moved on from.
    this.replaceContent();
  }

  /**
   * Hide the overlay with the specified delay
   * @param options Optional options for hiding the overlay
   */
  hide(options?: OverlayTriggerOptions): void {
    const replacement = this.replacement();
    const attachment = this.attaching;
    const closingReplacement = replacement && this.closeRequested();
    const canBeDeclined =
      this.canDeclineOpenChange() &&
      !closingReplacement &&
      !attachment?.close &&
      (this.isOpen() || attachment !== null);
    const request: DeclinedClose = { open: false, options: options ?? {} };

    // A view that is still mounting has nothing to keep on screen, so its owner is asked at once.
    const isMounting = attachment !== null || replacement !== null;
    if (canBeDeclined && isMounting && !this.isOpenChangeAllowed(request)) {
      return;
    }

    // Otherwise the owner is asked when the close commits. Until then the overlay stays in its
    // current cycle, as a declined close leaves its focus trap and nested overlays as they were.
    const asksOnCommit = canBeDeclined && !isMounting;
    if (asksOnCommit) {
      this.cancelOpening();
    } else {
      this.invalidateOpening();
    }

    const dispose = (announce: boolean) => {
      if (asksOnCommit && !this.isOpenChangeAllowed(request)) {
        // Content changes wait while a close is pending, so catch up now it stays open.
        this.replaceContent();
        return;
      }

      const answered = this.takeDeclinedRequest(false, options?.fromOwner);
      const close = answered ? { ...answered.options, ...options } : options;

      if (asksOnCommit) {
        this.invalidateOpening();
      }
      if (announce) {
        this.emitClosing(close?.outsidePressTarget);
      }

      this.closePortal(
        close?.origin ?? 'program',
        close?.restoreFocus === false
          ? undefined
          : {
              outsidePressTarget: close?.outsidePressTarget,
              forceRestore: close?.restoreFocus,
              triggerGone: this.forceDestroyed,
            },
      );
    };

    // Angular can still be building the view. Return focus once its roots are available,
    // before the provisional portal is detached.
    if (attachment) {
      attachment.close ??= () => dispose(true);
      return;
    }

    if (closingReplacement || (this.closeTimeout && !options?.immediate) || !this.isOpen()) {
      return;
    }

    // If immediate and there's a pending close, cancel it first
    // (we'll dispose immediately instead of waiting for the old timeout)
    if (options?.immediate && this.closeTimeout) {
      this.closeTimeout();
      this.closeTimeout = undefined;
    }

    // A close that can still be declined is announced once it commits - a focus trap tears
    // down on it, and a declined close leaves the overlay open.
    if (!asksOnCommit) {
      this.emitClosing(options?.outsidePressTarget);
    }

    // Check cooldown BEFORE recording, then record for the next overlay
    let delay = readOption(this.config.hideDelay) ?? 0;
    if (this.config.overlayType) {
      // Skip delay if within cooldown period for this overlay type
      if (delay > 0) {
        const cooldownDuration = this.config.cooldown ?? 300;
        if (this.cooldownManager.isWithinCooldown(this.config.overlayType, cooldownDuration)) {
          delay = 0;
        }
      }
      // Record close timestamp so the next overlay of the same type can see it
      this.cooldownManager.recordClose(this.config.overlayType);
    }

    if (options?.immediate || replacement) {
      // A replacement has no mounted view to keep on screen during a delay or exit.
      dispose(asksOnCommit);
    } else {
      // Reset instant transition for normal closes so exit animations can play.
      // When being replaced by another overlay during cooldown, hideImmediate()
      // is called instead (which doesn't come through here), and registerActive
      // sets instantTransition to true before that call. The `data-instant`
      // attribute itself is dropped later, as the element switches to its exit
      // state - see clearInstantAttribute().
      this.instantTransition.set(false);
      this.closeTimeout = this.disposables.setTimeout(() => {
        this.closeTimeout = undefined;
        if (!this.opening) {
          dispose(asksOnCommit);
        }
      }, delay);
    }
  }

  private closePortal(
    origin: FocusOrigin,
    focus?: OverlayCloseFocus,
    destroyOptions?: OverlayDestroyOptions,
  ): void {
    this.closeOrigin.set(origin);
    this.config.onClose?.(origin);

    if (focus) {
      const activeElement = this.document.activeElement;
      if (
        !focus.onlyIfInside ||
        activeElement === null ||
        activeElement === this.document.body ||
        this.containsElement(activeElement, true)
      ) {
        this.restoreFocus(origin, focus);
      }
    }

    void this.destroyOverlay(destroyOptions);
  }

  /**
   * The outside press the close under way answers, read while `closing` emits. An owner's close
   * answers the outside press it commits.
   * @internal
   */
  closingPressTarget(): Element | null {
    return this.closingPress;
  }

  /**
   * Set where focus goes when the overlay closes, overriding the default.
   * @internal
   */
  setFinalFocus(finalFocus: NgpOverlayFinalFocus | null): void {
    this.finalFocus = finalFocus;
    this.finalFocusReleased = false;
  }

  /**
   * Go back to the default close focus.
   * @internal
   */
  removeFinalFocus(): void {
    // The content can go before the overlay closes, when its trigger's view is destroyed,
    // so an open overlay keeps the value for that close and drops it once closed.
    if (this.isOpen()) {
      this.finalFocusReleased = true;
      return;
    }
    this.finalFocus = null;
  }

  /**
   * Return focus to where it was when the overlay opened, unless the user has put it somewhere
   * else: an outside press on a control hands focus to that control (a focus trap inside the
   * overlay may have pulled it back on pointerdown), and focus already moved outside the
   * overlay is left alone. An explicit `finalFocus` overrides all of this except the outside
   * press, and `false` overrides that too. `forceRestore` restores whatever the overlay's own
   * setting, and falls back to the trigger when nothing had focus before it opened.
   */
  private restoreFocus(
    origin: FocusOrigin,
    {
      outsidePressTarget,
      triggerGone,
      forceRestore,
    }: { outsidePressTarget?: Element; triggerGone?: boolean; forceRestore?: boolean } = {},
  ): void {
    const finalFocus =
      typeof this.finalFocus === 'function' ? this.finalFocus(origin) : this.finalFocus;

    if (finalFocus === false) {
      return;
    }

    const pressedControl = outsidePressTarget && this.findFocusableAncestor(outsidePressTarget);

    if (finalFocus instanceof HTMLElement) {
      this.moveFocus(pressedControl || finalFocus, pressedControl ? 'mouse' : origin);
      return;
    }

    const shouldRestoreFocus =
      typeof this.config.restoreFocus === 'function'
        ? this.config.restoreFocus()
        : (this.config.restoreFocus ?? false);

    // An explicit `true` asks for the default restoration, whatever the overlay's own setting
    if (finalFocus !== true && !forceRestore && !shouldRestoreFocus) {
      return;
    }

    if (pressedControl) {
      this.moveFocus(pressedControl, 'mouse');
      return;
    }

    const target = this.focusReturnTargetIfStillOurs(origin, triggerGone, forceRestore);

    if (target) {
      this.moveFocus(target, origin);
    }
  }

  private moveFocus(target: HTMLElement, origin: FocusOrigin): void {
    // Overlays opened from inside this one close first, or their focus traps would pull
    // focus straight back before they are torn down.
    this.registry.closeDescendants(this.id());
    this.focusRestoration.restore(target, () =>
      this.focusMonitor.focusVia(target, origin, { preventScroll: true }),
    );
  }

  /**
   * Where focus returns, or null when the user has already put it somewhere: outside this
   * overlay and the overlays nested in it, or back on the trigger.
   */
  private focusReturnTargetIfStillOurs(
    origin: FocusOrigin,
    triggerGone?: boolean,
    fallBackToTrigger?: boolean,
  ): HTMLElement | null {
    const activeElement = this.document.activeElement;

    // a trigger the user focused while the overlay was open keeps focus
    if (activeElement === this.config.triggerElement) {
      return null;
    }

    const focusMovedAway =
      activeElement !== null &&
      activeElement !== this.document.body &&
      !this.containsElement(activeElement, true);

    return focusMovedAway ? null : this.focusReturnTarget(origin, triggerGone, fallBackToTrigger);
  }

  private focusReturnTarget(
    origin: FocusOrigin,
    triggerGone?: boolean,
    fallBackToTrigger?: boolean,
  ): HTMLElement | null {
    const before = this.focusBeforeOpen;
    const trigger = this.config.triggerElement;
    const triggerAvailable = !triggerGone && trigger.isConnected;

    if (
      before &&
      before !== this.document.body &&
      before.isConnected &&
      (before !== trigger || triggerAvailable) &&
      !this.containsElement(before, true)
    ) {
      return before;
    }

    // Nothing had focus when the overlay opened (a hover, a programmatic open, or Safari, which
    // does not focus a clicked button), so only a keyboard close needs somewhere to land.
    return (origin === 'keyboard' || fallBackToTrigger) && triggerAvailable ? trigger : null;
  }

  /**
   * Take over the focus a same-type overlay was going to return to, when this overlay replaces
   * it without a press (a hover moving straight to another trigger) and has no target of its
   * own, or only one inside the replaced overlay. An overlay that already started closing has
   * returned focus, so this overlay recorded where that focus landed.
   * @internal
   */
  takeOverFocusReturn(replaced: CooldownOverlay): void {
    // A press decides where focus returns, even one that landed on nothing focusable.
    if (!(replaced instanceof NgpOverlay) || !replaced.focusBeforeOpen || this.openedByPress) {
      return;
    }

    // Keep this overlay's own target unless it is nothing, or focus the replaced overlay
    // moved into itself (its focus trap does that on a hover open).
    const own = this.focusBeforeOpen;
    if (!own || replaced.containsElement(own)) {
      this.focusBeforeOpen = replaced.focusBeforeOpen;
    }
  }

  /**
   * Whether the element is in this overlay or in a nested overlay that closes with it. One
   * that opted out of closing with it (a dialog opened from a menu item) is somewhere else.
   * @internal
   */
  containsElement(element: Element, includeTransitioning = false): boolean {
    if (this.getElements().some(overlayElement => overlayElement.contains(element))) {
      return true;
    }

    if (includeTransitioning) {
      // CDK runs view hooks before attach returns the portal's root elements.
      const replacement = this.replacement();
      const contained =
        (element === this.document.body && replacement?.hadFocus === true) ||
        (replacement?.previousPortal.getElements().some(root => root.contains(element)) ?? false) ||
        (this.attaching?.portal?.getElements().some(root => root.contains(element)) ?? false) ||
        (this.registeredOutletElement?.contains(element) ?? false) ||
        (this.destroyingPortal?.getElements().some(root => root.contains(element)) ?? false);

      if (contained) {
        return true;
      }
    }

    return this.registry.isInDescendant(element, this.id());
  }

  /** Where the press that opens the overlay landed, if a press opens it. */
  private pressOf(options?: { fromTriggerPress?: boolean; pressTarget?: Element }): Element | null {
    return options?.pressTarget ?? (options?.fromTriggerPress ? this.config.triggerElement : null);
  }

  private findFocusableAncestor(element: Element): HTMLElement | null {
    // Walk the rendered tree: slotted content sits in its slot, a shadow tree in its host.
    for (
      let node: Element | null = element;
      node && node !== this.document.body;
      node = node.assignedSlot ?? node.parentElement ?? shadowHostOf(node)
    ) {
      if (node instanceof HTMLElement && this.interactivityChecker.isFocusable(node)) {
        return node;
      }
    }
    return null;
  }

  /**
   * Render the current content. The portal captures its content when it is created, so
   * content that changes while the overlay is on screen has to rebuild it; a closed
   * overlay needs nothing, as opening reads the content afresh.
   */
  private replaceContent(): void {
    // A close that is already under way owns the current portal - rebuilding it here
    // would put the overlay back on screen after it was dismissed.
    if (
      !this.isOpen() ||
      this.closeRequested() ||
      this.closeTimeout ||
      this.destroyingPortal ||
      this.replacement()
    ) {
      return;
    }

    const portal = this.portal();

    if (!portal) {
      return;
    }

    const content = this.config.content();

    // Already rendering this content. The effect runs for its initial value too, and
    // this is also reached from cancelDestruction, so neither costs an open overlay its
    // DOM when nothing actually changed.
    if (content === this.renderedContent) {
      return;
    }

    // Nothing left to render - close rather than leave the previous content on screen, and
    // hand on the focus the removed content held.
    if (!content) {
      this.closeImmediately(undefined, true);
      return;
    }

    const focused = this.document.activeElement;
    const replacement = {
      previousPortal: portal,
      hadFocus: focused !== null && this.containsElement(focused, true),
    };
    this.replacement.set(replacement);
    const container = this.openContainer ?? undefined;

    try {
      const releaseOwner = this.trackTransitioningPanel(() => portal.getElements());
      let generation: number;
      try {
        generation = this.retirePanel();
        this.registeredOutletElement = null;
        // A swap should look continuous, so the old view skips its exit animation.
        void portal.detach({ immediate: true });
      } finally {
        releaseOwner();
      }

      // Final focus supplied by the old content only applies to that view.
      if (this.finalFocusReleased) {
        this.finalFocus = null;
        this.finalFocusReleased = false;
      }

      const canOpen = this.config.captureOpenGuard?.();
      const isCurrent = () =>
        !this.closeRequested() && generation === this.openGeneration() && (canOpen?.() ?? true);

      if (
        isCurrent() &&
        this.ngZone.run(() => this.attachPortal(content, true, isCurrent, container))
      ) {
        this.outsideHiding.refresh();
      }
    } finally {
      this.releaseAttachment();
      if (!this.portal() && this.isOpen() && !this.closeRequested()) {
        this.closeImmediately(undefined, true);
      }
      this.replacement.set(null);
    }
  }

  /**
   * Update the configuration of this overlay
   * @param config New configuration (partial)
   */
  updateConfig(config: Partial<NgpOverlayConfig<T>>): void {
    this.config = { ...this.config, ...config };

    // Everything anchor-bound reads the resolved signal rather than the config, so a
    // replacement anchor has to reach it or the overlay keeps using the original.
    if ('anchorElement' in config) {
      this.anchorSource.set(config.anchorElement);
    }

    // If the overlay is already open, update its position
    if (this.isOpen()) {
      this.updatePosition();
    }
  }

  /**
   * Immediately hide the overlay without any delay.
   * When called during cooldown transitions, this destroys the overlay
   * immediately without exit animations.
   * @param options Optional hide configuration
   */
  hideImmediate(options?: OverlayHideImmediateOptions): void {
    this.closeImmediately(options, false);
  }

  private closeImmediately(
    options: OverlayHideImmediateOptions | undefined,
    restoreFocusIfInside: boolean,
  ): void {
    // An exit already under way owns the portal - `portal()` is nulled the
    // moment destroyOverlay starts - so ending it is the only way an immediate
    // hide reaches an overlay that has begun animating out. Opt-in, because a
    // plain close still owes the caller the exit animation it asked for.
    if (options?.skipExitAnimation) {
      this.destroyingPortal?.finishDetach();
    }

    const shouldAnnounce =
      this.portal() !== null || (this.replacement() !== null && !this.closeRequested());
    this.invalidateOpening();
    this.takeDeclinedRequest(false);
    if (this.closeTimeout) {
      this.closeTimeout();
      this.closeTimeout = undefined;
    }

    if (options?.forceDestroy) {
      this.forceDestroyed = true;
    }
    const destroyOptions = { immediate: true, forceDestroy: options?.forceDestroy };
    const attachment = this.attaching;
    const close = () => {
      this.closing.next();
      this.closePortal(
        'program',
        options?.forceDestroy || restoreFocusIfInside || attachment
          ? { triggerGone: this.forceDestroyed, onlyIfInside: true }
          : undefined,
        destroyOptions,
      );
    };

    if (attachment) {
      attachment.close ??= close;
    } else if (shouldAnnounce && this.isOpen()) {
      close();
    } else {
      void this.destroyOverlay(destroyOptions);
    }
  }

  /**
   * Toggle the overlay open/closed state
   */
  toggle(): void {
    if (this.isOpen()) {
      this.hide();
    } else {
      this.show();
    }
  }

  /**
   * Force update the position of the overlay
   */
  updatePosition(): void {
    const portal = this.portal();

    if (!portal) {
      return;
    }

    const outletElement = this.findOutletElement(portal);

    if (!outletElement) {
      return;
    }

    // Compute new position
    this.computePosition(outletElement);
  }

  /**
   * Completely destroy this overlay instance
   */
  destroy(): void {
    this.hideImmediate({ forceDestroy: true });
    this.disposePositioning?.();
    this.positionPass++;
    this.scrollStrategy.disable();
  }

  /**
   * Get the elements of the overlay
   */
  getElements(): HTMLElement[] {
    return this.portal()?.getElements() ?? [];
  }

  /**
   * Register the dedicated outlet element for positioning.
   * Called by overlay directives (e.g. NgpMenu) during construction to ensure
   * the correct element is used for floating-ui positioning, even when the
   * directive is on a nested child component rather than the portal root.
   * @internal
   */
  registerOutletElement(element: HTMLElement): void {
    this.registeredOutletElement = element;

    // If positioning is already set up with the wrong element, re-setup with the correct one
    if (this.isOpen() && this.disposePositioning) {
      this.disposePositioning();
      this.setupPositioning(element);
    }
  }

  /**
   * Register the custom property prefix (e.g. `--ngp-popover`) the `size` middleware writes
   * `<prefix>-available-width` and `<prefix>-available-height` under.
   * @internal
   */
  registerAvailableSizePrefix(prefix: string): void {
    this.availableSizePrefix = prefix;
  }

  /**
   * Find the dedicated outlet element within the portal.
   * Uses the registered outlet element if available, otherwise looks for an element
   * with `data-overlay` attribute on the portal root elements.
   * Falls back to the first portal element if no dedicated outlet is found.
   */
  private findOutletElement(portal: NgpPortal): HTMLElement | null {
    if (this.registeredOutletElement) {
      return this.registeredOutletElement;
    }

    const elements = portal.getElements();

    if (elements.length === 0) {
      return null;
    }

    return elements.find(el => el.hasAttribute('data-overlay')) ?? elements[0];
  }

  /** Add this overlay to the registry. Idempotent, so an interrupted close can re-run it. */
  private registerWithRegistry(order?: number): void {
    const modal = this.isModal();

    this.registryOrder = this.registry.register(
      {
        id: this.id(),
        parentId: this.resolveParent()?.id ?? null,
        overlay: this,
        getElements: () => this.getElements(),
        triggerElement: this.config.triggerElement,
        anchorElement: this.anchorElement,
        dismissPolicy: {
          outsidePress: this.config.closeOnOutsideClick ?? false,
          escapeKey: this.config.closeOnEscape ?? false,
        },
        treatTriggerClickAsOutside: this.config.treatTriggerClickAsOutside,
        overlayType: this.config.overlayType,
        passive: this.config.passive,
        modal,
      },
      order,
    );

    if (!modal) {
      this.outsideHiding.refresh();
    } else if (!this.hidingLayer) {
      // The trigger stays usable, so pressing it closes the overlay like it opened it. So does
      // the anchor, which counts as inside the overlay as it does for a non-modal one.
      this.hidingLayer = {
        attribute: 'inert',
        entryId: this.id(),
        getElements: () => {
          const anchor = this.anchorElement();
          const exposed = [...this.getElements(), this.config.triggerElement];
          return anchor ? [...exposed, anchor] : exposed;
        },
      };
      this.outsideHiding.update(this.hidingLayer);
    }
  }

  /** Remove the overlay from the registry, and lift its `inert` layer. */
  private deregisterFromRegistry(closingElements?: () => HTMLElement[]): void {
    this.registry.deregister(this.id(), closingElements);

    if (this.hidingLayer) {
      this.outsideHiding.remove(this.hidingLayer);
      this.hidingLayer = null;
    } else {
      this.outsideHiding.refresh();
    }
  }

  private isModal(): boolean {
    const modal = this.config.modal;
    return (isSignal(modal) ? modal() : modal) ?? false;
  }

  /**
   * The overlay this one was opened from: the nearest registered overlay containing the
   * trigger in the DOM, else the injected one. Inside a dialog the injected one is `null`, as a
   * dialog is not an `NgpOverlay`.
   */
  private resolveParent(): NgpPanelParent | null {
    return this.findTriggerPanel() ?? this.injectedParent();
  }

  private findTriggerPanel(): NgpPanelParent | null {
    const trigger = this.config.triggerElement;
    return trigger ? this.registry.findPanelOwner(trigger) : null;
  }

  private injectedParent(): NgpPanelParent | null {
    const parent = this.parentOverlay;
    return parent && { id: parent.id(), overlay: parent };
  }

  /**
   * Internal method to create the overlay
   * @param request The open request, which still has to own the attach
   * @param skipCooldown If true, skip registering with the cooldown manager
   */
  private createOverlay(request: OverlayOpenRequest, skipCooldown?: boolean): void {
    const content = this.config.content();

    // Nothing to render: either the trigger never had content, or it was cleared while
    // the show delay was running. Either way there is nothing to open with.
    if (!content || !request.isCurrent()) {
      return;
    }

    // The open the owner commits afterwards is the one the press asked for.
    request.asking = true;
    const isAllowed = this.isOpenChangeAllowed({ open: true, press: request.press });
    request.asking = false;
    if (!isAllowed || !request.isCurrent()) {
      return;
    }

    const answered = this.takeDeclinedRequest(true, request.fromOwner);
    const press = request.press ?? answered?.press;

    // A press names the control it landed on: Safari does not focus a clicked button, and an
    // open overlay's focus trap pulls focus back from a trigger pressed outside it. A press on
    // nothing focusable, such as a long press, leaves focus where it was.
    const activeElement = this.document.activeElement;
    const hadFocus = activeElement instanceof HTMLElement && activeElement !== this.document.body;
    const pressedControl = press ? this.findFocusableAncestor(press) : null;
    this.focusBeforeOpen = pressedControl ?? (hadFocus ? activeElement : null);
    this.openedByPress = !!press;

    // Skip the enter animation delay if this is an instant transition
    if (!this.attachPortal(content, this.instantTransition(), request.isCurrent)) {
      return;
    }

    // Mark as open
    this.isOpen.set(true);

    // Register with the overlay registry for centralized dismiss routing
    this.registerWithRegistry();

    // Register as active overlay for this type (skip when cooldown is bypassed)
    if (this.config.overlayType && !skipCooldown) {
      this.cooldownManager.registerActive(this.config.overlayType, this, this.config.cooldown ?? 0);
    }

    this.enableScrollStrategy();
  }

  /**
   * Create the portal for the current content, attach it to the container and start
   * positioning it. Shared by the initial open and by content swaps.
   * @param content The content to render
   * @param immediate If true, skip the enter animation
   * @param isCurrent Whether the opening or replacement still owns the attach
   * @param container The container to attach into; resolved from the config when omitted
   */
  private attachPortal(
    content: NgpOverlayContent<T>,
    immediate: boolean,
    isCurrent: () => boolean,
    container: HTMLElement = this.resolveContainer(),
  ): boolean {
    const attachment: OverlayAttachment<T> = { isCurrent };
    this.attaching = attachment;
    this.renderedContent = content;
    this.openContainer = container;

    let portal: NgpPortal;
    const keptMounted = this.keptMounted;

    const canReuse = keptMounted?.content === content;
    if (canReuse) {
      // Reuse the portal kept alive from a previous keepMounted hide - re-inserts its
      // existing DOM nodes rather than creating a new view/component instance, so the
      // content is not re-instantiated and its one-time setup does not re-run.
      this.keptMounted = null;
      attachment.reused = keptMounted;
      this.registeredOutletElement = keptMounted.outletElement;
      portal = keptMounted.portal;
    } else {
      // A kept-mounted portal from a previous hide no longer matches the current
      // content (e.g. the overlay's content input changed while it was hidden) -
      // it can't be reused, so its view is destroyed instead of leaking.
      this.discardKeptMounted();

      // Destroying that view can close the overlay again.
      if (!isCurrent()) {
        this.abandonAttachment(attachment);
        return false;
      }

      // Create a new portal with context.
      // The injector is wrapped in EmbeddedViewInjector to work around an Angular 19 bug
      // where @SkipSelf() causes the embedded view injector's ControlContainer: null to be
      // bypassed. See https://github.com/angular/angular/issues/57390
      portal = createPortal(
        content,
        this.viewContainerRef,
        new EmbeddedViewInjector(
          Injector.create({
            parent: this.config.injector,
            providers: [
              ...(this.config.providers || []),
              { provide: NgpOverlay, useValue: this },
              provideOverlayContext<T>(this.config.context),
              { provide: ControlContainer, useValue: null },
            ],
          }),
        ),
        { $implicit: this.config.context } as NgpOverlayTemplateContext<T>,
      );
    }

    attachment.portal = portal;
    attachment.releaseOwner = this.trackTransitioningPanel(() => {
      // Constructors can register an outlet before the portal exposes its roots.
      const outlet = this.registeredOutletElement;
      const roots = portal.getElements();
      return roots.length > 0 || !outlet ? roots : [outlet];
    });

    let outletElement: HTMLElement | null;
    let abandoned = false;
    try {
      const options = { immediate, canEnter: () => this.portal() === portal };
      if (canReuse) {
        portal.reattach(container, options);
      } else {
        portal.attach(container, options);
      }

      if (this.instantTransition() && isCurrent()) {
        for (const element of portal.getElements()) {
          element.setAttribute('data-instant', '');
        }
      }

      // Construction and change detection can synchronously close the overlay.
      if (isCurrent()) {
        portal.detectChanges();
      }
      if (!isCurrent()) {
        abandoned = true;
        this.abandonAttachment(attachment);
        return false;
      }

      this.syncDirection(portal, container);

      // find a dedicated outlet element
      // this is the element that has the `data-overlay` attribute
      // if no such element exists, we use the first element in the portal
      outletElement = this.findOutletElement(portal);

      if (!outletElement) {
        throw new Error(
          'Overlay element is not available. The overlay content must render an element at its root; move any condition inside that element.',
        );
      }
    } catch (error) {
      // Work captured by this mount must not count as current once a retry opens.
      this.invalidatePanel();
      // The failed view is not kept for reuse.
      attachment.reused = undefined;

      try {
        // Close while the panel is still there, so focus inside it is returned.
        if (!abandoned) {
          attachment.close?.();
        }
      } finally {
        // Nothing else holds the view until it is published, so a failed mount would leave an
        // orphaned panel in the DOM that a retry renders a second time.
        if (this.portal() !== portal) {
          void portal.detach({ immediate: true });
          this.registeredOutletElement = null;
        }
      }
      throw error;
    }

    this.portal.set(portal);
    this.setupPositioning(outletElement);
    this.releaseAttachment();
    return true;
  }

  private trackTransitioningPanel(getElements: () => HTMLElement[]): () => void {
    return this.registry.trackTransitioningPanel({
      id: this.id(),
      parentId: this.resolveParent()?.id ?? null,
      overlay: this,
      getElements,
    });
  }

  /** Finish the close that made an attach stale. */
  private abandonAttachment(attachment: OverlayAttachment<T>): void {
    if (attachment.close) {
      attachment.close();
    } else {
      this.closing.next();
      this.closePortal('program', { onlyIfInside: true });
    }
  }

  private releaseAttachment(): void {
    this.attaching?.releaseOwner?.();
    this.attaching = null;
  }

  /**
   * Give the overlay the text direction of its trigger. It is attached outside the trigger, so it
   * would otherwise take the direction of the container, which is wrong when only a part of the
   * page is right to left. A `dir` set on the content itself is left alone.
   */
  private syncDirection(portal: NgpPortal, container: HTMLElement): void {
    const direction = getComputedStyle(this.config.triggerElement).direction;
    const inherited = getComputedStyle(container).direction === direction;

    for (const element of portal.getElements()) {
      // kept mounted content still has the direction of the last time it was open
      if (element.getAttribute('dir') === this.appliedDirections.get(element)) {
        element.removeAttribute('dir');
      }
      this.appliedDirections.delete(element);

      if (!inherited && !element.hasAttribute('dir')) {
        element.setAttribute('dir', direction);
        this.appliedDirections.set(element, direction);
      }
    }
  }

  /**
   * Replace the scroll strategy and enable it outside the zone, so scrolling does not enter it.
   */
  private enableScrollStrategy(): void {
    this.scrollStrategy = this.createScrollStrategy();
    this.ngZone.runOutsideAngular(() => this.scrollStrategy.enable());
  }

  /**
   * Create the appropriate scroll strategy based on the configuration.
   */
  private createScrollStrategy(): ScrollStrategy {
    switch (this.config.scrollBehaviour) {
      case 'block':
        return new BlockScrollStrategy(this.viewportRuler, this.document);
      case 'close':
        return new CloseScrollStrategy(
          this.referenceElement,
          () =>
            this.ngZone.run(() => {
              this.hide({ immediate: true });
              // The strategy stops listening before it closes, so a declined close re-arms it.
              if (this.portal() && this.isOpen()) {
                this.scrollStrategy.enable();
              }
            }),
          () => this.getElements(),
        );
      default:
        return new NoopScrollStrategy();
    }
  }

  /**
   * Internal method to setup positioning of the overlay
   */
  private setupPositioning(overlayElement: HTMLElement): void {
    // Get the reference for auto-update - use trigger element for resize/scroll tracking
    // even when using programmatic position (the virtual element is created dynamically in computePosition)
    // Setup auto-update for positioning
    // Outside the zone, so a scroll or an animation frame does not enter it
    this.disposePositioning = this.ngZone.runOutsideAngular(() =>
      autoUpdate(
        this.referenceElement,
        overlayElement,
        () => this.computePosition(overlayElement),
        { animationFrame: this.config.trackPosition ?? false },
      ),
    );
  }

  /**
   * Determine the positioning strategy from the overlay element's computed CSS.
   *
   * Resolved per pass so every caller agrees: `updatePosition()` used to reach
   * `computePosition()` without one and take the `absolute` default, which offsets a
   * `fixed` panel by the page scroll.
   */
  private resolveStrategy(overlayElement: HTMLElement): NgpPositioningStrategy {
    return getComputedStyle(overlayElement).position === 'fixed'
      ? 'fixed'
      : this.config.strategy || 'absolute';
  }

  /**
   * Compute the overlay position using floating-ui
   */
  private async computePosition(overlayElement: HTMLElement): Promise<void> {
    const pass = ++this.positionPass;
    const strategy = this.resolveStrategy(overlayElement);

    // Create middleware array
    // Order matters: offset → flip → shift → size → arrow (per Floating UI docs)
    const middleware: NgpMiddleware[] = [offset(readOption(this.config.offset) ?? 0)];

    // Resolved before the middleware are added so `size` can reuse the overflow boundary.
    const flipOptions = resolveOverflowOptions(this.config.flip);
    const shiftOptions = resolveOverflowOptions(this.config.shift);

    // Add flip middleware if requested
    // Flip must come before shift so that shift doesn't prevent flip from triggering
    if (flipOptions) {
      middleware.push(flip(flipOptions));
    }

    // Add shift middleware (enabled by default for backward compatibility)
    // Shift keeps the overlay in view by shifting it along its axis when it would otherwise overflow the viewport
    if (shiftOptions) {
      middleware.push(shift(shiftOptions));
    }

    // Add size middleware to expose available dimensions. It measures the space before the
    // overlay overflows, so it has to read against the same boundary that keeps the overlay
    // in view: flip's when flip sets one, otherwise shift's. Enabled-by-default flip resolves
    // to `{}`, so the test is whether it names a boundary rather than whether it exists -
    // `{}` would otherwise mask a boundary set on shift. Taken together, so the fields can't
    // be composed from different middleware into a region neither measures against.
    // Padding is deliberately not shared: adopting it would shrink the reported dimensions
    // for anyone already setting it on flip or shift.
    const overflowOptions =
      flipOptions?.boundary !== undefined ||
      flipOptions?.rootBoundary !== undefined ||
      flipOptions?.altBoundary !== undefined
        ? flipOptions
        : shiftOptions;

    middleware.push(
      size({
        boundary: overflowOptions?.boundary,
        rootBoundary: overflowOptions?.rootBoundary,
        altBoundary: overflowOptions?.altBoundary,
        apply: ({ availableWidth, availableHeight, elements }) => {
          if (pass !== this.positionPass) {
            return;
          }

          this.availableWidth.set(availableWidth);
          this.availableHeight.set(availableHeight);

          // Written now rather than by the element's bindings on the next render: `size`
          // re-measures the element after `apply` and starts over when its size changed, so
          // the position is computed for the size the element is capped to.
          const prefix = this.availableSizePrefix;
          if (prefix) {
            elements.floating.style.setProperty(`${prefix}-available-width`, `${availableWidth}px`);
            elements.floating.style.setProperty(
              `${prefix}-available-height`,
              `${availableHeight}px`,
            );
          }
        },
      }),
    );

    // Add any additional middleware
    if (this.config.additionalMiddleware) {
      middleware.push(...this.config.additionalMiddleware);
    }

    // If the arrow element is registered, add arrow middleware
    if (this.arrowElement) {
      middleware.push(arrow({ element: this.arrowElement, padding: this.arrowPadding?.() }));
    }

    // Last, so it reads the final position; it only reports, it never moves the overlay
    middleware.push(hide());

    // Compute the position
    const placement = this.config.placement?.() ?? 'top';

    // Use programmatic position if provided, otherwise use anchor/trigger element
    const referenceElement = this.getPositionReference();

    const position = await computePosition(referenceElement, overlayElement, {
      placement,
      middleware,
      strategy,
    });

    if (pass !== this.positionPass) {
      return;
    }

    // Update position signal
    this.position.set({ x: position.x, y: position.y });

    // Update final placement signal
    this.finalPlacement.set(position.placement);
    this.referenceHidden.set(position.middlewareData.hide?.referenceHidden ?? false);
    this.transformOrigin.set(this.getTransformOrigin(position.placement));

    // Update arrow position if available
    if (this.arrowElement) {
      this.arrowPosition.set({
        x: position.middlewareData.arrow?.x,
        y: position.middlewareData.arrow?.y,
      });
    }

    // Ensure view is updated
    this.portal()?.detectChanges();
  }

  /**
   * Get the reference element for positioning. When a programmatic position is provided,
   * creates a virtual element at that position. Otherwise returns the anchor or trigger element.
   */
  private getPositionReference(): Element | VirtualElement {
    const pos = this.config.position?.();
    if (pos) {
      // Create virtual element that reads position fresh on each call
      return {
        getBoundingClientRect: () => {
          const currentPos = this.config.position?.() ?? pos;
          return new DOMRect(currentPos.x, currentPos.y, 0, 0);
        },
        contextElement: this.config.triggerElement,
      };
    }
    return this.referenceElement;
  }

  /**
   * Internal method to destroy the overlay portal
   * @param options Optional destroy configuration
   */
  private async destroyOverlay({
    immediate,
    // A close deferred by an attach can run after `destroy()` was called.
    forceDestroy = this.forceDestroyed,
  }: OverlayDestroyOptions = {}): Promise<void> {
    const portal = this.portal();

    if (!portal) {
      const provisionalPortal = this.attaching?.portal;
      if (provisionalPortal || (this.replacement() && this.isOpen())) {
        if (provisionalPortal) {
          this.retirePanel();
        } else {
          // `replaceContent()` is closing the descendants already, and one of them asked for this.
          this.invalidatePanel();
        }
        if (this.isOpen()) {
          this.deregisterFromRegistry();
          this.disableScrollStrategy();
          this.finishClosing(this.config.overlayType);
        }
        // Only the attach stack can release a provisional view, once Angular has finished
        // creating it. It has no exit, and only a reused view goes back to being kept mounted.
        const reused =
          !forceDestroy && this.config.keepMounted?.() ? this.attaching?.reused : undefined;
        void provisionalPortal?.detach({ immediate: true, keepMounted: reused !== undefined });
        this.keptMounted = reused ?? this.keptMounted;
        this.registeredOutletElement = null;
        this.renderedContent = null;
        this.openContainer = null;
        this.finalFocus = null;
        this.finalFocusReleased = false;
      }

      if (forceDestroy) {
        this.discardKeptMounted();
      }
      return;
    }

    // Deregister first, keeping the outgoing roots as a closing panel while descendant close
    // hooks run: those hooks can request another opening from the outgoing DOM.
    this.deregisterFromRegistry(() => portal.getElements());
    this.retirePanel();

    // Track the destroying portal so cancelDestruction() can restore it
    // if show() is called during the exit animation.
    this.destroyingPortal = portal;
    const run = ++this.closeRun;

    this.disableScrollStrategy();

    // The content the portal was built from, captured up front because it is cleared below
    // but is needed to hand the portal back for reuse. It is the single source of truth for
    // whether to keep the view alive, so the flag `detach()` is given cannot drift from the
    // one acted on after the await.
    const reusableContent =
      !forceDestroy && (this.config.keepMounted?.() ?? false) ? this.renderedContent : null;

    // Captured up front for the same reason: `updateConfig()` can replace the
    // config while the exit animation runs, and unregistering under a new type
    // would leave this overlay registered under its old one forever.
    const overlayType = this.config.overlayType;

    // Synchronous with the switch to the exit state below, so the element never
    // renders a frame in its enter state without it.
    this.clearInstantAttribute(portal);

    // Detach the portal (waits for exit animations unless immediate).
    // During this await, cancelDestruction() may be called if the user
    // re-hovers the trigger. (See: https://github.com/ng-primitives/ng-primitives/issues/681)
    // When keeping the content mounted, this removes the DOM nodes but leaves the underlying
    // view/component instance alive so attachPortal() can reuse it later.
    await portal.detach({ immediate, keepMounted: reusableContent !== null });

    // Only complete destruction if it was not cancelled, or superseded by a later close,
    // during the exit animation.
    // finalPlacement and instantTransition are intentionally cleared here
    // (not before the await) so they remain valid if destruction is cancelled.
    if (run === this.closeRun) {
      const outletElement = this.registeredOutletElement;
      this.destroyingPortal = null;
      this.registry.releaseClosing(this.id());
      this.registeredOutletElement = null;

      if (reusableContent) {
        // The overlay was torn down while this hide was still awaiting its exit animation,
        // so there is nothing left to reuse the view - release it rather than keeping it
        // alive past the teardown that already ran.
        if (this.forceDestroyed) {
          portal.destroyView();
        } else {
          this.keptMounted = { portal, content: reusableContent, outletElement };
        }
      }

      // An exiting overlay remains active for cooldown so a same-type overlay can replace it.
      this.finishClosing(overlayType);
    }
  }

  private retirePanel(): number {
    this.invalidatePanel();
    const generation = this.openGeneration();
    this.portal.set(null);
    this.stopPositioning();
    this.registry.closeDescendants(this.id());
    return generation;
  }

  private stopPositioning(): void {
    this.disposePositioning?.();
    this.disposePositioning = undefined;
    this.positionPass++;
  }

  private disableScrollStrategy(): void {
    this.scrollStrategy.disable();
    this.scrollStrategy = new NoopScrollStrategy();
  }

  private finishClosing(overlayType: string | undefined): void {
    if (overlayType) {
      this.cooldownManager.unregisterActive(overlayType, this);
    }

    this.renderedContent = null;
    this.openContainer = null;
    this.isOpen.set(false);
    this.finalPlacement.set(undefined);
    this.referenceHidden.set(false);
    this.instantTransition.set(false);

    if (this.finalFocusReleased) {
      this.finalFocus = null;
      this.finalFocusReleased = false;
    }
  }

  /**
   * Drop `data-instant` as the element goes into its exit state, so a normal
   * close still animates out.
   *
   * The timing is the whole point. Consumers opt out of instant transitions with
   * `[data-instant][data-enter] { animation: none }`, so an element left in its
   * enter state without the attribute matches its entrance rule again and
   * replays that animation from its opening frame - the panel blinks out and
   * back before it exits. Removing it here keeps that window closed: the exit
   * state is applied synchronously by the `detach()` that follows.
   */
  private clearInstantAttribute(portal: NgpPortal): void {
    for (const element of portal.getElements()) {
      element.removeAttribute('data-instant');
    }
  }

  /**
   * Destroy the view of a portal kept alive by `keepMounted`, if there is one. Used when it
   * can no longer be reused (the content changed) or when the overlay itself is torn down.
   */
  private discardKeptMounted(): void {
    this.keptMounted?.portal.destroyView();
    this.keptMounted = null;
  }

  /**
   * Get the transform origin for the overlay
   */
  private getTransformOrigin(placement = this.config.placement?.() ?? 'top'): string {
    const basePlacement = placement.split('-')[0]; // Extract "top", "bottom", etc.
    const alignment = placement.split('-')[1]; // Extract "start" or "end"

    const map: Record<string, string> = {
      top: 'bottom',
      bottom: 'top',
      left: 'right',
      right: 'left',
    };

    let x = 'center';
    let y = 'center';

    if (basePlacement === 'top' || basePlacement === 'bottom') {
      y = map[basePlacement];
      if (alignment === 'start') x = 'left';
      else if (alignment === 'end') x = 'right';
    } else {
      x = map[basePlacement];
      if (alignment === 'start') y = 'top';
      else if (alignment === 'end') y = 'bottom';
    }

    return `${y} ${x}`;
  }

  /**
   * Register the arrow element for positioning
   * @param arrowElement The arrow element
   * @param padding Optional padding signal between the arrow and the edges of the floating element
   * @internal
   */
  registerArrow(arrowElement: HTMLElement | null, padding?: Signal<number | undefined>): void {
    this.arrowElement = arrowElement;
    this.arrowPadding = padding;
  }

  /**
   * Remove the registered arrow element
   * @internal
   */
  unregisterArrow(): void {
    this.arrowElement = null;
    this.arrowPadding = undefined;
  }

  /**
   * Resolve the container element from the configuration
   * @internal
   */
  private resolveContainer(): HTMLElement {
    const rawContainer = isSignal(this.config.container)
      ? this.config.container()
      : this.config.container;

    if (!rawContainer) {
      return this.document.body;
    }

    if (typeof rawContainer === 'string') {
      const element = this.document.querySelector(rawContainer);
      if (!element) {
        // Fallback to document.body if the container is not found
        console.warn(
          `NgPrimitives: Container element with selector "${rawContainer}" not found. Falling back to document.body.`,
        );
        return this.document.body;
      }

      return element as HTMLElement;
    }

    return rawContainer;
  }
}

/**
 * Helper function to create an overlay in a single call
 * @internal
 */
export function createOverlay<T>(config: NgpOverlayConfig<T>): NgpOverlay<T> {
  // we run the overlay creation in the injector context to ensure that it can call the inject function
  return runInInjectionContext(config.injector, () => new NgpOverlay<T>(config));
}

/**
 * Helper function to inject the NgpOverlay instance
 * @internal
 */
export function injectOverlay<T>(): NgpOverlay<T> {
  return inject(NgpOverlay);
}

export interface OverlayHideImmediateOptions {
  /**
   * When true, bypass `keepMounted` and fully destroy any kept-alive portal - used when the
   * overlay itself is being torn down (see `destroy()`), not just hidden.
   */
  forceDestroy?: boolean;
  /**
   * When true, end an exit animation that is already running instead of letting it play out.
   * Used when another overlay of the same type is replacing this one during its cooldown, so
   * the swap reads as one movement rather than a cross-fade.
   */
  skipExitAnimation?: boolean;
}

interface OverlayDestroyOptions extends OverlayHideImmediateOptions {
  /** If true, skip exit animations and remove immediately. */
  immediate?: boolean;
}

export interface OverlayTriggerOptions {
  /**
   * Whether the visibility change should be immediate.
   */
  immediate?: boolean;
  /**
   * The origin of the focus event that triggered the visibility change.
   */
  origin?: FocusOrigin;
  /**
   * Force focus restoration with `true`, falling back to the trigger when nothing had focus
   * before opening. Pass `false` when the caller manages focus.
   * @internal
   */
  restoreFocus?: boolean;
  /**
   * The element an outside press landed on, when that press closed the overlay.
   * @internal
   */
  outsidePressTarget?: Element;
  /**
   * Whether the owner of the open state closes the overlay, committing a close that
   * `requestOpenChange` declined.
   * @internal
   */
  fromOwner?: boolean;
}

/** An open `requestOpenChange` declined, and where the press that asked for it landed, if any. */
interface DeclinedOpen {
  readonly open: true;
  readonly press: Element | null;
}

/** A close `requestOpenChange` declined, with the options it was asked with. */
interface DeclinedClose {
  readonly open: false;
  readonly options: OverlayTriggerOptions;
}

type DeclinedRequest = DeclinedOpen | DeclinedClose;

/** The host of the shadow root the element is in, so a walk up can leave the shadow tree. */
function shadowHostOf(element: Element): Element | null {
  const root = element.getRootNode();
  return root instanceof ShadowRoot ? root.host : null;
}
