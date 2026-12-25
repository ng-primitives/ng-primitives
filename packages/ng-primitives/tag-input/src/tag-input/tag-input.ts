import { BooleanInput } from '@angular/cdk/coercion';
import { booleanAttribute, computed, Directive, input, output, Signal } from '@angular/core';
import { SetterOptions } from 'ng-primitives/state';
import { ngpTagInput, provideTagInputState } from './tag-input-state';

/**
 * Apply the `ngpTagInput` directive to an element that contains the list of tags and the field
 * new tags are typed into.
 */
@Directive({
  selector: '[ngpTagInput]',
  exportAs: 'ngpTagInput',
  providers: [provideTagInputState({ inherit: false })],
})
export class NgpTagInput {
  /**
   * The tags. When defined the tag input is controlled.
   */
  readonly value = input<string[] | undefined>(undefined, { alias: 'ngpTagInputValue' });

  /**
   * The default tags for uncontrolled usage.
   * @default []
   */
  readonly defaultValue = input<string[]>([], { alias: 'ngpTagInputDefaultValue' });

  /**
   * Emits when the tags change.
   */
  readonly valueChange = output<string[]>({ alias: 'ngpTagInputValueChange' });

  /**
   * Whether the tag input is disabled.
   */
  readonly disabled = input<boolean, BooleanInput>(false, {
    alias: 'ngpTagInputDisabled',
    transform: booleanAttribute,
  });

  /**
   * Whether the tag input is read-only. The tags stay focusable, and none can be added or removed.
   */
  readonly readonly = input<boolean, BooleanInput>(false, {
    alias: 'ngpTagInputReadonly',
    transform: booleanAttribute,
  });

  /**
   * The characters that turn the typed text into a tag, and that split a pasted text. Each must be
   * a single character. Enter always adds the typed text.
   * @default [',']
   */
  readonly delimiters = input<readonly string[]>([','], { alias: 'ngpTagInputDelimiters' });

  /**
   * Changes a text before it is validated and added, for example to lower-case it. It receives
   * the trimmed text and the tags it would be added to. A text the function empties is skipped
   * without being rejected. It must be pure: a call to `add()` or `setValue()`, or a change to
   * the bound value, made from inside it is overwritten when the text becomes a tag.
   * @default text => text
   */
  readonly transform = input<(text: string, tags: readonly string[]) => string>(text => text, {
    alias: 'ngpTagInputTransform',
  });

  /**
   * Decides whether a tag may be added. It receives the tag and the tags it would be added to. A
   * refused tag stays in the field and is emitted through `ngpTagInputRejected`. It must be pure:
   * a call to `add()` or `setValue()`, or a change to the bound value, made from inside it is
   * overwritten when the tag is added.
   * @default () => true
   */
  readonly validate = input<(tag: string, tags: readonly string[]) => boolean>(() => true, {
    alias: 'ngpTagInputValidate',
  });

  /**
   * Emits a tag that `ngpTagInputValidate` refused.
   */
  readonly rejected = output<string>({ alias: 'ngpTagInputRejected' });

  protected readonly state = ngpTagInput({
    value: this.value,
    defaultValue: this.defaultValue,
    disabled: this.disabled,
    readonly: this.readonly,
    delimiters: this.delimiters,
    transform: this.transform,
    validate: this.validate,
    onValueChange: value => this.valueChange.emit(value),
    onRejected: tag => this.rejected.emit(tag),
  });

  /**
   * The current tags, whether the value is bound or not. With a bound value it is that value,
   * so it follows a change once the host has written it back.
   */
  readonly tags: Signal<string[]> = computed(() => this.state.value());

  /**
   * Add a text as one tag: trimmed, transformed and validated as a typed text is, but not split
   * on the delimiters. The field is left as it is.
   * @returns Whether the text became a tag. It is false, with no event, for an empty text, a
   * text the transform empties, and a disabled or read-only tag input.
   */
  add(text: string): boolean {
    return this.state.add(text);
  }

  /**
   * Move focus to the field.
   */
  focus(): void {
    this.state.focus();
  }

  /**
   * Set the tags.
   */
  setValue(value: string[], options?: SetterOptions): void {
    this.state.setValue(value, options);
  }

  /**
   * Set the default tags.
   */
  setDefaultValue(value: string[]): void {
    this.state.setDefaultValue(value);
  }

  /**
   * Set the disabled state.
   */
  setDisabled(disabled: boolean): void {
    this.state.setDisabled(disabled);
  }

  /**
   * Set the read-only state.
   */
  setReadonly(readonly: boolean): void {
    this.state.setReadonly(readonly);
  }
}
