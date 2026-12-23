import { FocusOrigin } from '@angular/cdk/a11y';
import { Directionality } from '@angular/cdk/bidi';
import { ElementRef, inject, Signal, signal } from '@angular/core';
import { ngpInteractions } from 'ng-primitives/interactions';
import { injectElementRef } from 'ng-primitives/internal';
import { injectRovingFocusGroupState, ngpRovingFocusItem } from 'ng-primitives/roving-focus';
import {
  attrBinding,
  createPrimitive,
  dataBinding,
  listener,
  onDestroy,
} from 'ng-primitives/state';
import { injectTagInputState } from '../tag-input/tag-input-state';

/**
 * Public state surface for the TagInputItem primitive.
 */
export interface NgpTagInputItemState {
  /**
   * The tag the item shows.
   */
  readonly value: Signal<string>;
  /**
   * Remove the tag.
   */
  remove(origin?: FocusOrigin): void;
  /** @internal */
  readonly element: ElementRef<HTMLElement>;
  /** @internal */
  focus(origin: FocusOrigin): void;
  /**
   * Whether the item is the tab stop of the list.
   * @internal
   */
  isTabStop(): boolean;
  /**
   * Make the item the tab stop of the list without moving focus.
   * @internal
   */
  setTabStop(): void;
}

/**
 * Inputs for configuring the TagInputItem primitive.
 */
export interface NgpTagInputItemProps {
  /**
   * The tag the item shows.
   */
  readonly value: Signal<string>;
}

export const [
  NgpTagInputItemStateToken,
  ngpTagInputItem,
  injectTagInputItemState,
  provideTagInputItemState,
] = createPrimitive('NgpTagInputItem', ({ value }: NgpTagInputItemProps): NgpTagInputItemState => {
  const element = injectElementRef();
  const tagInput = injectTagInputState();
  const group = injectRovingFocusGroupState();
  const directionality = inject(Directionality);
  const disabled = tagInput().disabled;

  // The group is disabled with the tag input, and the item is not disabled on its own: the
  // group gives no tab stop to an item that is disabled when it registers.
  const rovingItem = ngpRovingFocusItem({ disabled: signal(false) });
  ngpInteractions({ hover: true, focusVisible: true, disabled });

  attrBinding(element, 'role', 'listitem');
  attrBinding(element, 'aria-disabled', () => (disabled() ? 'true' : null));
  dataBinding(element, 'data-disabled', disabled);

  // A press would focus a disabled tag: the roving tabindex keeps it out of the Tab order
  // only.
  listener(element, 'mousedown', event => {
    if (disabled()) {
      event.preventDefault();
    }
  });

  listener(element, 'keydown', (event: KeyboardEvent) => {
    // a key pressed in a control inside the tag belongs to that control
    if (disabled() || event.isComposing || event.target !== element.nativeElement) {
      return;
    }

    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      // focus moves to a neighbour, which a held key would remove as well
      if (!event.repeat) {
        remove('keyboard');
      }
      return;
    }

    const towardsField = directionality.value === 'rtl' ? 'ArrowLeft' : 'ArrowRight';

    if (event.key === towardsField && tagInput().lastItem() === state) {
      tagInput().focus();
    }
  });

  function remove(origin?: FocusOrigin): void {
    tagInput().removeItem(state, origin);
  }

  const state: NgpTagInputItemState = {
    value,
    remove,
    element,
    focus: rovingItem.focus,
    isTabStop: () => rovingItem.tabindex() === 0,
    setTabStop: () => group()?.setTabStop(rovingItem.id()),
  };

  tagInput().registerItem(state);
  onDestroy(() => tagInput().unregisterItem(state));

  return state satisfies NgpTagInputItemState;
});
