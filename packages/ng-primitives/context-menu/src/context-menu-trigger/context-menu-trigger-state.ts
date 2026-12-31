import { FocusOrigin, InputModalityDetector } from '@angular/cdk/a11y';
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
import { NgpMenuTriggerState, NgpMenuTriggerStateToken } from 'ng-primitives/menu';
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
  styleBinding,
} from 'ng-primitives/state';

export interface NgpContextMenuTriggerState {
  /**
   * Whether the context menu is open.
   */
  readonly open: Signal<boolean>;

  /**
   * The focus origin that was used to open the menu.
   */
  readonly openOrigin: Signal<FocusOrigin>;

  /**
   * The container in which the menu should be attached.
   * @default document.body
   */
  readonly container: WritableSignal<HTMLElement | string | null>;

  /**
   * Show the context menu.
   */
  show(origin?: FocusOrigin): void;

  /**
   * Hide the context menu.
   */
  hide(origin?: FocusOrigin): void;

  /**
   * Set the container in which the menu should be attached. Takes effect the
   * next time the menu is opened; it does not move a menu that is already open.
   * @param container - The new container
   */
  setContainer(container: HTMLElement | string | null): void;

  /**
   * Set whether the pointer is over the menu content.
   */
  setPointerOverContent(isOver: boolean): void;
}

export interface NgpContextMenuTriggerProps<T = unknown> {
  /**
   * The menu template or component.
   */
  readonly menu?: Signal<NgpOverlayContent<T> | undefined>;

  /**
   * Whether the trigger is disabled.
   */
  readonly disabled?: Signal<boolean>;

  /**
   * The offset of the menu.
   */
  readonly offset?: Signal<NgpOffset>;

  /**
   * Whether the menu should flip when there is not enough space.
   */
  readonly flip?: Signal<NgpFlip>;

  /**
   * The container in which the menu should be attached.
   */
  readonly container?: Signal<HTMLElement | string | null>;

  /**
   * Configure shift behavior.
   */
  shift: NgpShift;

  /**
   * How the menu behaves when the window is scrolled.
   */
  readonly scrollBehavior?: Signal<'reposition' | 'block' | 'close'>;

  /**
   * Context to provide to the menu.
   */
  readonly context?: Signal<T>;
}

/** Duration in ms before a long-press fires. */
const LONG_PRESS_DURATION = 700;

/** Movement threshold in px to cancel a long-press. */
const LONG_PRESS_MOVE_THRESHOLD = 10;

export const [
  NgpContextMenuTriggerStateToken,
  ngpContextMenuTrigger,
  _injectContextMenuTriggerState,
  provideContextMenuTriggerState,
] = createPrimitive(
  'NgpContextMenuTrigger',
  <T>({
    disabled: _disabled = signal(false),
    menu: _menu = signal<NgpOverlayContent<T> | undefined>(undefined),
    offset: _offset = signal(2),
    flip: _flip = signal(true),
    context: _context = signal<T>(undefined as T),
    container: _container,
    scrollBehavior,
    shift,
  }: NgpContextMenuTriggerProps<T>) => {
    const element = injectElementRef();
    const injector = inject(Injector);
    const viewContainerRef = inject(ViewContainerRef);
    const inputModality = inject(InputModalityDetector);

    // Controlled properties
    const menu = controlled(_menu);
    const disabled = controlled(_disabled);
    const flip = controlled(_flip);
    const offset = controlled(_offset);
    const context = controlled(_context);
    const container = controlled(_container, 'body');
    const anchor = signal<Element | null>(null);
    const placement = signal<NgpPlacement>('right-start');

    // Internal state
    const overlay = signal<NgpOverlay<T> | null>(null);
    const open = computed(() => overlay()?.isOpen() ?? false);
    const openOrigin = signal<FocusOrigin>('program');
    const cursorPosition = signal<NgpPosition | null>(null);

    // Host bindings
    dataBinding(element, 'data-open', open);

    // Prevent iOS text selection and callout on long-press.
    // Only apply when the trigger is enabled so disabled triggers retain native behavior.
    styleBinding(element, '-webkit-touch-callout', () => (disabled?.() ? null : 'none'));

    // Long-press state
    let longPressTimer: ReturnType<typeof setTimeout> | null = null;
    let longPressStartX = 0;
    let longPressStartY = 0;
    let longPressTriggered = false;
    let longPressTarget: Element | undefined;

    // Event listeners
    listener(element, 'contextmenu', onContextMenu);
    listener(element, 'pointerdown', onPointerDown);
    listener(element, 'pointermove', onPointerMove);
    listener(element, 'pointerup', onPointerUp);
    listener(element, 'pointercancel', onPointerCancel);

    function onContextMenu(event: MouseEvent): void {
      if (disabled?.()) {
        return;
      }

      event.preventDefault();

      // If long-press already triggered, don't re-open
      if (longPressTriggered) {
        longPressTriggered = false;
        return;
      }

      cursorPosition.set({ x: event.clientX, y: event.clientY });
      // The Menu key and Shift+F10 fire contextmenu too, and browsers do not mark it as keyboard
      // input the same way (Chromium sends pointerType "mouse"), so go by the last input.
      openOrigin.set(inputModality.mostRecentModality ?? 'mouse');

      if (open()) {
        // Already open - reposition by updating cursor position and triggering reposition
        overlay()?.updatePosition();
      } else {
        showMenu(event.target as Element);
      }
    }

    function onPointerDown(event: PointerEvent): void {
      if (event.pointerType !== 'touch' || disabled?.()) {
        return;
      }

      longPressTriggered = false;
      longPressStartX = event.clientX;
      longPressStartY = event.clientY;
      longPressTarget = event.target as Element;

      longPressTimer = setTimeout(() => {
        longPressTriggered = true;
        cursorPosition.set({ x: longPressStartX, y: longPressStartY });
        openOrigin.set('touch');
        showMenu(longPressTarget);
      }, LONG_PRESS_DURATION);
    }

    function onPointerMove(event: PointerEvent): void {
      if (event.pointerType !== 'touch' || !longPressTimer) {
        return;
      }

      const dx = event.clientX - longPressStartX;
      const dy = event.clientY - longPressStartY;
      if (Math.sqrt(dx * dx + dy * dy) > LONG_PRESS_MOVE_THRESHOLD) {
        cancelLongPress();
      }
    }

    function onPointerUp(event: PointerEvent): void {
      if (event.pointerType !== 'touch') {
        return;
      }
      cancelLongPress();
    }

    function onPointerCancel(event: PointerEvent): void {
      if (event.pointerType !== 'touch') {
        return;
      }
      cancelLongPress();
    }

    function cancelLongPress(): void {
      if (longPressTimer) {
        clearTimeout(longPressTimer);
        longPressTimer = null;
      }
      longPressTriggered = false;
    }

    onDestroy(() => cancelLongPress());

    function showMenu(pressTarget?: Element): void {
      if (!overlay()) {
        createOverlayInstance();
      }
      const currentOverlay = overlay();
      currentOverlay?.show({ pressTarget }).then(() => {
        // Content can disable the trigger during attachment, before the overlay marks itself open.
        if (disabled() && currentOverlay.isOpen()) {
          currentOverlay.hide();
        }
      });
    }

    function show(origin: FocusOrigin = 'program'): void {
      openOrigin.set(origin);
      showMenu();
    }

    function hide(origin: FocusOrigin = 'program'): void {
      const currentOverlay = overlay();
      if (!currentOverlay) {
        return;
      }
      currentOverlay.hide({ origin });
    }

    function createOverlayInstance(): void {
      const menuContent = menu?.();

      if (!menuContent) {
        throw new Error('Context menu must be either a TemplateRef or a ComponentType');
      }

      const config: NgpOverlayConfig<T> = {
        content: menu,
        triggerElement: element.nativeElement,
        viewContainerRef,
        injector,
        context,
        container,
        anchorElement: anchor,
        offset,
        flip: flip(),
        shift,
        placement,
        closeOnOutsideClick: true,
        closeOnEscape: true,
        treatTriggerClickAsOutside: true,
        restoreFocus: true,
        scrollBehaviour: scrollBehavior?.() ?? 'close',
        overlayType: 'menu',
        // An explicit anchor takes precedence until it is cleared.
        position: computed(() => (anchor() ? null : cursorPosition())),
        trackPosition: true,
      };

      overlay.set(createOverlay(config));
    }

    function setContainer(newContainer: HTMLElement | string | null): void {
      container.set(newContainer);
    }

    function setPointerOverContent(_isOver: boolean): void {
      // No-op for context menu
    }

    function setDisabled(value: boolean): void {
      disabled.set(value);
      if (value) {
        cancelLongPress();
        // hide also cancels a scheduled opening before open() becomes true.
        hide();
      }
    }

    function setFlip(value: NgpFlip): void {
      flip.set(value);
      overlay()?.updateConfig({ flip: value });
    }

    function toggle(event: MouseEvent): void {
      const origin = event.detail === 0 ? 'keyboard' : 'mouse';
      if (open()) {
        hide(origin);
      } else if (!disabled()) {
        cursorPosition.set(origin === 'mouse' ? { x: event.clientX, y: event.clientY } : null);
        show(origin);
      }
    }

    setMenuTriggerCompatState<T>({
      menu,
      placement,
      open,
      offset,
      disabled,
      flip,
      context,
      container,
      anchor,
      openOrigin,
      setDisabled,
      setFlip,
      setPlacement: placement.set,
      setOffset: offset.set,
      setContext: context.set,
      setAnchor: anchor.set,
      setContainer,
      show,
      hide,
      toggle,
      setMenu: menu.set,
      setPointerOverContent,
      // the area a context menu opens from is no name for it
      triggerElement: () => null,
    });

    return {
      open,
      openOrigin,
      container: deprecatedSetter(container, 'setContainer', setContainer),
      show,
      hide,
      setContainer,
      setPointerOverContent,
    } satisfies NgpContextMenuTriggerState;
  },
);

// Consumers can inject the full menu trigger state from the context menu's content.
function setMenuTriggerCompatState<T>(state: NgpMenuTriggerState<T>): void {
  const menuTriggerState = inject(NgpMenuTriggerStateToken, { optional: true }) as WritableSignal<
    NgpMenuTriggerState<T>
  > | null;

  menuTriggerState?.set(state);
}

export function injectContextMenuTriggerState(
  options?: StateInjectionOptions,
): Signal<NgpContextMenuTriggerState> {
  return _injectContextMenuTriggerState(options) as Signal<NgpContextMenuTriggerState>;
}
