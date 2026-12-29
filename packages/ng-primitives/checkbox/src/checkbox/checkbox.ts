import { BooleanInput } from '@angular/cdk/coercion';
import { Directive, booleanAttribute, input, output } from '@angular/core';
import { SetterOptions } from 'ng-primitives/state';
import { coerceBooleanOrUndefined, uniqueId } from 'ng-primitives/utils';
import { ngpCheckbox, provideCheckboxState } from './checkbox-state';

/**
 * Apply the `ngpCheckbox` directive to an element to that represents the checkbox, such as a `button`.
 */
@Directive({
  selector: '[ngpCheckbox]',
  providers: [provideCheckboxState({ inherit: false })],
})
export class NgpCheckbox {
  /**
   * The id of the checkbox.
   * @internal
   */
  readonly id = input(uniqueId('ngp-checkbox'));

  /**
   * Defines whether the checkbox is checked.
   */
  readonly checked = input<boolean | undefined, BooleanInput>(undefined, {
    alias: 'ngpCheckboxChecked',
    transform: coerceBooleanOrUndefined,
  });

  /**
   * The default checked state for uncontrolled usage.
   * @default false
   */
  readonly defaultChecked = input<boolean, BooleanInput>(false, {
    alias: 'ngpCheckboxDefaultChecked',
    transform: booleanAttribute,
  });

  /**
   * The event that is emitted when the checkbox value changes.
   */
  readonly checkedChange = output<boolean>({
    alias: 'ngpCheckboxCheckedChange',
  });

  /**
   * Defines whether the checkbox is indeterminate.
   */
  readonly indeterminate = input<boolean, BooleanInput>(false, {
    alias: 'ngpCheckboxIndeterminate',
    transform: booleanAttribute,
  });

  /**
   * The event that is emitted when the indeterminate value changes.
   */
  readonly indeterminateChange = output<boolean>({
    alias: 'ngpCheckboxIndeterminateChange',
  });

  /**
   * Whether the checkbox is required.
   */
  readonly required = input<boolean, BooleanInput>(false, {
    alias: 'ngpCheckboxRequired',
    transform: booleanAttribute,
  });

  /**
   * Defines whether the checkbox is disabled.
   */
  readonly disabled = input<boolean, BooleanInput>(false, {
    alias: 'ngpCheckboxDisabled',
    transform: booleanAttribute,
  });

  /**
   * Whether the checkbox is read-only. A read-only checkbox keeps its value and stays focusable,
   * but cannot be changed by the user.
   */
  readonly readonly = input<boolean, BooleanInput>(false, {
    alias: 'ngpCheckboxReadonly',
    transform: booleanAttribute,
  });

  /**
   * The state of the checkbox.
   */
  protected readonly state = ngpCheckbox({
    id: this.id,
    checked: this.checked,
    defaultChecked: this.defaultChecked,
    indeterminate: this.indeterminate,
    disabled: this.disabled,
    readonly: this.readonly,
    required: this.required,
    onCheckedChange: value => this.checkedChange.emit(value),
    onIndeterminateChange: value => this.indeterminateChange.emit(value),
  });

  toggle(event?: Event): void {
    this.state.toggle(event);
  }

  /**
   * Update the checked value.
   */
  setChecked(value: boolean, options?: SetterOptions): void {
    this.state.setChecked(value, options);
  }

  /**
   * Set the default checked state.
   */
  setDefaultChecked(value: boolean): void {
    this.state.setDefaultChecked(value);
  }

  /**
   * Update the indeterminate value.
   */
  setIndeterminate(value: boolean): void {
    this.state.setIndeterminate(value);
  }

  /**
   * Set the disabled value.
   */
  setDisabled(value: boolean): void {
    this.state.setDisabled(value);
  }

  /**
   * Set the read-only state.
   */
  setReadonly(value: boolean): void {
    this.state.setReadonly(value);
  }
}
