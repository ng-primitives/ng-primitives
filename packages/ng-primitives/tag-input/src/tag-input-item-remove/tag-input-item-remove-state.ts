import { computed, Signal } from '@angular/core';
import { ngpInteractions } from 'ng-primitives/interactions';
import { injectElementRef } from 'ng-primitives/internal';
import { attrBinding, createPrimitive, dataBinding, listener } from 'ng-primitives/state';
import { injectTagInputItemState } from '../tag-input-item/tag-input-item-state';
import { injectTagInputState } from '../tag-input/tag-input-state';

/**
 * Public state surface for the TagInputItemRemove primitive.
 */
export interface NgpTagInputItemRemoveState {}

/**
 * Inputs for configuring the TagInputItemRemove primitive.
 */
export interface NgpTagInputItemRemoveProps {
  /**
   * Builds the accessible name of the button from its tag.
   */
  readonly label: Signal<(tag: string) => string>;
}

export const [
  NgpTagInputItemRemoveStateToken,
  ngpTagInputItemRemove,
  injectTagInputItemRemoveState,
  provideTagInputItemRemoveState,
] = createPrimitive(
  'NgpTagInputItemRemove',
  ({ label }: NgpTagInputItemRemoveProps): NgpTagInputItemRemoveState => {
    const element = injectElementRef<HTMLButtonElement>();
    const tagInput = injectTagInputState();
    const item = injectTagInputItemState();

    const disabled = computed(() => tagInput().disabled() || tagInput().readonly());

    attrBinding(element, 'type', 'button');
    // the tag is the tab stop, and Delete or Backspace on it does what the button does
    attrBinding(element, 'tabindex', '-1');
    attrBinding(element, 'disabled', () => (disabled() ? '' : null));
    dataBinding(element, 'data-disabled', disabled);

    // A name written or bound on the button is the consumer's and is left alone. Unlike a toggle
    // with a text label, the button's own content does not count: "×" is content and not a name.
    // It is decided at each write, once a bound name has rendered: the name is the primitive's
    // own while it is the one it wrote last. The first time that is the generated name, which
    // the server writes as well.
    let written: string | undefined;

    attrBinding(element, 'aria-label', () => {
      const button = element.nativeElement;
      const generated = label()(item().value());
      const current = button.getAttribute('aria-label');

      written ??= generated;

      if (button.hasAttribute('aria-labelledby') || (current !== null && current !== written)) {
        return current;
      }

      return (written = generated);
    });

    ngpInteractions({ hover: true, press: true, disabled });

    // keeps focus where it is, so a removal by mouse does not take it out of the field
    listener(element, 'mousedown', event => event.preventDefault());

    listener(element, 'click', event => {
      // the tag would take the click as a press on itself and become the active tag
      event.stopPropagation();

      if (!disabled()) {
        item().remove();
      }
    });

    return {} satisfies NgpTagInputItemRemoveState;
  },
);
