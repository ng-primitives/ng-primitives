import { BooleanInput } from '@angular/cdk/coercion';
import { booleanAttribute, Directive, input } from '@angular/core';
import { provideButtonState } from 'ng-primitives/button';
import { ngpRovingFocusItem, provideRovingFocusItemState } from 'ng-primitives/roving-focus';
import { provideMenuItemState } from '../menu-item/menu-item-state';
import { ngpMenuItemRadio, provideMenuItemRadioState } from './menu-item-radio-state';

/**
 * The `NgpMenuItemRadio` directive represents a radio menu item within a radio group.
 */
@Directive({
  selector: '[ngpMenuItemRadio]',
  exportAs: 'ngpMenuItemRadio',
  providers: [
    provideButtonState({ inherit: false }),
    provideMenuItemRadioState(),
    provideMenuItemState({ inherit: false }),
    provideRovingFocusItemState(),
  ],
})
export class NgpMenuItemRadio {
  /** The value this radio item represents */
  readonly value = input.required<string>({
    alias: 'ngpMenuItemRadioValue',
  });

  /** Whether the radio item is disabled */
  readonly disabled = input<boolean, BooleanInput>(false, {
    alias: 'ngpMenuItemRadioDisabled',
    transform: booleanAttribute,
  });

  /**
   * Whether choosing the item closes the menu.
   * @default false
   */
  readonly closeOnSelect = input<boolean, BooleanInput>(false, {
    alias: 'ngpMenuItemRadioCloseOnSelect',
    transform: booleanAttribute,
  });

  constructor() {
    ngpMenuItemRadio({
      value: this.value,
      disabled: this.disabled,
      closeOnSelect: this.closeOnSelect,
    });
    ngpRovingFocusItem({ disabled: this.disabled });
  }
}
