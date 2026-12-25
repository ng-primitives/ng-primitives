import { Directionality } from '@angular/cdk/bidi';
import { inject, Signal } from '@angular/core';
import { ngpInput, NgpInputState } from 'ng-primitives/input';
import { injectElementRef } from 'ng-primitives/internal';
import {
  attrBinding,
  createPrimitive,
  dataBinding,
  listener,
  onDestroy,
} from 'ng-primitives/state';
import { injectTagInputState } from '../tag-input/tag-input-state';

/**
 * The state for the TagInputField primitive, extending the Input state.
 */
export type NgpTagInputFieldState = NgpInputState;

/**
 * Inputs for configuring the TagInputField primitive.
 */
export interface NgpTagInputFieldProps {
  /**
   * The id of the field.
   */
  readonly id?: Signal<string>;
}

export const [
  NgpTagInputFieldStateToken,
  ngpTagInputField,
  injectTagInputFieldState,
  provideTagInputFieldState,
] = createPrimitive('NgpTagInputField', ({ id }: NgpTagInputFieldProps): NgpTagInputFieldState => {
  const element = injectElementRef<HTMLInputElement>();
  const field = element.nativeElement;
  const tagInput = injectTagInputState();
  const directionality = inject(Directionality);

  // Compose ngpInput for form control, interactions, autofill and the id.
  const input = ngpInput({ id, disabled: tagInput().disabled });

  attrBinding(element, 'readonly', () => (tagInput().readonly() ? '' : null));
  dataBinding(element, 'data-readonly', tagInput().readonly);
  // the browser would offer earlier entries over the field
  attrBinding(element, 'autocomplete', 'off');

  tagInput().registerField(field);
  onDestroy(() => tagInput().unregisterField(field));

  // Set by an Enter the field took, so that the repeats of a held key are kept from the form
  // too: the first press empties the field, and Enter on an empty field submits.
  let tookEnter = false;

  function canEdit(): boolean {
    return !tagInput().disabled() && !tagInput().readonly();
  }

  function split(text: string): string[] {
    return tagInput()
      .delimiters()
      .reduce(
        (pieces, delimiter) => pieces.flatMap(piece => piece.split(delimiter)),
        text.split(/\r\n|[\r\n]/),
      );
  }

  /** Turn a text into tags, and leave the refused pieces in the field to be corrected. */
  function commit(text: string): void {
    // an input drops a line break from its value, so one cannot keep the pieces apart
    const delimiter = tagInput()
      .delimiters()
      .find(candidate => candidate !== '\n' && candidate !== '\r');
    // a delimiter that is white space is kept as it is, so the pieces split there again
    const separator = delimiter?.trim() ? `${delimiter} ` : delimiter || ' ';

    tagInput().addTags(split(text), refused => {
      const left = refused.join(separator);

      if (left === field.value) {
        return;
      }

      field.value = left;
      // a value set from code fires no event, and a listener on the field would keep the old text
      field.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }

  function onEnter(event: KeyboardEvent): void {
    // Safari ends a composition before the Enter that confirms it, so that Enter is not
    // composing and only its key code tells. Other keys are not checked: an Android keyboard
    // reports 229 for every key.
    if (event.keyCode === 229) {
      return;
    }

    if (event.repeat) {
      if (tookEnter) {
        event.preventDefault();
      }
      return;
    }

    // an empty field leaves Enter to the form
    tookEnter = canEdit() && field.value !== '';

    if (tookEnter) {
      event.preventDefault();
      commit(field.value);
    }
  }

  function onLeaveTowardsTags(event: KeyboardEvent): void {
    // A held Backspace that has emptied the field stops there. With a modifier the key is the
    // browser's: Alt+ArrowLeft goes back a page.
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || field.value !== '') {
      return;
    }

    const last = tagInput().lastItem();

    if (last) {
      event.preventDefault();
      last.focus('keyboard');
    }
  }

  listener(element, 'keydown', (event: KeyboardEvent) => {
    if (event.isComposing) {
      return;
    }

    const towardsTags = directionality.value === 'rtl' ? 'ArrowRight' : 'ArrowLeft';

    if (event.key === 'Enter') {
      onEnter(event);
    } else if (event.key === 'Backspace' || event.key === towardsTags) {
      onLeaveTowardsTags(event);
    }
  });

  // A delimiter is taken from the text about to be inserted and not from a key: an Android
  // keyboard does not report which key was pressed.
  listener(element, 'beforeinput', (event: InputEvent) => {
    const typed = event.inputType === 'insertText' ? event.data : null;

    if (typed && canEdit() && tagInput().delimiters().includes(typed)) {
      event.preventDefault();
      commit(field.value);
    }
  });

  listener(element, 'paste', (event: ClipboardEvent) => {
    const text = event.clipboardData?.getData('text/plain') ?? '';

    // a text without a separator is pasted by the browser as usual
    if (!canEdit() || split(text).length < 2) {
      return;
    }

    event.preventDefault();

    const start = field.selectionStart ?? field.value.length;
    const end = field.selectionEnd ?? field.value.length;

    commit(field.value.slice(0, start) + text + field.value.slice(end));
  });

  return input;
});
