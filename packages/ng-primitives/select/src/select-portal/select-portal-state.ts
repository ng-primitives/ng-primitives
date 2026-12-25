import { inject, Injector, Signal, signal, TemplateRef, ViewContainerRef } from '@angular/core';
import { createOverlay, NgpOverlay, NgpOverlayConfig } from 'ng-primitives/portal';
import { createPrimitive, StateInjectionOptions } from 'ng-primitives/state';
import { injectSelectState } from '../select/select-state';

export interface NgpSelectPortalState {
  /**
   * The overlay that manages the dropdown.
   * @internal
   */
  readonly overlay: Signal<NgpOverlay<void> | null>;

  /**
   * Whether `show()` would be accepted now, e.g. not from a popover that is closing.
   * @internal
   */
  canShow(): boolean;

  /**
   * Show the portal.
   * @internal
   */
  show(): Promise<void>;

  /**
   * Hide the portal.
   * @param options.immediate - Skip the hide delay, so the dropdown leaves the page (and a modal
   * one lifts `inert`) right away. The exit animation still runs.
   * @internal
   */
  hide(options?: { immediate?: boolean }): void;

  /**
   * Destroy the overlay. The directive class calls this from ngOnDestroy so
   * the overlay's onClose callback fires while the parent NgpSelect's output
   * bindings are still attached — destroyRef.onDestroy callbacks fire after
   * Angular has already torn those bindings down, which would prevent
   * openChange(false) from reaching the consumer on fixture.destroy().
   * @internal
   */
  destroy(): void;
}

export interface NgpSelectPortalProps {
  // No props needed, injected from context
}

export const [
  NgpSelectPortalStateToken,
  ngpSelectPortal,
  _injectSelectPortalState,
  provideSelectPortalState,
] = createPrimitive('NgpSelectPortal', ({}: NgpSelectPortalProps): NgpSelectPortalState => {
  // the portal renders its own template, which never changes
  const templateRef = signal(inject(TemplateRef));
  const viewContainerRef = inject(ViewContainerRef);
  const injector = inject(Injector);
  const selectState = injectSelectState();
  const overlay = signal<NgpOverlay<void> | null>(null);

  // Methods
  function canShow(): boolean {
    return getOverlay().canShow();
  }

  async function show(): Promise<void> {
    return getOverlay().show();
  }

  function hide(options?: { immediate?: boolean }): void {
    overlay()?.hide(options);
  }

  function destroy(): void {
    overlay()?.destroy();
  }

  function getOverlay(): NgpOverlay<void> {
    return overlay() ?? createOverlayInstance();
  }

  function createOverlayInstance(): NgpOverlay<void> {
    const overlayConfig: NgpOverlayConfig<void> = {
      content: templateRef,
      viewContainerRef,
      triggerElement: selectState().elementRef.nativeElement,
      injector,
      placement: selectState().placement,
      offset: selectState().offset(),
      flip: selectState().flip(),
      container: selectState().container,
      closeOnOutsideClick: true,
      closeOnEscape: true,
      restoreFocus: true,
      scrollBehaviour: 'reposition',
      modal: selectState().modal,
      onClose: () => selectState().onOverlayClose(),
    };

    const instance = createOverlay(overlayConfig);
    overlay.set(instance);
    return instance;
  }

  const state = {
    overlay,
    canShow,
    show,
    hide,
    destroy,
  } satisfies NgpSelectPortalState;

  selectState().registerPortal(state);

  return state;
});

export function injectSelectPortalState(
  options?: StateInjectionOptions,
): Signal<NgpSelectPortalState> {
  return _injectSelectPortalState(options) as Signal<NgpSelectPortalState>;
}
