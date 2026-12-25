import { FocusOrigin } from '@angular/cdk/a11y';
import { Directionality } from '@angular/cdk/bidi';
import {
  computed,
  inject,
  Injector,
  signal,
  Signal,
  ViewContainerRef,
  WritableSignal,
} from '@angular/core';
import { injectElementRef } from 'ng-primitives/internal';
import {
  createOverlay,
  NgpFlip,
  NgpOffset,
  NgpOverlay,
  NgpOverlayConfig,
  NgpOverlayContent,
  NgpPlacement,
  NgpShift,
} from 'ng-primitives/portal';
import {
  attrBinding,
  controlled,
  createPrimitive,
  dataBinding,
  deprecatedSetter,
  listener,
  onDestroy,
} from 'ng-primitives/state';
import { uniqueId } from 'ng-primitives/utils';
import { injectNavigationMenuItemState } from '../navigation-menu-item/navigation-menu-item-state';
import { injectNavigationMenuState } from '../navigation-menu/navigation-menu-state';

export interface NgpNavigationMenuTriggerState {
  /**
   * The content template or component.
   */
  readonly content: Signal<NgpOverlayContent<unknown> | undefined>;

  /**
   * Whether the trigger is disabled.
   */
  readonly disabled: Signal<boolean>;

  /**
   * The placement of the content.
   */
  readonly placement: Signal<NgpPlacement>;

  /**
   * The offset of the content.
   */
  readonly offset: Signal<NgpOffset>;

  /**
   * Whether the content should flip when there is not enough space.
   */
  readonly flip: Signal<NgpFlip>;

  /**
   * The shift configuration for the content.
   */
  readonly shift: Signal<NgpShift>;

  /**
   * The container for the content.
   */
  readonly container: WritableSignal<HTMLElement | string | null>;

  /**
   * Whether the content is currently open.
   */
  readonly open: Signal<boolean>;

  /**
   * The unique ID for accessibility.
   */
  readonly id: string;

  /**
   * The ID of the associated content panel.
   */
  readonly contentId: Signal<string | undefined>;

  /**
   * Show the content.
   */
  show(): void;

  /**
   * Hide the content.
   * @param origin The focus origin
   */
  hide(origin?: FocusOrigin): void;

  /**
   * Focus the first item in the content.
   */
  focusFirstContentItem(): void;

  /**
   * Focus the last item in the content.
   */
  focusLastContentItem(): void;

  /**
   * Set the content ID.
   * @param id The content ID
   */
  setContentId(id: string): void;

  /**
   * Set the container in which the content should be attached. Takes effect the
   * next time the content is opened; it does not move content that is already
   * open.
   * @param container The new container
   */
  setContainer(container: HTMLElement | string | null): void;

  /**
   * Update pointer over content state.
   * @param isOver Whether pointer is over content
   */
  setPointerOverContent(isOver: boolean): void;

  /**
   * Update focus inside content state.
   * @param isFocused Whether focus is inside the content
   */
  setFocusInsideContent(isFocused: boolean): void;

  /**
   * Register focus functions from content.
   * @param focusFirst Function to focus first item
   * @param focusLast Function to focus last item
   */
  registerContentFocusFunctions(focusFirst: () => void, focusLast: () => void): void;
}

export interface NgpNavigationMenuTriggerProps {
  /**
   * The content template or component.
   */
  readonly content?: Signal<NgpOverlayContent<unknown> | undefined>;

  /**
   * Whether the trigger is disabled.
   */
  readonly disabled?: Signal<boolean>;

  /**
   * The placement of the content.
   */
  readonly placement?: Signal<NgpPlacement>;

  /**
   * The offset of the content.
   */
  readonly offset?: Signal<NgpOffset>;

  /**
   * Whether the content should flip.
   */
  readonly flip?: Signal<NgpFlip>;

  /**
   * The shift configuration.
   */
  readonly shift?: Signal<NgpShift>;

  /**
   * The container for the content.
   */
  readonly container?: Signal<HTMLElement | string | null>;

  /**
   * The cooldown duration in milliseconds.
   */
  readonly cooldown?: Signal<number>;
}

export const [
  NgpNavigationMenuTriggerStateToken,
  ngpNavigationMenuTrigger,
  injectNavigationMenuTriggerState,
  provideNavigationMenuTriggerState,
] = createPrimitive(
  'NgpNavigationMenuTrigger',
  ({
    content: _content = signal(undefined),
    disabled: _disabled = signal(false),
    placement: _placement = signal('bottom-start'),
    offset: _offset = signal(4),
    flip: _flip = signal(true),
    shift: _shift = signal(undefined),
    container: _container = signal('body'),
    cooldown: _cooldown = signal(300),
  }: NgpNavigationMenuTriggerProps) => {
    const element = injectElementRef();
    const injector = inject(Injector);
    const viewContainerRef = inject(ViewContainerRef);
    const directionality = inject(Directionality);
    const navigationMenuState = injectNavigationMenuState();
    const navigationMenuItemState = injectNavigationMenuItemState();

    // Controlled properties - use asReadonly() for public interface
    const content = controlled(_content);
    const disabled = controlled(_disabled);
    const placement = controlled(_placement);
    const offset = controlled(_offset);
    const flip = controlled(_flip);
    const shift = controlled(_shift);
    const container = controlled(_container);
    const cooldown = controlled(_cooldown);

    // Internal state
    const id = uniqueId('navigation-menu-trigger');
    const contentId = signal<string | undefined>(undefined);
    const overlay = signal<NgpOverlay<unknown> | null>(null);
    const open = computed(() => navigationMenuItemState().active());
    let showTimeout: ReturnType<typeof setTimeout> | null = null;
    let hideTimeout: ReturnType<typeof setTimeout> | null = null;
    let isPointerOverTrigger = false;
    let isPointerOverContent = false;
    let isFocusInsideContent = false;
    let contentFocusFirstFn: (() => void) | null = null;
    let contentFocusLastFn: (() => void) | null = null;
    let wasOpen = false;
    // Whether the pointer resting on the trigger opened the menu, and no press has touched it since.
    let openedByHover = false;
    // The pointer type of a primary-button press on the trigger, kept until its click. Clicks
    // without one (keyboard, screen readers) see null.
    let lastPointerType: string | null = null;

    // Host bindings
    attrBinding(element, 'id', id);
    attrBinding(element, 'aria-haspopup', 'menu');
    attrBinding(element, 'aria-expanded', open);
    attrBinding(element, 'aria-controls', () => contentId() ?? null);
    dataBinding(element, 'data-open', open);
    dataBinding(element, 'data-disabled', disabled);

    // Event listeners
    listener(element, 'pointerenter', onPointerEnter);
    listener(element, 'pointerleave', onPointerLeave);
    listener(element, 'focus', onFocus);
    listener(element, 'blur', onBlur);
    listener(element, 'pointerdown', onPointerDown);
    listener(element, 'pointercancel', clearPointerType);
    listener(element, 'click', onClick);
    listener(element, 'keydown', onKeydown);

    // Cleanup on destroy
    onDestroy(() => {
      clearShowTimeout();
      clearHideTimeout();
      // the trigger closes the overlay itself here: the menu may be destroyed with it and can no
      // longer emit `valueChange` (Angular NG0953)
      wasOpen = false;
      overlay()?.destroy();
      contentFocusFirstFn = null;
      contentFocusLastFn = null;
    });

    // Methods
    function onPointerEnter(event: PointerEvent): void {
      if (disabled() || event.pointerType === 'touch') {
        return;
      }
      isPointerOverTrigger = true;
      clearHideTimeout();
      scheduleShow();
    }

    function onPointerLeave(event: PointerEvent): void {
      // a press dragged off the trigger never clicks it
      if (event.buttons !== 0) {
        clearPointerType();
      }

      if (disabled() || event.pointerType === 'touch') {
        return;
      }
      isPointerOverTrigger = false;
      openedByHover = false;
      clearShowTimeout();
      scheduleHide();
    }

    function onFocus(): void {
      if (disabled()) {
        return;
      }
      // Only clear hide timeout on focus, don't show
      // Menu should open on hover or enter key, not on focus alone
      clearHideTimeout();
    }

    function onBlur(): void {
      if (disabled()) {
        return;
      }
      // Don't hide if focus is moving to the content
      scheduleHide();
    }

    function onPointerDown(event: PointerEvent): void {
      lastPointerType = event.button === 0 ? event.pointerType : null;
    }

    // Not cleared on pointerup: it fires before the click that needs the pointer type.
    function clearPointerType(): void {
      lastPointerType = null;
    }

    function onClick(event: MouseEvent): void {
      const pointerType = lastPointerType;
      const wasOpenedByHover = openedByHover;
      clearPointerType();
      openedByHover = false;

      if (disabled()) {
        return;
      }

      // a pending hover delay would reopen the menu this click closes
      clearShowTimeout();

      // the pointer resting on the trigger already opened the menu, so the mouse or pen press
      // that follows must not close it again. Touch taps, keyboard and screen reader activation
      // still toggle it, and so does the next press.
      if (
        open() &&
        wasOpenedByHover &&
        event.detail !== 0 &&
        pointerType !== null &&
        pointerType !== 'touch'
      ) {
        return;
      }

      if (open()) {
        hide('mouse');
      } else {
        show();
      }
    }

    function onKeydown(event: KeyboardEvent): void {
      if (disabled()) {
        return;
      }

      const orientation = navigationMenuState().orientation();
      const isRtl = directionality.value === 'rtl';

      // Determine which arrow key opens content based on orientation
      const openKey =
        orientation === 'horizontal' ? 'ArrowDown' : isRtl ? 'ArrowLeft' : 'ArrowRight';
      const openLastKey =
        orientation === 'horizontal' ? 'ArrowUp' : isRtl ? 'ArrowRight' : 'ArrowLeft';

      if (event.key === openKey) {
        event.preventDefault();
        if (!open()) {
          // Wait for overlay to show, then focus first item (has built-in retry)
          show().then(() => focusFirstContentItem());
        } else {
          // Already open, just focus first item
          focusFirstContentItem();
        }
      } else if (event.key === openLastKey && open()) {
        event.preventDefault();
        // Focus last item in content
        focusLastContentItem();
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (open()) {
          focusFirstContentItem();
        } else {
          // Wait for overlay to show, then focus first item (has built-in retry)
          show().then(() => focusFirstContentItem());
        }
      } else if (event.key === 'Escape' && open()) {
        event.preventDefault();
        hide('keyboard');
      }
    }

    function scheduleShow(): void {
      clearShowTimeout();
      const delay = navigationMenuState().showDelay();

      if (delay === 0) {
        showOnHover();
        return;
      }

      showTimeout = setTimeout(showOnHover, delay);
    }

    // Only a menu the hover itself opened is marked: one a click or the keyboard opened stays a
    // menu the next click closes, however long the pointer rests on its trigger afterwards.
    function showOnHover(): void {
      const wasClosed = !open();
      show();
      openedByHover = wasClosed;
    }

    function scheduleHide(): void {
      clearHideTimeout();
      const delay = navigationMenuState().hideDelay();

      if (delay === 0) {
        hide();
        return;
      }

      hideTimeout = setTimeout(() => {
        // Only hide if pointer is not over trigger or content and focus is not inside content
        if (!isPointerOverTrigger && !isPointerOverContent && !isFocusInsideContent) {
          hide();
        }
      }, delay);
    }

    function clearShowTimeout(): void {
      if (showTimeout) {
        clearTimeout(showTimeout);
        showTimeout = null;
      }
    }

    function clearHideTimeout(): void {
      if (hideTimeout) {
        clearTimeout(hideTimeout);
        hideTimeout = null;
      }
    }

    function show(): Promise<void> {
      openedByHover = false;

      if (disabled()) {
        return Promise.resolve();
      }
      navigationMenuItemState().show();

      // Imperatively manage overlay - show it now
      return syncOverlayState(true);
    }

    function hide(origin: FocusOrigin = 'program'): void {
      navigationMenuItemState().hide();

      // Imperatively manage overlay - hide it now
      syncOverlayState(false, origin);
    }

    function syncOverlayState(
      shouldBeOpen: boolean,
      origin: FocusOrigin = 'program',
    ): Promise<void> {
      if (shouldBeOpen && !wasOpen) {
        wasOpen = true;
        return showOverlay();
      } else if (!shouldBeOpen && wasOpen) {
        hideOverlay(origin);
        wasOpen = false;
      }
      return Promise.resolve();
    }

    function showOverlay(): Promise<void> {
      if (!content()) {
        return Promise.resolve();
      }

      // Create overlay if needed
      if (!overlay()) {
        createOverlayInstance();
      }

      return overlay()?.show() ?? Promise.resolve();
    }

    function hideOverlay(origin: FocusOrigin): void {
      overlay()?.hide({ origin });
    }

    function createOverlayInstance(): void {
      const contentValue = content();

      if (!contentValue) {
        return;
      }

      const config: NgpOverlayConfig<unknown> = {
        content: content,
        triggerElement: element.nativeElement,
        injector,
        viewContainerRef,
        container,
        placement,
        offset: offset(),
        flip: flip(),
        shift: shift(),
        closeOnOutsideClick: true,
        closeOnEscape: true,
        overlayType: 'navigation-menu',
        cooldown: cooldown(),
        onClose: onOverlayClose,
      };

      const newOverlay = createOverlay(config);
      newOverlay.setFinalFocus(focusAfterClose);
      overlay.set(newOverlay);
    }

    /**
     * A keyboard close returns focus from the content to the trigger, also when a hover opened the
     * menu while something else had focus. Any other close leaves focus where it is.
     */
    function focusAfterClose(origin: FocusOrigin): HTMLElement | false {
      return origin === 'keyboard' && isFocusInsideContent ? element.nativeElement : false;
    }

    /**
     * The overlay closes itself on Escape, on an outside press and when its content is cleared.
     * Such a close closes the item too.
     */
    function onOverlayClose(): void {
      // a close the trigger started has already updated its state
      if (!wasOpen) {
        return;
      }
      wasOpen = false;
      navigationMenuItemState().hide();
    }

    function focusFirstContentItem(retryCount = 0): void {
      if (contentFocusFirstFn) {
        contentFocusFirstFn();
      } else if (retryCount < 3) {
        // Focus function not registered yet, retry after a frame
        requestAnimationFrame(() => focusFirstContentItem(retryCount + 1));
      }
    }

    function focusLastContentItem(retryCount = 0): void {
      if (contentFocusLastFn) {
        contentFocusLastFn();
      } else if (retryCount < 3) {
        // Focus function not registered yet, retry after a frame
        requestAnimationFrame(() => focusLastContentItem(retryCount + 1));
      }
    }

    function setContentId(newId: string): void {
      contentId.set(newId);
    }

    function setContainer(newContainer: HTMLElement | string | null): void {
      container.set(newContainer);
    }

    function setPointerOverContent(isOver: boolean): void {
      isPointerOverContent = isOver;
      if (isOver) {
        clearHideTimeout();
      } else {
        scheduleHide();
      }
    }

    function setFocusInsideContent(isFocused: boolean): void {
      isFocusInsideContent = isFocused;
      if (isFocused) {
        clearHideTimeout();
      } else {
        scheduleHide();
      }
    }

    function registerContentFocusFunctions(focusFirst: () => void, focusLast: () => void): void {
      contentFocusFirstFn = focusFirst;
      contentFocusLastFn = focusLast;
    }

    return {
      content: content.asReadonly(),
      disabled: disabled.asReadonly(),
      placement: placement.asReadonly(),
      offset: offset.asReadonly(),
      flip: flip.asReadonly(),
      shift: shift.asReadonly(),
      container: deprecatedSetter(container, 'setContainer', setContainer),
      open,
      id,
      contentId: computed(() => contentId()),
      show,
      hide,
      focusFirstContentItem,
      focusLastContentItem,
      setContentId,
      setContainer,
      setPointerOverContent,
      setFocusInsideContent,
      registerContentFocusFunctions,
    } satisfies NgpNavigationMenuTriggerState;
  },
);
