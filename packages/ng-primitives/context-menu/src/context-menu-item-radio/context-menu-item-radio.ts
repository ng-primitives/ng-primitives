import { BooleanInput } from '@angular/cdk/coercion';
import { booleanAttribute, computed, Directive, input } from '@angular/core';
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

  /**
   * Whether the radio item is disabled. Use `'soft'` for an item that stays in the arrow-key order but
   * cannot be selected; events still fire, so guard your handlers.
   */
  readonly disabled = input<boolean | 'soft', BooleanInput>(false, {
    alias: 'ngpContextMenuItemRadioDisabled',
    transform: v => (v === 'soft' ? 'soft' : booleanAttribute(v)),
  });

  constructor() {
    ngpMenuItemRadio({ value: this.value, disabled: this.disabled });
    ngpRovingFocusItem({ disabled: computed(() => this.disabled() === true) });
  }
}
