import { FocusMonitor, getAriaReferenceIds } from '@angular/cdk/a11y';
import {
  afterNextRender,
  signal,
  Signal,
  WritableSignal,
  Injector,
  inject,
  ViewContainerRef,
  computed,
  ElementRef,
  untracked,
} from '@angular/core';
import {
  addAriaReferencedIds,
  createHoverBridge,
  HoverBridgePoint,
  injectElementRef,
  isTextEntryTarget,
  NgpFocusRestoration,
} from 'ng-primitives/internal';
import {
  createOverlay,
  NgpFlip,
  NgpOffset,
  NgpOverlay,
  NgpOverlayConfig,
  NgpOverlayContent,
  NgpPlacement,
  NgpPosition,
  NgpShift,
} from 'ng-primitives/portal';
import {
  controlled,
  createPrimitive,
  dataBinding,
  deprecatedSetter,
  listener,
  onDestroy,
  StateInjectionOptions,
} from 'ng-primitives/state';
import { isString, onChange, safeTakeUntilDestroyed } from 'ng-primitives/utils';
import { NgpTooltipTextContentComponent } from '../tooltip-text-content/tooltip-text-content';

/**
 * Whether the element's own text is part of its accessible name, going by `aria-labelledby` and
 * `aria-label`. This is not a full accessible name computation.
 */
function isNamedByOwnText(element: HTMLElement): boolean {
  const labelledBy = getAriaReferenceIds(element, 'aria-labelledby');

  if (labelledBy.length > 0 && !labelledBy.includes(element.id)) {
    return false;
  }

  // An element that refers to itself adds its `aria-label`, or else its text, to the name.
  const label = element.getAttribute('aria-label')?.trim();
  return !label || label === element.textContent?.trim();
}

export interface NgpTooltipTriggerState<T> {
  /** Access the tooltip template ref. */
  readonly tooltip: WritableSignal<NgpOverlayContent<T> | string | null>;
  /**
   * Whether the tooltip is disabled. This allows the tooltip to be enabled or disabled dynamically.
   * Disabling closes an open tooltip.
   * @default false
   */
  readonly disabled: WritableSignal<boolean>;
  /**
   * Define the placement of the tooltip relative to the trigger.
   * @default 'top'
   */
  readonly placement: WritableSignal<NgpPlacement>;
  /**
   * Define the offset of the tooltip relative to the trigger.
   * Can be a number (applies to mainAxis) or an object with mainAxis, crossAxis, and alignmentAxis.
   * @default 0
   */
  readonly offset: WritableSignal<NgpOffset>;
  /**
   * Define the delay before the tooltip is displayed on hover or by `show()`. Keyboard,
   * screen-reader and programmatic focus skip it.
   * @default 500
   */
  readonly showDelay: WritableSignal<number>;
  /**
   * Define the delay before the tooltip is hidden.
   * @default 0
   */
  readonly hideDelay: WritableSignal<number>;
  /**
   * Define whether the tooltip should flip when there is not enough space for the tooltip.
   * Can be a boolean to enable/disable, or an object with padding and fallbackPlacements options.
   * @default true
   */
  readonly flip: WritableSignal<NgpFlip>;
  /**
   * Configure shift behavior to keep the tooltip in view.
   * Can be a boolean to enable/disable, or an object with padding and limiter options.
   * @default undefined (enabled by default in overlay)
   */
  readonly shift: WritableSignal<NgpShift>;
  /**
   * Define the container in which the tooltip should be attached.
   * @default document.body
   */
  readonly container: WritableSignal<HTMLElement | string | null>;
  /**
   * Define whether the tooltip should only show when the trigger element overflows.
   * @default false
   */
  readonly showOnOverflow: WritableSignal<boolean>;
  /**
   * Define an anchor element for positioning the tooltip.
   * If provided, the tooltip will be positioned relative to this element instead of the trigger.
   */
  readonly anchor: WritableSignal<Element | null>;
  /**
   * Provide context to the tooltip. This can be used to pass data to the tooltip content.
   */
  readonly context: WritableSignal<T | undefined>;
  /**
   * Define whether to use the text content of the trigger element as the tooltip content.
   * When enabled, the tooltip will display the text content of the trigger element.
   * @default true
   */
  readonly useTextContent: WritableSignal<boolean>;
  /**
   * Define whether to track the trigger element position on every animation frame.
   * Useful for moving elements like slider thumbs.
   * @default false
   */
  readonly trackPosition: WritableSignal<boolean>;
  /**
   * Programmatic position for the tooltip. When provided, the tooltip
   * will be positioned at these coordinates instead of the trigger element.
   * Use with trackPosition="true" for smooth cursor following.
   */
  readonly position: WritableSignal<NgpPosition | null>;
  /**
   * Defines how the tooltip behaves when the window is scrolled.
   * @default 'reposition'
   */
  readonly scrollBehavior: WritableSignal<'reposition' | 'close'>;
  /**
   * Define the cooldown duration in milliseconds.
   * When moving from one tooltip to another within this duration,
   * the showDelay is skipped for the new tooltip.
   * @default 300
   */
  readonly cooldown: WritableSignal<number>;
  /**
   * Whether hovering tooltip content keeps the tooltip open.
   * @default false
   */
  readonly hoverableContent: WritableSignal<boolean>;
  /**
   * Whether pressing the trigger closes the tooltip, including one still waiting for its show
   * delay. A press is a pointer down, Enter or Space, except in a text field.
   * @default false
   */
  readonly closeOnPress: WritableSignal<boolean>;
  /**
   * The overlay that manages the tooltip
   * @internal
   */
  readonly overlay: WritableSignal<NgpOverlay<T | string> | null>;
  /**
   * The unique id of the tooltip.
   */
  readonly tooltipId: Signal<string | undefined>;
  /**
   * The open state of the tooltip.
   * @internal
   */
  readonly open: Signal<boolean>;
  /**
   * Whether the trigger element overflowed at the last `showOnOverflow` show attempt.
   * Only measured then, so it is `false` until the first such attempt and holds that
   * measurement afterwards.
   */
  readonly hasOverflow: Signal<boolean>;
  /**
   * Tracks whether pointer is currently over tooltip content.
   */
  readonly contentHovered: Signal<boolean>;
  /**
   * Current pointer grace polygon used while crossing trigger -> tooltip.
   */
  readonly hoverBridgePolygon: Signal<HoverBridgePoint[] | null>;
  /**
   * Show the tooltip programmatically (skips cooldown so multiple tooltips can coexist).
   * Pass `true` to skip the show delay.
   */
  show: (immediate?: boolean) => void;
  /**
   * Hide the tooltip. Pass `true` to skip the hide delay.
   */
  hide: (immediate?: boolean) => void;
  /**
   * Set the tooltip id.
   */
  setTooltipId: (id: string) => void;
  /** Set the tooltip content. */
  setTooltip: (tooltip: NgpOverlayContent<T> | string | null) => void;
  /** Set whether the tooltip is disabled. */
  setDisabled: (disabled: boolean) => void;
  /** Set the placement of the tooltip relative to the trigger. */
  setPlacement: (placement: NgpPlacement) => void;
  /** Set the offset of the tooltip relative to the trigger. */
  setOffset: (offset: NgpOffset) => void;
  /** Set the delay before the tooltip is displayed. */
  setShowDelay: (showDelay: number) => void;
  /** Set the delay before the tooltip is hidden. */
  setHideDelay: (hideDelay: number) => void;
  /** Set the flip behaviour. */
  setFlip: (flip: NgpFlip) => void;
  /** Set the shift behaviour. */
  setShift: (shift: NgpShift) => void;
  /** Set the container in which the tooltip should be attached. */
  setContainer: (container: HTMLElement | string | null) => void;
  /** Set whether the tooltip only shows when the trigger element overflows. */
  setShowOnOverflow: (showOnOverflow: boolean) => void;
  /** Set the anchor element the tooltip is positioned against. */
  setAnchor: (anchor: Element | null) => void;
  /** Set the context passed to the tooltip content. */
  setContext: (context: T | undefined) => void;
  /** Set whether the trigger's text content is used as the tooltip content. */
  setUseTextContent: (useTextContent: boolean) => void;
  /** Set whether the trigger position is tracked on every animation frame. */
  setTrackPosition: (trackPosition: boolean) => void;
  /** Set the programmatic position the tooltip is placed at. */
  setPosition: (position: NgpPosition | null) => void;
  /** Set how the tooltip behaves when the window is scrolled. */
  setScrollBehavior: (scrollBehavior: 'reposition' | 'close') => void;
  /** Set the cooldown duration in milliseconds. */
  setCooldown: (cooldown: number) => void;
  /** Set whether hovering the tooltip content keeps it open. */
  setHoverableContent: (hoverableContent: boolean) => void;
  /** Set whether pressing the trigger closes the tooltip. */
  setCloseOnPress: (closeOnPress: boolean) => void;
  /**
   * Called by tooltip content when pointer enters the tooltip.
   * @internal
   */
  onTooltipHoverStart: () => void;
  /**
   * Called by tooltip content when pointer leaves the tooltip.
   * @internal
   */
  onTooltipHoverEnd: () => void;
}

export interface NgpTooltipTriggerProps<T> {
  /** Access the tooltip template ref. */
  readonly tooltip?: Signal<NgpOverlayContent<T> | string | null>;
  /**
   * Whether the tooltip is disabled. This allows the tooltip to be enabled or disabled dynamically.
   * Disabling closes an open tooltip.
   * @default false
   */
  readonly disabled?: Signal<boolean>;
  /**
   * Define the placement of the tooltip relative to the trigger.
   * @default 'top'
   */
  readonly placement?: Signal<NgpPlacement>;
  /**
   * Define the offset of the tooltip relative to the trigger.
   * Can be a number (applies to mainAxis) or an object with mainAxis, crossAxis, and alignmentAxis.
   * @default 0
   */
  readonly offset?: Signal<NgpOffset>;
  /**
   * Define the delay before the tooltip is displayed on hover or by `show()`. Keyboard,
   * screen-reader and programmatic focus skip it.
   * @default 500
   */
  readonly showDelay?: Signal<number>;
  /**
   * Define the delay before the tooltip is hidden.
   * @default 0
   */
  readonly hideDelay?: Signal<number>;
  /**
   * Define whether the tooltip should flip when there is not enough space for the tooltip.
   * Can be a boolean to enable/disable, or an object with padding and fallbackPlacements options.
   * @default true
   */
  readonly flip?: Signal<NgpFlip>;
  /**
   * Configure shift behavior to keep the tooltip in view.
   * Can be a boolean to enable/disable, or an object with padding and limiter options.
   * @default undefined (enabled by default in overlay)
   */
  readonly shift?: Signal<NgpShift>;
  /**
   * Define the container in which the tooltip should be attached.
   * @default document.body
   */
  readonly container?: Signal<HTMLElement | string | null>;
  /**
   * Define whether the tooltip should only show when the trigger element overflows.
   * @default false
   */
  readonly showOnOverflow?: Signal<boolean>;
  /**
   * Define an anchor element for positioning the tooltip.
   * If provided, the tooltip will be positioned relative to this element instead of the trigger.
   */
  readonly anchor?: Signal<Element | null>;
  /**
   * Provide context to the tooltip. This can be used to pass data to the tooltip content.
   */
  readonly context?: Signal<T | undefined>;
  /**
   * Define whether to use the text content of the trigger element as the tooltip content.
   * When enabled, the tooltip will display the text content of the trigger element.
   * @default true
   */
  readonly useTextContent?: Signal<boolean>;
  /**
   * Define whether to track the trigger element position on every animation frame.
   * Useful for moving elements like slider thumbs.
   * @default false
   */
  readonly trackPosition?: Signal<boolean>;
  /**
   * Programmatic position for the tooltip. When provided, the tooltip
   * will be positioned at these coordinates instead of the trigger element.
   * Use with trackPosition="true" for smooth cursor following.
   */
  readonly position?: Signal<NgpPosition | null>;
  /**
   * Defines how the tooltip behaves when the window is scrolled.
   * @default 'reposition'
   */
  readonly scrollBehavior?: Signal<'reposition' | 'close'>;
  /**
   * Define the cooldown duration in milliseconds.
   * When moving from one tooltip to another within this duration,
   * the showDelay is skipped for the new tooltip.
   * @default 300
   */
  readonly cooldown?: Signal<number>;
  /**
   * Whether hovering tooltip content keeps the tooltip open.
   * @default false
   */
  readonly hoverableContent?: Signal<boolean>;
  /**
   * Whether pressing the trigger closes the tooltip, including one still waiting for its show
   * delay. A press is a pointer down, Enter or Space, except in a text field.
   * @default false
   */
  readonly closeOnPress?: Signal<boolean>;
}

export const [
  NgpTooltipTriggerStateToken,
  ngpTooltipTrigger,
  _injectTooltipTriggerState,
  provideTooltipTriggerState,
] = createPrimitive(
  'NgpTooltipTrigger',
  <T>({
    tooltip: _tooltip,
    disabled: _disabled,
    placement: _placement,
    offset: _offset,
    showDelay: _showDelay,
    hideDelay: _hideDelay,
    flip: _flip,
    shift: _shift,
    container: _container,
    showOnOverflow: _showOnOverflow,
    anchor: _anchor,
    context: _context,
    useTextContent: _useTextContent,
    trackPosition: _trackPosition,
    position: _position,
    scrollBehavior: _scrollBehavior,
    cooldown: _cooldown,
    hoverableContent: _hoverableContent,
    closeOnPress: _closeOnPress,
  }: NgpTooltipTriggerProps<T>) => {
    const elementRef = injectElementRef();
    const injector = inject(Injector);
    const viewContainerRef = inject(ViewContainerRef);
    const trigger = inject(ElementRef<HTMLElement>);
    const tooltipTriggerState = injectTooltipTriggerState<T>();
    const focusMonitor = inject(FocusMonitor);
    const focusRestoration = inject(NgpFocusRestoration);

    // Every input is wrapped so the state can expose a setter for it - see the
    // setter block further down the factory.
    const tooltip = controlled<NgpOverlayContent<T> | string | null>(_tooltip, null);
    const disabled = controlled(_disabled, false);
    const placement = controlled<NgpPlacement>(_placement, 'top');
    const offset = controlled<NgpOffset>(_offset, 0);
    const showDelay = controlled(_showDelay, 500);
    const hideDelay = controlled(_hideDelay, 0);
    const flip = controlled<NgpFlip>(_flip, true);
    const shift = controlled<NgpShift>(_shift, undefined);
    const container = controlled<HTMLElement | string | null>(_container, 'body');
    const showOnOverflow = controlled(_showOnOverflow, false);
    const anchor = controlled<Element | null>(_anchor, null);
    const context = controlled<T | undefined>(_context, undefined);
    const useTextContent = controlled(_useTextContent, true);
    const trackPosition = controlled(_trackPosition, false);
    const position = controlled<NgpPosition | null>(_position, null);
    const scrollBehavior = controlled<'reposition' | 'close'>(_scrollBehavior, 'reposition');
    const cooldown = controlled(_cooldown, 300);
    const hoverableContent = controlled(_hoverableContent, false);
    const closeOnPress = controlled(_closeOnPress, false);

    const tooltipId = signal<string | undefined>(undefined);
    const triggerHovered = signal<boolean>(false);
    const contentHovered = signal<boolean>(false);
    const overlay = signal<NgpOverlay<T | string> | null>(null);
    // Measured fresh in `performShow` rather than tracked via an observer.
    const hasOverflow = signal(false);

    const open = computed(() => overlay()?.isOpen() ?? false);

    // Safe-polygon hover intent for hoverable tooltip content. Tooltips preserve
    // their original behaviour: no direction gate (requireForwardMovement off)
    // and a fixed crossing grace rather than an idle timer that resets on move.
    const hoverBridge = createHoverBridge({
      isPointerInAnchor: () => triggerHovered() || contentHovered(),
      close: () => hide(),
      resetFallbackOnMove: false,
    });

    // Host binding
    // Without a tooltip the overlay shows the trigger's own text. It only describes the trigger
    // when that text is not what assistive technology reads as its name. The attributes are not
    // reactive: they are read each time the tooltip opens.
    addAriaReferencedIds(elementRef, 'aria-describedby', () => {
      const id = overlay()?.ariaDescribedBy();
      return id && (tooltip() || !isNamedByOwnText(trigger.nativeElement)) ? id : undefined;
    });
    dataBinding(elementRef, 'data-open', () => (open() ? '' : null));

    // Whether the current focus opens the tooltip. Kept for the re-enable check below, which
    // runs after the focus event is over.
    let focusShowsTooltip = false;

    // Whether the last pointer on the trigger was a finger. A tap is followed by an emulated
    // `mouseenter`, and leaves the trigger matching `:hover`, but is not a hover.
    let touched = false;

    // Whether a press closed the tooltip for the current hover or focus. That hover or focus did
    // not ask for it again, so re-enabling must not reopen it; a new one may.
    let hoverDismissed = false;
    let focusDismissed = false;

    // Listeners
    listener(elementRef, 'pointerenter', event => (touched = event.pointerType === 'touch'));
    listener(elementRef, 'mouseenter', () => {
      hoverDismissed = false;
      if (!touched) {
        showFromInteraction();
      }
    });
    listener(elementRef, 'mouseleave', event => {
      hoverDismissed = false;
      hideFromInteraction(event);
    });
    listener(elementRef, 'blur', () => {
      focusDismissed = false;
      hideFromInteraction();
    });
    listener(elementRef, 'pointerdown', event => {
      if (!isTextEntryTarget(event.target)) {
        hideFromPress();
      }
    });
    listener(elementRef, 'keydown', event => {
      if ((event.key === 'Enter' || event.key === ' ') && !isTextEntryTarget(event.target)) {
        hideFromPress();
      }
    });

    // Pointer focus is left to hover, and focus an overlay hands back on close (which reports a
    // keyboard origin after an Escape) is not the user arriving. 'program' still opens it: a
    // screen reader moving focus sends no keydown, and `aria-describedby` carries the
    // tooltip's id only while it is open. FocusMonitor reports null on blur.
    focusMonitor
      .monitor(trigger.nativeElement)
      .pipe(safeTakeUntilDestroyed())
      .subscribe(origin =>
        untracked(() => {
          if (origin !== null) {
            focusDismissed = false;
          }

          focusShowsTooltip =
            origin !== null &&
            origin !== 'mouse' &&
            origin !== 'touch' &&
            !focusRestoration.isRestoring(trigger.nativeElement);

          if (focusShowsTooltip) {
            showFromInteraction(true);
          }
        }),
      );

    // The `show()` call since the last render, if any. A bound `disabled` only arrives then, so
    // it would close a tooltip that a handler shows right after disabling. Each call has its own
    // token, so the reset of an earlier call cannot clear a later one.
    let showRequest: object | null = null;

    onChange(disabled, (isDisabled, wasDisabled) => {
      // Interactions are ignored while disabled, so nothing else would close the tooltip, or
      // forget the pointer once it leaves.
      if (isDisabled && wasDisabled === false) {
        triggerHovered.set(false);
        contentHovered.set(false);
        if (!showRequest) {
          hide(true);
        }
        return;
      }

      // Re-enabling fires neither `mouseenter` nor `focus` for a pointer or focus that is
      // already on the trigger, so check for them instead.
      if (
        wasDisabled &&
        !isDisabled &&
        ((!touched && !hoverDismissed && trigger.nativeElement.matches(':hover')) ||
          (focusShowsTooltip && !focusDismissed))
      ) {
        showFromInteraction(focusShowsTooltip && !focusDismissed);
      }
    });

    onDestroy(() => {
      hoverBridge.clear();
      overlay()?.destroy();
      // Unsubscribing does not remove the element from FocusMonitor's registry, so the
      // element info and its root-node listeners have to be released explicitly.
      focusMonitor.stopMonitoring(trigger.nativeElement);
    });

    function show(immediate = false): void {
      const request = {};
      showRequest = request;
      afterNextRender(
        () => {
          if (showRequest === request) {
            showRequest = null;
          }
        },
        { injector },
      );
      performShow(true, immediate);
    }

    function hide(immediate = false): void {
      hoverBridge.clear();
      overlay()?.hide({ immediate });
    }

    /**
     * Show the tooltip from an interaction (respects disabled state, uses cooldown).
     * @param immediate Skip the show delay, which only keeps a passing pointer from opening it.
     * @internal
     */
    function showFromInteraction(immediate = false): void {
      if (tooltipTriggerState().disabled()) {
        return;
      }
      triggerHovered.set(true);
      hoverBridge.clear();
      performShow(false, immediate);
    }

    /**
     * Shared show logic.
     * @param skipCooldown When true, skip cooldown registration so multiple tooltips can coexist.
     * @param immediate When true, skip the show delay.
     */
    function performShow(skipCooldown: boolean, immediate: boolean): void {
      // If already open, cancel any pending close
      if (open()) {
        overlay()?.cancelPendingClose();
        return;
      }

      // Measuring here, rather than via an observer, also catches a content-only change
      // that never resizes the element.
      if (tooltipTriggerState().showOnOverflow()) {
        const overflowing =
          trigger.nativeElement.scrollWidth > trigger.nativeElement.clientWidth ||
          trigger.nativeElement.scrollHeight > trigger.nativeElement.clientHeight;

        hasOverflow.set(overflowing);

        if (!overflowing) {
          return;
        }
      }

      // Create the overlay if it doesn't exist yet
      if (!overlay()) {
        createOverlayInstance();
      }

      overlay()?.show({ skipCooldown, immediate });
    }

    function setTooltipId(id: string): void {
      tooltipId.set(id);
    }

    function setTooltip(newTooltip: NgpOverlayContent<T> | string | null): void {
      tooltip.set(newTooltip);
    }

    function setDisabled(isDisabled: boolean): void {
      // Unlike a bound `disabled`, this tells a `show()` before it from one after it.
      if (!disabled()) {
        showRequest = null;
      }
      disabled.set(isDisabled);
    }

    function setPlacement(newPlacement: NgpPlacement): void {
      placement.set(newPlacement);
    }

    function setOffset(newOffset: NgpOffset): void {
      offset.set(newOffset);
    }

    function setShowDelay(delay: number): void {
      showDelay.set(delay);
    }

    function setHideDelay(delay: number): void {
      hideDelay.set(delay);
    }

    function setFlip(shouldFlip: NgpFlip): void {
      flip.set(shouldFlip);
    }

    function setShift(shouldShift: NgpShift): void {
      shift.set(shouldShift);
    }

    function setContainer(newContainer: HTMLElement | string | null): void {
      container.set(newContainer);
    }

    function setShowOnOverflow(shouldShowOnOverflow: boolean): void {
      showOnOverflow.set(shouldShowOnOverflow);
    }

    function setAnchor(newAnchor: Element | null): void {
      anchor.set(newAnchor);
    }

    function setContext(newContext: T | undefined): void {
      context.set(newContext);
    }

    function setUseTextContent(shouldUseTextContent: boolean): void {
      useTextContent.set(shouldUseTextContent);
    }

    function setTrackPosition(shouldTrack: boolean): void {
      trackPosition.set(shouldTrack);
    }

    function setPosition(newPosition: NgpPosition | null): void {
      position.set(newPosition);
    }

    function setScrollBehavior(behavior: 'reposition' | 'close'): void {
      scrollBehavior.set(behavior);
    }

    function setCooldown(duration: number): void {
      cooldown.set(duration);
    }

    function setHoverableContent(isHoverable: boolean): void {
      hoverableContent.set(isHoverable);
    }

    function setCloseOnPress(shouldClose: boolean): void {
      closeOnPress.set(shouldClose);
    }

    /**
     * Hide the tooltip from an interaction (respects disabled state).
     * @internal
     */
    function hideFromInteraction(event?: MouseEvent): void {
      if (tooltipTriggerState().disabled()) {
        return;
      }

      triggerHovered.set(false);

      // Blur should close regardless of hover bridge or tooltip hover state.
      if (!event) {
        contentHovered.set(false);
        hoverBridge.clear();
        hide();
        return;
      }

      if (!tooltipTriggerState().hoverableContent()) {
        hide();
        return;
      }

      const tooltipElement = overlay()?.getElements()[0];
      if (!tooltipElement) {
        hide();
        return;
      }

      const started = hoverBridge.track({
        triggerRect: trigger.nativeElement.getBoundingClientRect(),
        targetRect: tooltipElement.getBoundingClientRect(),
        exitPoint: { x: event.clientX, y: event.clientY },
      });

      if (!started) {
        hide();
        return;
      }

      overlay()?.cancelPendingClose();
    }

    /**
     * With `closeOnPress`, hide the tooltip as the trigger is pressed: the user is done reading
     * what it does. This runs before the click, so a click handler can still show the tooltip.
     * @internal
     */
    function hideFromPress(): void {
      if (tooltipTriggerState().disabled() || !tooltipTriggerState().closeOnPress()) {
        return;
      }

      hoverDismissed = true;
      focusDismissed = true;
      contentHovered.set(false);
      hide(true);
    }

    /**
     * Called by tooltip content when pointer enters the tooltip.
     * @internal
     */
    function onTooltipHoverStart(): void {
      if (tooltipTriggerState().disabled() || !tooltipTriggerState().hoverableContent()) {
        return;
      }

      contentHovered.set(true);
      hoverBridge.clear();
      overlay()?.cancelPendingClose();
    }

    /**
     * Called by tooltip content when pointer leaves the tooltip.
     * @internal
     */
    function onTooltipHoverEnd(): void {
      if (tooltipTriggerState().disabled() || !tooltipTriggerState().hoverableContent()) {
        return;
      }

      contentHovered.set(false);

      if (!triggerHovered()) {
        hide();
      }
    }

    /**
     * What the overlay renders: the tooltip itself, or - when none is given - the
     * trigger's own text content wrapped in the text content component. Strings are
     * wrapped the same way. Null when there is nothing to show.
     *
     * The text content fallback reads the DOM, which is not reactive - it is resolved
     * afresh whenever the tooltip or `useTextContent` changes, but a trigger that
     * rewrites its own label keeps the text it was first shown with.
     */
    function resolveContent(): {
      content: NgpOverlayContent<T | string> | null;
      context: T | string | undefined;
    } {
      const value = tooltip();

      if (value) {
        return isString(value)
          ? { content: NgpTooltipTextContentComponent, context: value }
          : { content: value, context: tooltipTriggerState().context() };
      }

      const textContent = tooltipTriggerState().useTextContent()
        ? trigger.nativeElement.textContent?.trim() || ''
        : '';

      return textContent
        ? { content: NgpTooltipTextContentComponent, context: textContent }
        : { content: null, context: undefined };
    }

    /**
     * Create the overlay that will contain the tooltip
     */
    function createOverlayInstance(): void {
      const resolved = computed(resolveContent);
      const content = computed(() => resolved().content);
      const context = computed(() => resolved().context);

      if (!content()) {
        // Null is a tooltip left out on purpose; anything else is likely a mistake.
        if (ngDevMode && tooltip() !== null) {
          if (tooltipTriggerState().useTextContent()) {
            console.warn(
              '[ngpTooltipTrigger]: useTextContent is enabled but trigger element has no text content',
            );
          } else {
            console.error(
              '[ngpTooltipTrigger]: Tooltip must be a string, TemplateRef, or ComponentType. Alternatively, set useTextContent to true if none is provided.',
            );
          }
        }

        return;
      }

      // Create config for the overlay
      const config: NgpOverlayConfig<T | string> = {
        content,
        triggerElement: trigger.nativeElement,
        anchorElement: anchor,
        injector: injector,
        context,
        container,
        placement: placement,
        offset,
        flip: flip(),
        shift: shift(),
        showDelay,
        hideDelay,
        closeOnEscape: true,
        closeOnOutsideClick: true,
        viewContainerRef: viewContainerRef,
        trackPosition: trackPosition(),
        position: position,
        scrollBehaviour: scrollBehavior(),
        overlayType: 'tooltip',
        passive: true,
        cooldown: cooldown(),
      };

      // Create the overlay instance
      overlay.set(createOverlay(config));
    }

    const state = {
      tooltip: deprecatedSetter(tooltip, 'setTooltip', setTooltip),
      disabled: deprecatedSetter(disabled, 'setDisabled', setDisabled),
      placement: deprecatedSetter(placement, 'setPlacement', setPlacement),
      offset: deprecatedSetter(offset, 'setOffset', setOffset),
      showDelay: deprecatedSetter(showDelay, 'setShowDelay', setShowDelay),
      hideDelay: deprecatedSetter(hideDelay, 'setHideDelay', setHideDelay),
      flip: deprecatedSetter(flip, 'setFlip', setFlip),
      shift: deprecatedSetter(shift, 'setShift', setShift),
      container: deprecatedSetter(container, 'setContainer', setContainer),
      showOnOverflow: deprecatedSetter(showOnOverflow, 'setShowOnOverflow', setShowOnOverflow),
      anchor: deprecatedSetter(anchor, 'setAnchor', setAnchor),
      context: deprecatedSetter(context, 'setContext', setContext),
      useTextContent: deprecatedSetter(useTextContent, 'setUseTextContent', setUseTextContent),
      trackPosition: deprecatedSetter(trackPosition, 'setTrackPosition', setTrackPosition),
      position: deprecatedSetter(position, 'setPosition', setPosition),
      scrollBehavior: deprecatedSetter(scrollBehavior, 'setScrollBehavior', setScrollBehavior),
      cooldown: deprecatedSetter(cooldown, 'setCooldown', setCooldown),
      hoverableContent: deprecatedSetter(
        hoverableContent,
        'setHoverableContent',
        setHoverableContent,
      ),
      closeOnPress: deprecatedSetter(closeOnPress, 'setCloseOnPress', setCloseOnPress),
      overlay,
      tooltipId,
      open,
      hasOverflow,
      contentHovered,
      hoverBridgePolygon: hoverBridge.polygon,
      show,
      hide,
      setTooltipId,
      setTooltip,
      setDisabled,
      setPlacement,
      setOffset,
      setShowDelay,
      setHideDelay,
      setFlip,
      setShift,
      setContainer,
      setShowOnOverflow,
      setAnchor,
      setContext,
      setUseTextContent,
      setTrackPosition,
      setPosition,
      setScrollBehavior,
      setCooldown,
      setHoverableContent,
      setCloseOnPress,
      onTooltipHoverStart,
      onTooltipHoverEnd,
    } satisfies NgpTooltipTriggerState<T>;

    return state;
  },
);

export function injectTooltipTriggerState<T>(
  options?: StateInjectionOptions,
): Signal<NgpTooltipTriggerState<T>> {
  return _injectTooltipTriggerState(options) as Signal<NgpTooltipTriggerState<T>>;
}

/**
 * Where the tooltip is placed relative to its trigger.
 * @deprecated Identical to `NgpPlacement` from `ng-primitives/portal` - use that instead.
 * Will be removed in a future major.
 */
export type NgpTooltipPlacement = NgpPlacement;
