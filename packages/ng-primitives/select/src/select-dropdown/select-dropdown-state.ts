import { ElementRef, Signal, signal } from '@angular/core';
import { injectElementRef, observeResize, preventFocusLossOnPress } from 'ng-primitives/internal';
import {
  attrBinding,
  createPrimitive,
  dataBinding,
  listener,
  StateInjectionOptions,
  styleBinding,
} from 'ng-primitives/state';
import { uniqueId } from 'ng-primitives/utils';
import { injectSelectState } from '../select/select-state';

export interface NgpSelectDropdownState {
  /**
   * @internal Access the element reference.
   */
  readonly elementRef: ElementRef<HTMLElement>;

  /** The id of the dropdown. */
  readonly id: Signal<string>;
}

export interface NgpSelectDropdownProps {
  /** The id of the dropdown. */
  readonly id?: Signal<string>;
}

export const [
  NgpSelectDropdownStateToken,
  ngpSelectDropdown,
  _injectSelectDropdownState,
  provideSelectDropdownState,
] = createPrimitive(
  'NgpSelectDropdown',
  ({ id: _id = signal(uniqueId('ngp-select-dropdown')) }: NgpSelectDropdownProps) => {
    const elementRef = injectElementRef<HTMLElement>();
    const selectState = injectSelectState();

    const selectDimensions = observeResize(() => selectState().elementRef.nativeElement);
    // The select's own overlay, not one injected: a dropdown rendered in place would find an
    // enclosing overlay and replace that overlay's properties.
    selectState().overlay()?.registerAvailableSizePrefix('--ngp-select');
    // Host bindings
    // When a dedicated ngpSelectList owns the options, the dropdown becomes a dialog
    // wrapping the input + listbox; otherwise the dropdown is itself the listbox.
    attrBinding(elementRef, 'role', () => {
      if (!selectState().list()) {
        return 'listbox';
      }

      return selectState().input() ? 'dialog' : null;
    });
    attrBinding(elementRef, 'id', _id);
    // aria-multiselectable is not allowed on a dialog, so ngpSelectList carries it instead
    attrBinding(elementRef, 'aria-multiselectable', () =>
      selectState().list() ? null : selectState().multiple(),
    );
    dataBinding(
      elementRef,
      'data-reference-hidden',
      () => selectState().overlay()?.referenceHidden() ?? false,
    );
    styleBinding(elementRef, 'left.px', () => selectState().overlay()?.position()?.x ?? null);
    styleBinding(elementRef, 'top.px', () => selectState().overlay()?.position()?.y ?? null);
    styleBinding(
      elementRef,
      '--ngp-select-transform-origin',
      () => selectState().overlay()?.transformOrigin() ?? null,
    );
    styleBinding(
      elementRef,
      '--ngp-select-available-width.px',
      () => selectState().overlay()?.availableWidth() ?? null,
    );
    styleBinding(
      elementRef,
      '--ngp-select-available-height.px',
      () => selectState().overlay()?.availableHeight() ?? null,
    );
    styleBinding(elementRef, '--ngp-select-width.px', () => selectDimensions().width ?? null);

    // Event listeners
    // the trigger or search input closes the dropdown when it loses focus
    listener(elementRef, 'mousedown', preventFocusLossOnPress);

    const state = {
      elementRef,
      id: _id,
    } satisfies NgpSelectDropdownState;

    selectState().registerDropdown(state);

    return state;
  },
);

export function injectSelectDropdownState(
  options?: StateInjectionOptions,
): Signal<NgpSelectDropdownState> {
  return _injectSelectDropdownState(options) as Signal<NgpSelectDropdownState>;
}
