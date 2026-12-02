import { computed, Directive, HostListener, input, OnDestroy } from '@angular/core';
import { ngpInteractions } from 'ng-primitives/interactions';
import { injectElementRef } from 'ng-primitives/internal';
import { uniqueId } from 'ng-primitives/utils';
import { injectComboboxState } from '../combobox/combobox-state';

@Directive({
  selector: 'button[ngpComboboxButton]',
  exportAs: 'ngpComboboxButton',
  host: {
    type: 'button',
    tabindex: '-1',
    'aria-haspopup': 'listbox',
    '[id]': 'id()',
    '[attr.aria-controls]': 'state().open() ? state().listboxId() : undefined',
    '[attr.aria-expanded]': 'state().open()',
    '[attr.data-open]': 'state().open() ? "" : undefined',
    '[attr.data-disabled]': 'state().disabled() ? "" : undefined',
    '[attr.data-multiple]': 'state().multiple() ? "" : undefined',
    '[disabled]': 'state().disabled()',
  },
})
export class NgpComboboxButton implements OnDestroy {
  /** Access the combobox state. */
  protected readonly state = injectComboboxState();

  /**
   * Access the element reference.
   * @internal
   */
  readonly elementRef = injectElementRef<HTMLButtonElement>();

  /** The id of the button. */
  readonly id = input<string>(uniqueId('ngp-combobox-button'));

  /**
   * The id of the dropdown.
   * @deprecated `aria-controls` names the dropdown only when it holds no `ngpComboboxList`. Read
   * `listboxId` from the combobox state (`injectComboboxState`) instead: the list when there is
   * one, otherwise the dropdown.
   */
  readonly dropdownId = computed(() => this.state().dropdown()?.id());

  constructor() {
    ngpInteractions({
      hover: true,
      press: true,
      disabled: this.state().disabled,
    });

    this.state().registerButton(this);
  }

  ngOnDestroy(): void {
    this.state().unregisterButton(this);
  }

  @HostListener('click')
  protected async toggleDropdown(): Promise<void> {
    await this.state().toggleDropdown();
    this.state().input()?.focus();
  }
}
