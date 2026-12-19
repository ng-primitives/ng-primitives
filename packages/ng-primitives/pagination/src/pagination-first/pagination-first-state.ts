import { signal, Signal } from '@angular/core';
import { injectElementRef } from 'ng-primitives/internal';
import { createPrimitive, dataBinding } from 'ng-primitives/state';
import { setupPaginationControl } from '../pagination/pagination-control';
import { injectPaginationState } from '../pagination/pagination-state';

export interface NgpPaginationFirstState {
  /**
   * Whether the button is disabled, accounting for the parent pagination state.
   */
  readonly disabled: Signal<boolean>;
  /**
   * Go to the first page.
   */
  goToFirstPage(): void;
}

export interface NgpPaginationFirstProps {
  /**
   * Whether the button is disabled.
   */
  readonly disabled?: Signal<boolean>;
}

export const [
  NgpPaginationFirstStateToken,
  ngpPaginationFirst,
  injectPaginationFirstState,
  providePaginationFirstState,
] = createPrimitive(
  'NgpPaginationFirst',
  ({ disabled: _disabled = signal<boolean>(false) }: NgpPaginationFirstProps) => {
    const elementRef = injectElementRef();
    const paginationState = injectPaginationState();

    const { disabled, goToPage: goToFirstPage } = setupPaginationControl({
      disabled: _disabled,
      atBound: () => paginationState().firstPage(),
      goToPage: () => paginationState().goToPage(1),
    });

    dataBinding(elementRef, 'data-first-page', () => (paginationState().firstPage() ? '' : null));

    return {
      disabled,
      goToFirstPage,
    } satisfies NgpPaginationFirstState;
  },
);
