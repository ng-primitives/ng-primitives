import { signal, Signal } from '@angular/core';
import { injectElementRef } from 'ng-primitives/internal';
import { createPrimitive, dataBinding } from 'ng-primitives/state';
import { setupPaginationControl } from '../pagination/pagination-control';
import { injectPaginationState } from '../pagination/pagination-state';

export interface NgpPaginationPreviousState {
  /**
   * Whether the button is disabled, accounting for the parent pagination state.
   */
  readonly disabled: Signal<boolean>;
  /**
   * Go to the previous page.
   */
  goToPreviousPage(): void;
}

export interface NgpPaginationPreviousProps {
  /**
   * Whether the button is disabled.
   */
  readonly disabled?: Signal<boolean>;
}

export const [
  NgpPaginationPreviousStateToken,
  ngpPaginationPrevious,
  injectPaginationPreviousState,
  providePaginationPreviousState,
] = createPrimitive(
  'NgpPaginationPrevious',
  ({ disabled: _disabled = signal<boolean>(false) }: NgpPaginationPreviousProps) => {
    const elementRef = injectElementRef();
    const paginationState = injectPaginationState();

    const { disabled, goToPage: goToPreviousPage } = setupPaginationControl({
      disabled: _disabled,
      atBound: () => paginationState().firstPage(),
      goToPage: () => paginationState().goToPage(paginationState().page() - 1),
    });

    dataBinding(elementRef, 'data-first-page', () => (paginationState().firstPage() ? '' : null));

    return {
      disabled,
      goToPreviousPage,
    } satisfies NgpPaginationPreviousState;
  },
);
