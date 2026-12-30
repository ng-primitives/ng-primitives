import { FocusOrigin } from '@angular/cdk/a11y';
import { Directionality } from '@angular/cdk/bidi';
import { computed, ElementRef, inject, Signal, signal } from '@angular/core';
import { ngpFocusTrap } from 'ng-primitives/focus-trap';
import {
  claimEscapeKey,
  createHoverTransitTracker,
  HoverTransitTracker,
  injectElementRef,
  labelledByTrigger,
} from 'ng-primitives/internal';
import { injectOverlay, NgpOverlayFinalFocus } from 'ng-primitives/portal';
import { injectRovingFocusGroupState } from 'ng-primitives/roving-focus';
import {
  attrBinding,
  createPrimitive,
  dataBinding,
  listener,
  onDestroy,
  styleBinding,
} from 'ng-primitives/state';
import { onChange } from 'ng-primitives/utils';
import { Subject } from 'rxjs';
import { injectMenuTriggerState } from '../menu-trigger/menu-trigger-state';

export interface NgpMenuState extends HoverTransitTracker {
  /**
   * Close the menu and any parent menus.
   * @param origin - The focus origin
   * @param options.immediate - Whether a bound root skips its hide delay
   */
  closeAllMenus(origin: FocusOrigin, options?: { immediate?: boolean }): void;
  /**
   * Subject that emits when submenus should be closed.
   * @internal
   */
  readonly closeSubmenus: Subject<HTMLElement>;
  /**
   * The panel's host element - the shared container a submenu trigger
   * suppresses pointer-events on while a sibling's hover-bridge is active.
   * @internal
   */
  readonly element: ElementRef<HTMLElement>;
  /**
   * Whether the root menu's open state is bound, so its binding decides for the whole chain.
   * @internal
   */
  isOpenControlled(): boolean;
  /**
   * Whether Escape closes only the submenu that has focus. The root menu's setting applies to
   * the whole chain.
   * @internal
   */
  escapesSubmenuOnly(): boolean;
}

export interface NgpMenuProps {
  /** Where focus goes when the menu closes. */
  readonly finalFocus?: Signal<NgpOverlayFinalFocus | null>;
  /**
   * @deprecated Has no effect: wrapping is set on the menu's roving focus group, through the
   * `ngpMenuWrap` or `ngpContextMenuWrap` input.
   */
  readonly wrap?: Signal<boolean>;
  /** Whether Escape closes only the submenu that has focus. Read from the root menu. */
  readonly escapeClosesOnlySubmenu?: Signal<boolean>;
}

export const [NgpMenuStateToken, ngpMenu, injectMenuState, provideMenuState] = createPrimitive(
  'NgpMenu',
  ({
    finalFocus = signal<NgpOverlayFinalFocus | null>(null),
    escapeClosesOnlySubmenu = signal(false),
  }: NgpMenuProps) => {
    const element = injectElementRef<HTMLElement>();
    const transit = createHoverTransitTracker();
    const overlay = injectOverlay();
    const directionality = inject(Directionality, { optional: true });
    const menuTrigger = injectMenuTriggerState();
    const parentMenu = injectMenuState({ optional: true, skipSelf: true });

    // Always trap focus in menus per WAI-ARIA guidelines (Tab should not navigate within menus)
    // Pass the open origin so focus trap uses the correct origin for :focus-visible styling
    const openOrigin = computed(() => menuTrigger()?.openOrigin() ?? 'program');
    const rovingFocusGroup = injectRovingFocusGroupState();
    ngpFocusTrap({
      focusOrigin: openOrigin,
      // after an Up Arrow on the trigger, the menu opens on its last item
      initialFocus: () =>
        menuTrigger()?.openFocus?.() === 'last' ? rovingFocusGroup().lastEnabledElement() : null,
    });

    // Register this element as the overlay outlet so floating-ui positions it correctly,
    // even when this directive is on a nested child component rather than the portal root.
    overlay.registerOutletElement(element.nativeElement);
    overlay.registerAvailableSizePrefix('--ngp-menu');

    // Set by an opted-in Escape, and read by the overlay's single call of a function final focus.
    let escapeClosesThisMenu = false;

    onChange(finalFocus, value =>
      overlay.setFinalFocus(
        typeof value === 'function' ? origin => resolveFinalFocus(value, origin) : value,
      ),
    );
    onDestroy(() => overlay.removeFinalFocus());

    // Host bindings
    attrBinding(element, 'role', 'menu');
    labelledByTrigger(element, () => menuTrigger()?.triggerElement());
    attrBinding(element, 'data-placement', overlay.finalPlacement);
    dataBinding(element, 'data-reference-hidden', overlay.referenceHidden);
    attrBinding(element, 'data-overlay', '');
    styleBinding(element, 'left.px', () => overlay.position().x ?? null);
    styleBinding(element, 'top.px', () => overlay.position().y ?? null);
    styleBinding(element, '--ngp-menu-trigger-width.px', overlay.triggerWidth);
    styleBinding(element, '--ngp-menu-transform-origin', overlay.transformOrigin);
    styleBinding(element, '--ngp-menu-available-width.px', overlay.availableWidth);
    styleBinding(element, '--ngp-menu-available-height.px', overlay.availableHeight);

    // Event listeners for pointer tracking and keyboard
    listener(element, 'pointerenter', onPointerEnter);
    listener(element, 'pointerleave', onPointerLeave);
    listener(element, 'keydown', onKeydown);

    // While the root is bound, Escape inside the menu is handled by onKeydown only: the overlay
    // registry dismissing it as well would report the same Escape to the binding twice.
    claimEscapeKey(
      event => isOpenControlled() && event.composedPath().includes(element.nativeElement),
    );

    // Subject to notify children to close submenus
    const closeSubmenus = new Subject<HTMLElement>();

    // Methods
    function onPointerEnter(): void {
      menuTrigger()?.setPointerOverContent(true);
    }

    function onPointerLeave(): void {
      menuTrigger()?.setPointerOverContent(false);
    }

    function onKeydown(event: KeyboardEvent): void {
      // Submenus turn closeOnEscape off, so the overlay registry never closes them and Escape
      // is handled here.
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();

        if (!escapesSubmenuOnly()) {
          // A second close would restore focus again once the menu, and its final focus, are gone,
          // so a menu already closing on its own leaves only the ones above it to close.
          if (overlay.isClosing()) {
            parentMenu()?.closeAllMenus('keyboard', { immediate: true });
          } else {
            closeAllMenus('keyboard', { immediate: true });
          }
          return;
        }

        // Opt-in: close only this menu and return focus to its submenu trigger, as ArrowLeft does.
        // A second close would restore focus again once the menu, and its final focus, are gone.
        escapeClosesThisMenu = true;
        if (!overlay.isClosing()) {
          const trigger = menuTrigger();
          if (trigger.hideFromInside) {
            trigger.hideFromInside('keyboard');
          } else if (isOpenControlled()) {
            closeAllMenus('keyboard', { immediate: true });
          } else {
            trigger.hide('keyboard');
          }
        }
        // A `false` final focus leaves focus alone. A function is left to `resolveFinalFocus`,
        // as calling it here too would report the close origin twice.
        const value = finalFocus();
        if (value !== false && typeof value !== 'function') {
          menuTrigger().focus?.('keyboard');
        }
        return;
      }

      // Only handle arrow close keys for top-level menus (no parent submenu)
      // Submenus are handled by menu-item-state via NgpSubmenuTrigger
      if (parentMenu()) {
        return;
      }

      const placement = overlay.finalPlacement();
      if (!placement) {
        return;
      }

      const isRtl = (directionality?.value ?? 'ltr') === 'rtl';

      // Determine which arrow key should close based on placement
      // Note: Only Left/Right arrows close menus (for side-placed menus).
      // Up/Down arrows are reserved for roving focus navigation within the menu.
      let shouldClose = false;

      if (placement.startsWith('right')) {
        // Right-placed menu: Left Arrow closes (or Right Arrow in RTL)
        shouldClose = event.key === (isRtl ? 'ArrowRight' : 'ArrowLeft');
      } else if (placement.startsWith('left')) {
        // Left-placed menu: Right Arrow closes (or Left Arrow in RTL)
        shouldClose = event.key === (isRtl ? 'ArrowLeft' : 'ArrowRight');
      }

      if (shouldClose) {
        event.preventDefault();
        event.stopPropagation();
        menuTrigger()?.hide('keyboard');
      }
    }

    function closeAllMenus(origin: FocusOrigin, options?: { immediate?: boolean }): void {
      if (!isOpenControlled()) {
        menuTrigger().hide(origin);
        parentMenu()?.closeAllMenus(origin);
        return;
      }

      // A bound root decides for the chain: its overlay closes the nested menus once the close
      // commits, so a close the binding declines leaves them open.
      const parent = parentMenu();

      if (parent) {
        parent.closeAllMenus(origin, options);
      } else if (!overlay.isClosing()) {
        overlay.hide({ origin, immediate: options?.immediate });
      }
    }

    function isOpenControlled(): boolean {
      const parent = parentMenu();
      return parent ? parent.isOpenControlled() : (menuTrigger()?.isOpenControlled?.() ?? false);
    }

    // On an opted-in Escape, the trigger takes focus unless the function returns `false`.
    function resolveFinalFocus(
      value: (origin: FocusOrigin) => HTMLElement | boolean | null,
      origin: FocusOrigin,
    ): HTMLElement | boolean | null {
      const result = value(origin);
      if (escapeClosesThisMenu && result !== false) {
        menuTrigger().focus?.(origin);
      }
      escapeClosesThisMenu = false;
      return result;
    }

    function escapesSubmenuOnly(): boolean {
      return parentMenu()?.escapesSubmenuOnly() ?? escapeClosesOnlySubmenu();
    }

    return {
      closeAllMenus,
      closeSubmenus,
      element,
      isOpenControlled,
      escapesSubmenuOnly,
      ...transit,
    } satisfies NgpMenuState;
  },
);
