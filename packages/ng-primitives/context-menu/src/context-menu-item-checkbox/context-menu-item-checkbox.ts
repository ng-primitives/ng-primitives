import { BooleanInput } from '@angular/cdk/coercion';
import { booleanAttribute, computed, Directive, input, output } from '@angular/core';
import { provideButtonState } from 'ng-primitives/button';
import {
  ngpMenuItemCheckbox,
  provideMenuItemCheckboxState,
  provideMenuItemState,
} from 'ng-primitives/menu';
import { ngpRovingFocusItem, provideRovingFocusItemState } from 'ng-primitives/roving-focus';

/**
 * The `NgpContextMenuItemCheckbox` directive represents a context menu item that can be toggled on and off.
 */
@Directive({
  selector: '[ngpContextMenuItemCheckbox]',
  exportAs: 'ngpContextMenuItemCheckbox',
  providers: [
    provideButtonState({ inherit: false }),
    provideMenuItemCheckboxState(),
    provideMenuItemState({ inherit: false }),
    provideRovingFocusItemState(),
  ],
})
export class NgpContextMenuItemCheckbox {
  /** Whether the checkbox is checked */
  readonly checked = input<boolean, BooleanInput>(false, {
    alias: 'ngpContextMenuItemCheckboxChecked',
    transform: booleanAttribute,
  });

  /** Event emitted when the checked state changes */
  readonly checkedChange = output<boolean>({
    alias: 'ngpContextMenuItemCheckboxCheckedChange',
  });

  /**
   * Whether the menu item checkbox is disabled. Use `'soft'` for an item that stays in the arrow-key order but
   * cannot be selected; events still fire, so guard your handlers.
   */
  readonly disabled = input<boolean | 'soft', BooleanInput>(false, {
    alias: 'ngpContextMenuItemCheckboxDisabled',
    transform: v => (v === 'soft' ? 'soft' : booleanAttribute(v)),
  });

  constructor() {
    ngpMenuItemCheckbox({
      checked: this.checked,
      disabled: this.disabled,
      onCheckedChange: value => this.checkedChange.emit(value),
    });
    ngpRovingFocusItem({ disabled: computed(() => this.disabled() === true) });
  }
}
