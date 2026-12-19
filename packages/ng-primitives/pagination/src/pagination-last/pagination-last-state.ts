import { signal, Signal } from '@angular/core';
import { injectElementRef } from 'ng-primitives/internal';
import { createPrimitive, dataBinding } from 'ng-primitives/state';
import { setupPaginationControl } from '../pagination/pagination-control';
import { injectPaginationState } from '../pagination/pagination-state';

export interface NgpPaginationLastState {
  /** Whether the button is disabled, accounting for the parent pagination state. */
  readonly disabled: Signal<boolean>;
  /** Go to the last page. */
  goToLastPage(): void;
}

export interface NgpPaginationLastProps {
  /** Whether the button is disabled. */
  readonly disabled?: Signal<boolean>;
}

export const [
  NgpPaginationLastStateToken,
  ngpPaginationLast,
  injectPaginationLastState,
  providePaginationLastState,
] = createPrimitive(
  'NgpPaginationLast',
  ({ disabled: _disabled = signal<boolean>(false) }: NgpPaginationLastProps) => {
    const elementRef = injectElementRef();
    const paginationState = injectPaginationState();

    const { disabled, goToPage: goToLastPage } = setupPaginationControl({
      disabled: _disabled,
      atBound: () => paginationState().lastPage(),
      goToPage: () => paginationState().goToPage(paginationState().pageCount()),
    });

    dataBinding(elementRef, 'data-last-page', () => (paginationState().lastPage() ? '' : null));

    return {
      disabled,
      goToLastPage,
    } satisfies NgpPaginationLastState;
  },
);
