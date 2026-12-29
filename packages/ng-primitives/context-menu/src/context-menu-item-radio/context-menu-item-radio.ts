import { BooleanInput } from '@angular/cdk/coercion';
import { booleanAttribute, Directive, input } from '@angular/core';
import { provideButtonState } from 'ng-primitives/button';
import {
  ngpMenuItemRadio,
  provideMenuItemRadioState,
  provideMenuItemState,
} from 'ng-primitives/menu';
import { ngpRovingFocusItem, provideRovingFocusItemState } from 'ng-primitives/roving-focus';

/**
 * The `NgpContextMenuItemRadio` directive represents a radio context menu item within a radio group.
 */
@Directive({
  selector: '[ngpContextMenuItemRadio]',
  exportAs: 'ngpContextMenuItemRadio',
  providers: [
    provideButtonState({ inherit: false }),
    provideMenuItemRadioState(),
    provideMenuItemState({ inherit: false }),
    provideRovingFocusItemState(),
  ],
})
export class NgpContextMenuItemRadio {
  /** The value this radio item represents */
  readonly value = input.required<string>({
    alias: 'ngpContextMenuItemRadioValue',
  });

  /** Whether the radio item is disabled */
  readonly disabled = input<boolean, BooleanInput>(false, {
    alias: 'ngpContextMenuItemRadioDisabled',
    transform: booleanAttribute,
  });

  /**
   * Whether choosing the item closes the menu.
   * @default false
   */
  readonly closeOnSelect = input<boolean, BooleanInput>(false, {
    alias: 'ngpContextMenuItemRadioCloseOnSelect',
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
