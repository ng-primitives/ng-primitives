import { Signal, signal } from '@angular/core';
import { injectElementRef } from 'ng-primitives/internal';
import { createPrimitive, dataBinding } from 'ng-primitives/state';
import { setupPaginationControl } from '../pagination/pagination-control';
import { injectPaginationState } from '../pagination/pagination-state';

export interface NgpPaginationNextState {
  /** Whether the button is disabled, accounting for the parent pagination state. */
  readonly disabled: Signal<boolean>;
  /** Go to the next page. */
  goToNextPage(): void;
}

export interface NgpPaginationNextProps {
  /** Whether the button is disabled */
  readonly disabled?: Signal<boolean>;
}

export const [
  NgpPaginationNextStateToken,
  ngpPaginationNext,
  injectPaginationNextState,
  providePaginationNextState,
] = createPrimitive(
  'NgpPaginationNext',
  ({ disabled: _disabled = signal<boolean>(false) }: NgpPaginationNextProps) => {
    const elementRef = injectElementRef();
    const paginationState = injectPaginationState();

    const { disabled, goToPage: goToNextPage } = setupPaginationControl({
      disabled: _disabled,
      atBound: () => paginationState().lastPage(),
      goToPage: () => paginationState().goToPage(paginationState().page() + 1),
    });

    dataBinding(elementRef, 'data-last-page', () => (paginationState().lastPage() ? '' : null));

    return {
      disabled,
      goToNextPage,
    } satisfies NgpPaginationNextState;
  },
);
