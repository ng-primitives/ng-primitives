import { BooleanInput } from '@angular/cdk/coercion';
import { booleanAttribute, computed, Directive, input } from '@angular/core';
import { provideButtonState } from 'ng-primitives/button';
import { ngpMenuItem, provideMenuItemState } from 'ng-primitives/menu';
import { ngpRovingFocusItem, provideRovingFocusItemState } from 'ng-primitives/roving-focus';

/**
 * The `NgpContextMenuItem` directive represents a context menu item.
 */
@Directive({
  selector: '[ngpContextMenuItem]',
  exportAs: 'ngpContextMenuItem',
  providers: [
    provideButtonState({ inherit: false }),
    provideMenuItemState({ inherit: false }),
    provideRovingFocusItemState(),
  ],
})
export class NgpContextMenuItem {
  /**
   * Whether the menu item is disabled. Use `'soft'` for an item that stays in the arrow-key order but
   * cannot be selected; events still fire, so guard your handlers.
   */
  readonly disabled = input<boolean | 'soft', BooleanInput>(false, {
    alias: 'ngpContextMenuItemDisabled',
    transform: v => (v === 'soft' ? 'soft' : booleanAttribute(v)),
  });

  /** Whether the menu should close when this item is selected */
  readonly closeOnSelect = input<boolean, BooleanInput>(true, {
    alias: 'ngpContextMenuItemCloseOnSelect',
    transform: booleanAttribute,
  });

  constructor() {
    ngpMenuItem({ disabled: this.disabled, closeOnSelect: this.closeOnSelect });
    ngpRovingFocusItem({ disabled: computed(() => this.disabled() === true) });
  }
}
