import { BooleanInput } from '@angular/cdk/coercion';
import { booleanAttribute, computed, Directive, input } from '@angular/core';
import { provideButtonState } from 'ng-primitives/button';
import { ngpRovingFocusItem, provideRovingFocusItemState } from 'ng-primitives/roving-focus';
import { ngpMenuItem, provideMenuItemState } from './menu-item-state';

/**
 * The `NgpMenuItem` directive represents a menu item.
 */
@Directive({
  selector: '[ngpMenuItem]',
  exportAs: 'ngpMenuItem',
  providers: [
    provideButtonState({ inherit: false }),
    provideMenuItemState({ inherit: false }),
    provideRovingFocusItemState(),
  ],
})
export class NgpMenuItem {
  /**
   * Whether the menu item is disabled. Use `'soft'` for an item that stays in the arrow-key order but
   * cannot be selected; events still fire, so guard your handlers.
   */
  readonly disabled = input<boolean | 'soft', BooleanInput>(false, {
    alias: 'ngpMenuItemDisabled',
    transform: v => (v === 'soft' ? 'soft' : booleanAttribute(v)),
  });

  /** Whether the menu should close when this item is selected */
  readonly closeOnSelect = input<boolean, BooleanInput>(true, {
    alias: 'ngpMenuItemCloseOnSelect',
    transform: booleanAttribute,
  });

  constructor() {
    ngpMenuItem({ disabled: this.disabled, closeOnSelect: this.closeOnSelect });
    ngpRovingFocusItem({ disabled: computed(() => this.disabled() === true) });
  }
}
