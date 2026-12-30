import { BooleanInput } from '@angular/cdk/coercion';
import { booleanAttribute, Directive, input, output } from '@angular/core';
import { provideButtonState } from 'ng-primitives/button';
import { ngpRovingFocusItem, provideRovingFocusItemState } from 'ng-primitives/roving-focus';
import { coerceBooleanOrUndefined } from 'ng-primitives/utils';
import { provideMenuItemState } from '../menu-item/menu-item-state';
import { ngpMenuItemCheckbox, provideMenuItemCheckboxState } from './menu-item-checkbox-state';

/**
 * The `NgpMenuItemCheckbox` directive represents a menu item that can be toggled on and off.
 */
@Directive({
  selector: '[ngpMenuItemCheckbox]',
  exportAs: 'ngpMenuItemCheckbox',
  providers: [
    provideButtonState({ inherit: false }),
    provideMenuItemCheckboxState(),
    provideMenuItemState({ inherit: false }),
    provideRovingFocusItemState(),
  ],
})
export class NgpMenuItemCheckbox {
  /** Whether the checkbox is checked. When defined the checkbox is controlled. */
  readonly checked = input<boolean | undefined, BooleanInput>(undefined, {
    alias: 'ngpMenuItemCheckboxChecked',
    transform: coerceBooleanOrUndefined,
  });

  /** The default checked state for uncontrolled usage */
  readonly defaultChecked = input<boolean, BooleanInput>(false, {
    alias: 'ngpMenuItemCheckboxDefaultChecked',
    transform: booleanAttribute,
  });

  /** Event emitted when the checked state changes */
  readonly checkedChange = output<boolean>({
    alias: 'ngpMenuItemCheckboxCheckedChange',
  });

  /** Whether the menu item checkbox is disabled */
  readonly disabled = input<boolean, BooleanInput>(false, {
    alias: 'ngpMenuItemCheckboxDisabled',
    transform: booleanAttribute,
  });

  /**
   * Whether toggling the item closes the menu.
   * @default false
   */
  readonly closeOnSelect = input<boolean, BooleanInput>(false, {
    alias: 'ngpMenuItemCheckboxCloseOnSelect',
    transform: booleanAttribute,
  });

  constructor() {
    ngpMenuItemCheckbox({
      checked: this.checked,
      defaultChecked: this.defaultChecked,
      disabled: this.disabled,
      onCheckedChange: value => this.checkedChange.emit(value),
      closeOnSelect: this.closeOnSelect,
    });
    ngpRovingFocusItem({ disabled: this.disabled });
  }
}
