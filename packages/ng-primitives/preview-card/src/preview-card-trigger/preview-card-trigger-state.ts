import { FocusMonitor, FocusOrigin, InteractivityChecker } from '@angular/cdk/a11y';
import { computed, inject, Injector, signal, Signal, ViewContainerRef } from '@angular/core';
import {
  createFocusFilter,
  createHoverBridge,
  getTabbableCandidates,
  getFlatTreeParent,
  walkFlatTree,
  injectElementRef,
} from 'ng-primitives/internal';
import {
  createOverlay,
  NgpFlip,
  NgpOffset,
  NgpOverlay,
  NgpOverlayConfig,
  NgpOverlayContent,
  NgpShift,
  overlayOpenBinding,
} from 'ng-primitives/portal';
import {
  controlled,
  createPrimitive,
  dataBinding,
  listener,
  onDestroy,
  StateInjectionOptions,
} from 'ng-primitives/state';
import { safeTakeUntilDestroyed } from 'ng-primitives/utils';

export interface NgpPreviewCardTriggerState<T> {
  /**
   * The content rendered inside the preview card. Readonly so that the content has a
   * single mutation path - use `setPreviewCard`.
   */
  readonly previewCard: Signal<NgpOverlayContent<T> | undefined>;
  /**
   * The container the preview card is attached to. Readonly - use `setContainer`.
   * @default document.body
   */
  readonly container: Signal<HTMLElement | string | null>;
  /** Whether the preview card is currently open. */
  readonly open: Signal<boolean>;
  /**
   * Set the content rendered inside the preview card. This is how a reusable component
   * wires its own card component into the trigger. Takes effect the next time the card
   * is shown; it does not swap the content of a card that is already visible.
   * @param content - The template or component to render
   */
  setPreviewCard: (content: NgpOverlayContent<T> | undefined) => void;
  /**
   * Set the container the preview card is attached to. Takes effect the next time the
   * card is shown; it does not move a card that is already visible.
   * @param container - The new container
   */
  setContainer: (container: HTMLElement | string | null) => void;
  /** Set whether the preview card opens on first render when its open state is not bound. */
  setDefaultOpen: (defaultOpen: boolean) => void;
  /** Show the preview card. */
  show: () => void;
  /** Hide the preview card. */
  hide: () => void;
  /**
   * Called by the preview card as the pointer enters and leaves it, so the trigger can
   * keep the card open while the pointer is inside it.
   * @internal
   */
  setPointerOverCard: (isOver: boolean) => void;
  /**
   * Called by the preview card when focus leaves it.
   * @internal
   */
  onCardFocusOut: (next: EventTarget | null) => void;
  /**
   * Called by the preview card on keydown, so that with `tabIntoCard` Tab can leave the card
   * for the page around the trigger.
   * @internal
   */
  onCardKeydown: (event: KeyboardEvent) => void;
}

export interface NgpPreviewCardTriggerProps<T> {
  /** Access the preview card template ref. */
  readonly previewCard?: Signal<NgpOverlayContent<T> | undefined>;
  /**
   * Whether the preview card is open. Leave `undefined` to let the trigger manage it.
   */
  readonly open?: Signal<boolean | undefined>;
  /**
   * Whether the preview card opens on first render when `open` is `undefined`.
   * @default false
   */
  readonly defaultOpen?: Signal<boolean>;
  /**
   * Whether the preview card is disabled. This allows the preview card to be enabled or disabled dynamically.
   * @default false
   */
  readonly disabled?: Signal<boolean>;
  /**
   * Define the placement of the preview card relative to the trigger.
   * @default 'bottom'
   */
  readonly placement?: Signal<NgpPreviewCardPlacement>;
  /**
   * Define the offset of the preview card relative to the trigger.
   * Can be a number (applies to mainAxis) or an object with mainAxis, crossAxis, and alignmentAxis.
   * @default 4
   */
  readonly offset?: Signal<NgpOffset>;
  /**
   * Define the delay before the preview card is displayed.
   * @default 600
   */
  readonly showDelay?: Signal<number>;
  /**
   * Define the delay before the preview card is hidden.
   * @default 300
   */
  readonly hideDelay?: Signal<number>;
  /**
   * Define whether the preview card should flip when there is not enough space.
   * Can be a boolean to enable/disable, or an object with padding and fallbackPlacements options.
   * @default true
   */
  readonly flip?: Signal<NgpFlip>;
  /**
   * Configure shift behavior to keep the preview card in view.
   * Can be a boolean to enable/disable, or an object with padding and limiter options.
   * @default undefined (enabled by default in overlay)
   */
  readonly shift?: Signal<NgpShift>;
  /**
   * Define the container in which the preview card should be attached.
   * @default document.body
   */
  readonly container?: Signal<HTMLElement | string | null>;
  /**
   * Define an anchor element for positioning the preview card.
   * If provided, the preview card will be positioned relative to this element instead of the trigger.
   */
  readonly anchor?: Signal<Element | null>;
  /**
   * Provide context to the preview card. This can be used to pass data to the preview card content.
   */
  readonly context?: Signal<T | undefined>;
  /**
   * Defines how the preview card behaves when the window is scrolled.
   * @default 'reposition'
   */
  readonly scrollBehavior?: Signal<'reposition' | 'close'>;
  /**
   * Define the cooldown duration in milliseconds.
   * When moving from one preview card to another within this duration,
   * the showDelay is skipped for the new card.
   * @default 300
   */
  readonly cooldown?: Signal<number>;
  /**
   * Whether Tab from the trigger moves focus into the open card, and Tab from the card's last
   * focusable element continues to the element after the trigger. Keyboard focus on the trigger
   * then opens the card without the show delay, so Tab always finds it open.
   * @default false
   */
  readonly tabIntoCard?: Signal<boolean>;
  /** Callback fired when the open state changes. */
  readonly onOpenChange?: (value: boolean) => void;
}

export const [
  NgpPreviewCardTriggerStateToken,
  ngpPreviewCardTrigger,
  _injectPreviewCardTriggerState,
  providePreviewCardTriggerState,
] = createPrimitive(
  'NgpPreviewCardTrigger',
  <T>({
    previewCard: _previewCard = signal<NgpOverlayContent<T> | undefined>(undefined),
    open: _open,
    defaultOpen: _defaultOpen,
    disabled = signal<boolean>(false),
    placement = signal<NgpPreviewCardPlacement>('bottom'),
    offset = signal<NgpOffset>(4),
    showDelay = signal<number>(600),
    hideDelay = signal<number>(300),
    flip = signal<NgpFlip>(true),
    shift = signal<NgpShift>(undefined),
    container: _container,
    anchor = signal<Element | null>(null),
    context = signal<T | undefined>(undefined),
    scrollBehavior = signal<'reposition' | 'close'>('reposition'),
    cooldown = signal<number>(300),
    tabIntoCard = signal<boolean>(false),
    onOpenChange,
  }: NgpPreviewCardTriggerProps<T>): NgpPreviewCardTriggerState<T> => {
    const elementRef = injectElementRef<HTMLElement>();
    const viewContainerRef = inject(ViewContainerRef);
    const injector = inject(Injector);
    const focusMonitor = inject(FocusMonitor);
    const interactivityChecker = inject(InteractivityChecker);

    const previewCard = controlled(_previewCard);
    const container = controlled(_container, 'body');
    const defaultOpen = controlled(_defaultOpen, false);

    const overlay = signal<NgpOverlay<T> | null>(null);
    const open = computed(() => overlay()?.isOpen() ?? false);

    // The overlay tears itself down on the trigger's DestroyRef, and that teardown runs
    // its close callback. Emitting `openChange` at that point is meaningless - nobody
    // listens to a destroyed directive - and Angular warns (NG0953). This hook is
    // registered while the state is created, whereas the overlay registers its own when
    // it is first shown, so this one always runs first.
    let destroyed = false;
    onDestroy(() => {
      destroyed = true;
      // Unsubscribing does not remove the element from FocusMonitor's registry, so the
      // element info and its root-node listeners have to be released explicitly.
      focusMonitor.stopMonitoring(elementRef.nativeElement);
    });

    // Two show() calls inside the show delay both settle when that single open
    // completes, so track what has been announced rather than what was open per call.
    let announcedOpen = false;

    // Set while the closing card hands focus back to the trigger, so that keyboard focus
    // does not reopen it.
    let returningFocus = false;

    const triggerHovered = signal<boolean>(false);
    const cardHovered = signal<boolean>(false);

    // Hoverable content is inherent to a preview card - the point of the pattern is
    // to move into the card and read or click through it. The shared safe-polygon
    // bridge keeps the card open while the pointer crosses the gap between the
    // trigger and the card, and closes it promptly once the pointer leaves that
    // corridor rather than lingering for the full hide delay.
    const hoverBridge = createHoverBridge({
      isPointerInAnchor: () => triggerHovered() || cardHovered(),
      close: () => hideFromPointer(),
    });

    const openBinding = overlayOpenBinding({
      open: _open,
      defaultOpen,
      hasContent: computed(() => !!previewCard()),
      onOpenChange,
      openOverlay,
      closeOverlay: answering => {
        hoverBridge.clear();
        overlay()?.hide({ immediate: true, fromOwner: answering });
      },
    });

    // Host bindings.
    //
    // A preview card is deliberately invisible to assistive technology: the content
    // carries no role and is not linked to the trigger, and the trigger gets no
    // aria-expanded/aria-haspopup/aria-controls/aria-describedby. Announcing a rich,
    // interactive card as a link's *description* is worse than silence, and
    // aria-expanded would advertise a disclosure that cannot be operated by
    // keyboard. Only data attributes are exposed, for styling.
    dataBinding(elementRef, 'data-open', open);
    dataBinding(elementRef, 'data-placement', placement);
    dataBinding(elementRef, 'data-disabled', disabled);

    // Event listeners
    listener(elementRef, 'pointerenter', onPointerEnter);
    listener(elementRef, 'pointerleave', onPointerLeave);
    listener(elementRef, 'focusout', event => onFocusOut(event.relatedTarget));
    listener(elementRef, 'keydown', onKeydown);

    // Focus is how a sighted keyboard user reaches a preview card - without it they
    // get nothing at all. Only keyboard focus opens it, though: a tap on a touch
    // device focuses the link too, and a pointer press that focuses the trigger
    // would re-open a card the user has just dismissed. Deriving this from
    // FocusMonitor's origin covers both without preventing default on touchstart.
    focusMonitor
      .monitor(elementRef.nativeElement)
      .pipe(safeTakeUntilDestroyed())
      .subscribe(origin => {
        if (origin === 'keyboard' && !returningFocus) {
          // Opening at once means Tab goes into the card however soon the user presses it.
          show({ immediate: tabIntoCard() });
        }
      });

    /**
     * Touch has no hover state, so a tap would otherwise reveal a card over the
     * page the user is navigating to. Ignore touch pointers entirely.
     */
    function isTouch(event: PointerEvent): boolean {
      return event.pointerType === 'touch';
    }

    function onPointerEnter(event: PointerEvent): void {
      if (isTouch(event)) {
        return;
      }

      triggerHovered.set(true);
      hoverBridge.clear();
      show();
    }

    function onPointerLeave(event: PointerEvent): void {
      if (isTouch(event)) {
        return;
      }

      triggerHovered.set(false);

      const cardElement = overlay()?.getElements()[0];

      if (!cardElement) {
        hideFromPointer();
        return;
      }

      // Build a corridor from where the pointer left the trigger toward the card. If
      // one can't be built (e.g. the card is not positioned yet) fall back to
      // closing, so the card can never be stranded open.
      const started = hoverBridge.track({
        triggerRect: elementRef.nativeElement.getBoundingClientRect(),
        targetRect: cardElement.getBoundingClientRect(),
        exitPoint: { x: event.clientX, y: event.clientY },
      });

      if (!started) {
        hideFromPointer();
        return;
      }

      overlay()?.cancelPendingClose();
    }

    /**
     * Close when focus lands outside both the trigger and the card.
     *
     * The card root is out of the tab sequence but anything focusable inside it stays
     * reachable, so tabbing into the card must not tear it out from under the user.
     * Serves the trigger's own focusout and, forwarded by the card, focus leaving the
     * card - which is portalled outside the trigger so its events never reach here.
     */
    function onFocusOut(next: EventTarget | null): void {
      if (next instanceof Node && isInsidePreviewCard(next)) {
        return;
      }

      hide();
    }

    /** Whether a node is the trigger, the card, or inside either of them. */
    function isInsidePreviewCard(node: Node): boolean {
      return elementRef.nativeElement.contains(node) || isInsideCard(node);
    }

    /** Whether a node is the card or inside it. */
    function isInsideCard(node: Node): boolean {
      return getCardElements().some(element => element.contains(node));
    }

    /** The card's rendered elements, or none while it is closed. */
    function getCardElements(): HTMLElement[] {
      return overlay()?.getElements() ?? [];
    }

    /** A control that already handled Tab, such as an editor, keeps it. */
    function shouldHandleTab(event: KeyboardEvent): boolean {
      return (
        event.key === 'Tab' &&
        !event.defaultPrevented &&
        !event.altKey &&
        !event.ctrlKey &&
        !event.metaKey
      );
    }

    /**
     * The card is portalled away from the trigger, so the browser's tab order skips it.
     * With `tabIntoCard`, Tab from the trigger steps into the open card instead.
     */
    function onKeydown(event: KeyboardEvent): void {
      // A control nested in the trigger keeps its own place in the tab order.
      if (
        !tabIntoCard() ||
        !shouldHandleTab(event) ||
        event.shiftKey ||
        !open() ||
        event.target !== elementRef.nativeElement
      ) {
        return;
      }

      const [first] = getCardTabbables();

      if (first) {
        // A close the pointer scheduled would remove the card from under keyboard focus.
        hoverBridge.clear();
        overlay()?.cancelPendingClose();
        moveFocus(event, first);
      }
    }

    /**
     * Tab out of the card's edges continues from the trigger: Shift+Tab before its first
     * tabbable returns to the trigger, Tab after its last moves to what follows the trigger.
     * @internal
     */
    function onCardKeydown(event: KeyboardEvent): void {
      if (!tabIntoCard() || !shouldHandleTab(event) || !(event.target instanceof Node)) {
        return;
      }

      const focused = event.target;
      const tabbables = getCardTabbables();
      const first = tabbables.at(0);
      const last = tabbables.at(-1);

      if (event.shiftKey) {
        if (!first || !follows(focused, first)) {
          moveFocus(event, elementRef.nativeElement);
        }
        return;
      }

      if (last && follows(last, focused)) {
        return;
      }

      // With nothing after the trigger, the browser moves focus out of the page itself.
      const next = getTabbableAfterTrigger();

      if (next) {
        moveFocus(event, next);
      }
    }

    /**
     * Cancels the browser's own Tab only once focus has landed, so an element that refuses
     * focus, such as one outside a modal dialog, leaves Tab to the browser.
     */
    function moveFocus(event: KeyboardEvent, target: HTMLElement): void {
      focusMonitor.focusVia(target, 'keyboard');

      // In a shadow root, the document's active element is the shadow host.
      const root = target.getRootNode();
      const activeElement =
        root instanceof ShadowRoot ? root.activeElement : target.ownerDocument.activeElement;

      if (activeElement === target) {
        event.preventDefault();
      }
    }

    /**
     * The card's tabbable elements, in DOM order, by the rules the focus trap uses. Positive
     * `tabindex` values and shadow roots are not taken into account.
     */
    function getCardTabbables(): HTMLElement[] {
      const canTakeFocus = createFocusFilter(interactivityChecker, elementRef.nativeElement);

      return getCardElements().flatMap(card =>
        getTabbableCandidates(card, interactivityChecker).filter(canTakeFocus),
      );
    }

    /**
     * The first tabbable element after the trigger, outside the card. Controls nested in the
     * trigger come first, as they would without the card. In a focus trap, the search stays inside
     * it and wraps to its start, as the trap's own Tab does. Positive `tabindex` values are not
     * taken into account.
     */
    function getTabbableAfterTrigger(): HTMLElement | null {
      const trigger = elementRef.nativeElement;
      const focusTrap = getFocusTrap();
      const container = focusTrap ?? trigger.ownerDocument.body;
      const canTakeFocus = createFocusFilter(interactivityChecker, trigger);

      // Stops at the first match, so a Tab does not check every element of a large page.
      const findAfter = (from: Element): HTMLElement | null => {
        for (const element of walkFlatTree(container, from, isInsideCard)) {
          // an SVG element can be tabbable too, and has what the checks and focus() use
          const candidate = element as HTMLElement;

          if (interactivityChecker.isTabbable(candidate) && canTakeFocus(candidate)) {
            return candidate;
          }
        }
        return null;
      };

      return findAfter(trigger) ?? (focusTrap ? findAfter(focusTrap) : null);
    }

    /** The nearest focus trap around the trigger, across shadow roots. */
    function getFocusTrap(): HTMLElement | null {
      for (let node: Element | null = elementRef.nativeElement; node; ) {
        if (node instanceof HTMLElement && node.hasAttribute('data-focus-trap')) {
          return node;
        }
        node = getFlatTreeParent(node);
      }
      return null;
    }

    /** Whether `node` comes after `reference` in DOM order. */
    function follows(node: Node, reference: Node): boolean {
      return (reference.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    }

    /**
     * The card is about to be removed, and focus inside it would fall to the body. The card
     * belongs to the trigger, so focus goes back there.
     */
    function returnFocusFromCard(origin: FocusOrigin): void {
      const trigger = elementRef.nativeElement;
      const activeElement = trigger.ownerDocument.activeElement;

      if (!activeElement || !isInsideCard(activeElement)) {
        return;
      }

      // FocusMonitor emits synchronously, inside this call.
      returningFocus = true;

      try {
        focusMonitor.focusVia(trigger, origin, { preventScroll: true });
      } finally {
        returningFocus = false;
      }
    }

    /**
     * Called by the preview card as the pointer enters and leaves it.
     * @internal
     */
    function setPointerOverCard(isOver: boolean): void {
      cardHovered.set(isOver);

      if (isOver) {
        // The pointer made it across, so the corridor has done its job.
        hoverBridge.clear();
        overlay()?.cancelPendingClose();
        return;
      }

      if (!triggerHovered()) {
        hideFromPointer();
      }
    }

    function show(options?: { immediate?: boolean }): void {
      if (disabled() || !ensureOverlay()) {
        return;
      }

      // Only announce an open that actually happened, and only once. show() is reached
      // from both the pointer and the focus path, so two calls can be waiting on the
      // same scheduled open - and it may be cancelled before it ever appears.
      overlay()
        ?.show({ immediate: options?.immediate })
        .then(() => {
          if (open() && !announcedOpen) {
            announcedOpen = true;
            openBinding.announce(true);
          }
        });
    }

    /** Open for the binding or `defaultOpen`: no delay, nothing to report, disabled or not. */
    function openOverlay(answering: boolean): void {
      if (!ensureOverlay()) {
        return;
      }

      // Only an open that answers a declined request takes the press that asked for it.
      overlay()
        ?.show({ immediate: true, fromOwner: answering })
        .then(() => (announcedOpen ||= open()));
    }

    /** Create the overlay on first use. False when there is no content to show. */
    function ensureOverlay(): boolean {
      if (overlay()) {
        return true;
      }

      if (!previewCard()) {
        if (ngDevMode) {
          console.error(
            '[ngpPreviewCardTrigger]: Preview card must be a TemplateRef or a ComponentType.',
          );
        }

        // Hover and keyboard focus reach show() on their own, so throwing here would
        // fire on interaction - and from the focus subscription it would tear that
        // subscription down, leaving the trigger permanently inert.
        return false;
      }

      createOverlayInstance();
      return true;
    }

    function hide(): void {
      hoverBridge.clear();
      overlay()?.hide();
    }

    /**
     * Close as the pointer leaves, unless `tabIntoCard` put keyboard focus in the card: leaving
     * it then closes it. Focus from a click in the card does not hold it open.
     */
    function hideFromPointer(): void {
      const activeElement = elementRef.nativeElement.ownerDocument.activeElement;

      if (
        tabIntoCard() &&
        activeElement?.matches(':focus-visible') &&
        isInsideCard(activeElement)
      ) {
        hoverBridge.clear();
        return;
      }

      hide();
    }

    function setContainer(newContainer: HTMLElement | string | null): void {
      container.set(newContainer);
    }

    function setPreviewCard(content: NgpOverlayContent<T> | undefined): void {
      previewCard.set(content);
    }

    function setDefaultOpen(shouldOpen: boolean): void {
      defaultOpen.set(shouldOpen);
    }

    function createOverlayInstance(): void {
      const config: NgpOverlayConfig<T> = {
        content: previewCard,
        triggerElement: elementRef.nativeElement,
        anchorElement: anchor,
        injector,
        context,
        container,
        placement,
        offset: offset(),
        flip: flip(),
        shift: shift(),
        showDelay: showDelay(),
        hideDelay: hideDelay(),
        closeOnEscape: true,
        closeOnOutsideClick: true,
        // Only `tabIntoCard` moves focus into the card, and the overlay would return it to
        // whatever was focused when the card opened, which is not always the trigger;
        // `returnFocusFromCard` returns it to the trigger instead.
        restoreFocus: false,
        scrollBehaviour: scrollBehavior(),
        viewContainerRef,
        overlayType: 'preview-card',
        passive: true,
        cooldown: cooldown(),
        requestOpenChange: openBinding.requestOpenChange,
        isOpenControlled: openBinding.isOpenControlled,
        onClose: origin => {
          announcedOpen = false;

          if (!destroyed) {
            if (tabIntoCard()) {
              returnFocusFromCard(origin);
            }
            openBinding.announce(false);
          }
        },
      };

      overlay.set(createOverlay(config));
    }

    return {
      previewCard: previewCard.asReadonly(),
      container: container.asReadonly(),
      open,
      setPreviewCard,
      setContainer,
      setDefaultOpen,
      show,
      hide,
      setPointerOverCard,
      onCardFocusOut: onFocusOut,
      onCardKeydown,
    } satisfies NgpPreviewCardTriggerState<T>;
  },
);

export function injectPreviewCardTriggerState<T>(
  options?: StateInjectionOptions,
): Signal<NgpPreviewCardTriggerState<T>> {
  return _injectPreviewCardTriggerState(options) as Signal<NgpPreviewCardTriggerState<T>>;
}

export type NgpPreviewCardPlacement =
  | 'top'
  | 'right'
  | 'bottom'
  | 'left'
  | 'top-start'
  | 'top-end'
  | 'right-start'
  | 'right-end'
  | 'bottom-start'
  | 'bottom-end'
  | 'left-start'
  | 'left-end';
