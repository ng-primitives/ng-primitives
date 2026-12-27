import { BooleanInput } from '@angular/cdk/coercion';
import { booleanAttribute, computed, Directive, input } from '@angular/core';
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

  /**
   * Whether the radio item is disabled. Use `'soft'` for an item that stays in the arrow-key order but
   * cannot be selected; events still fire, so guard your handlers.
   */
  readonly disabled = input<boolean | 'soft', BooleanInput>(false, {
    alias: 'ngpMenuItemRadioDisabled',
    transform: v => (v === 'soft' ? 'soft' : booleanAttribute(v)),
  });

  constructor() {
    ngpMenuItemRadio({ value: this.value, disabled: this.disabled });
    ngpRovingFocusItem({ disabled: computed(() => this.disabled() === true) });
  }
}
