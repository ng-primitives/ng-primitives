import { computed, signal, Signal } from '@angular/core';
import { injectElementRef } from 'ng-primitives/internal';
import { attrBinding, createPrimitive, dataBinding } from 'ng-primitives/state';
import { setupPaginationControl } from '../pagination/pagination-control';
import { injectPaginationState } from '../pagination/pagination-state';

export interface NgpPaginationButtonState {
  /**
   * Define the page this button represents.
   */
  readonly page: Signal<number>;
  /**
   * Whether the button is disabled, accounting for the parent pagination state.
   */
  readonly disabled: Signal<boolean>;
  /**
   * Go to the page this button represents.
   */
  goToPage(): void;
}

export interface NgpPaginationButtonProps {
  /**
   * Define the page this button represents.
   */
  readonly page?: Signal<number>;
  /**
   * Whether the button is disabled.
   */
  readonly disabled?: Signal<boolean>;
}

export const [
  NgpPaginationButtonStateToken,
  ngpPaginationButton,
  injectPaginationButtonState,
  providePaginationButtonState,
] = createPrimitive(
  'NgpPaginationButton',
  ({
    page = signal<number>(-1),
    disabled: _disabled = signal<boolean>(false),
  }: NgpPaginationButtonProps) => {
    const elementRef = injectElementRef();
    const paginationState = injectPaginationState();

    const selected = computed(() => page() === paginationState().page());
    const { disabled, goToPage } = setupPaginationControl({
      disabled: _disabled,
      goToPage: () => paginationState().goToPage(page()),
    });

    attrBinding(elementRef, 'aria-current', () => (selected() ? 'page' : null));
    dataBinding(elementRef, 'data-page', () => page().toString());
    dataBinding(elementRef, 'data-selected', () => (selected() ? '' : null));

    return {
      page,
      disabled,
      goToPage,
    } satisfies NgpPaginationButtonState;
  },
);
