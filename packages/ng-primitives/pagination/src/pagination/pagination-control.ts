import { computed, Signal } from '@angular/core';
import { ngpButton } from 'ng-primitives/button';
import { injectElementRef } from 'ng-primitives/internal';
import { attrBinding, listener } from 'ng-primitives/state';
import { injectPaginationState } from './pagination-state';

interface PaginationControlOptions {
  /** The control's own disabled input. */
  readonly disabled: Signal<boolean>;
  /** Whether the control has no page to go to, such as the next button on the last page. */
  readonly atBound?: () => boolean;
  /** Go to the page the control stands for. */
  readonly goToPage: () => void;
}

interface PaginationControl {
  /** Whether the control is disabled by its own input, the pagination or its page bound. */
  readonly disabled: Signal<boolean>;
  /** Go to the page the control stands for, unless the control is disabled. */
  readonly goToPage: () => void;
}

/**
 * Set up what every pagination button shares: the button behaviour, the disabled state and
 * activation by click, Enter and Space. Call it inside the part's `createPrimitive` factory.
 */
export function setupPaginationControl({
  disabled: ownDisabled,
  atBound = () => false,
  goToPage: goToPageUnguarded,
}: PaginationControlOptions): PaginationControl {
  const elementRef = injectElementRef();
  const paginationState = injectPaginationState();

  const disabled = computed(() => ownDisabled() || paginationState().disabled() || atBound());

  // A button that becomes disabled under focus, as next does on reaching the last page, would
  // otherwise drop the focus to the body. Soft-disabled, it keeps the focus and the pagination
  // ignores its presses; a consumer's own `(click)` on it still runs. `tabindex="-1"` keeps a
  // disabled button out of the Tab order, as in Angular Material's paginator.
  ngpButton({ disabled: computed(() => (disabled() ? 'soft' : false)) });

  attrBinding(elementRef, 'tabindex', () => (disabled() ? -1 : 0));

  // A soft-disabled button no longer blocks a form submit, so a pagination button never submits.
  const isButton = elementRef.nativeElement.tagName.toLowerCase() === 'button';
  attrBinding(elementRef, 'type', isButton ? 'button' : null);

  listener(elementRef, 'click', goToPage);
  listener(elementRef, 'keydown', handleKeydown);

  function goToPage(): void {
    if (disabled()) {
      return;
    }

    goToPageUnguarded();
  }

  function handleKeydown(event: KeyboardEvent): void {
    if (event.repeat || (event.key !== 'Enter' && event.key !== ' ')) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    goToPage();
  }

  return { disabled, goToPage };
}
