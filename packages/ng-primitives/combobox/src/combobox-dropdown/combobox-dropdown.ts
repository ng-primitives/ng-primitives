import { computed, Directive, input, OnDestroy } from '@angular/core';
import { injectElementRef, observeResize, preventFocusLossOnPress } from 'ng-primitives/internal';
import { provideControlContainerIsolation } from 'ng-primitives/portal';
import { uniqueId } from 'ng-primitives/utils';
import { injectComboboxState } from '../combobox/combobox-state';
import { takesFocusOnPress } from '../utils';

@Directive({
  selector: '[ngpComboboxDropdown]',
  exportAs: 'ngpComboboxDropdown',
  providers: [provideControlContainerIsolation()],
  host: {
    '[attr.role]': 'isListbox() ? "listbox" : null',
    '[id]': 'id()',
    '[attr.aria-multiselectable]': 'isListbox() ? state().multiple() : null',
    '(mousedown)': 'keepFocusOnPress($event)',
    '[attr.data-reference-hidden]': 'state().overlay()?.referenceHidden() ? "" : null',
    '[style.left.px]': 'state().overlay()?.position()?.x',
    '[style.top.px]': 'state().overlay()?.position()?.y',
    '[style.--ngp-combobox-transform-origin]': 'state().overlay()?.transformOrigin()',
    '[style.--ngp-combobox-available-width.px]': 'state().overlay()?.availableWidth()',
    '[style.--ngp-combobox-available-height.px]': 'state().overlay()?.availableHeight()',
    '[style.--ngp-combobox-width.px]': 'comboboxDimensions().width',
    '[style.--ngp-combobox-input-width.px]': 'inputDimensions().width',
    '[style.--ngp-combobox-button-width.px]': 'buttonDimensions().width',
  },
})
export class NgpComboboxDropdown implements OnDestroy {
  /** Access the combobox state. */
  protected readonly state = injectComboboxState();

  /** Whether the dropdown is the listbox: an ngpComboboxList takes that over, with its attributes. */
  protected readonly isListbox = computed(() => !this.state().list());

  /** The dimensions of the combobox. */
  protected readonly comboboxDimensions = observeResize(
    () => this.state().elementRef.nativeElement,
  );

  /** The dimensions of the combobox. */
  protected readonly inputDimensions = observeResize(
    () => this.state().input()?.elementRef.nativeElement,
  );

  /** Store the combobox button dimensions. */
  protected readonly buttonDimensions = observeResize(
    () => this.state().button()?.elementRef.nativeElement,
  );

  /**
   * Access the element reference.
   * @internal
   */
  readonly elementRef = injectElementRef();

  /** The id of the dropdown. */
  readonly id = input<string>(uniqueId('ngp-combobox-dropdown'));

  constructor() {
    this.state().registerDropdown(this);
    // The combobox's own overlay, not one injected: a dropdown rendered in place would find an
    // enclosing overlay and replace that overlay's properties.
    this.state().overlay()?.registerAvailableSizePrefix('--ngp-combobox');
  }

  ngOnDestroy(): void {
    this.state().unregisterDropdown(this);
  }

  /**
   * The combobox closes the dropdown when it loses focus, so a press keeps focus unless it lands on
   * a field. With a list, the dropdown also holds custom controls, and `takesFocusOnPress` decides.
   */
  protected keepFocusOnPress(event: MouseEvent): void {
    if (!this.state().list()) {
      preventFocusLossOnPress(event);
    } else if (!takesFocusOnPress(event)) {
      event.preventDefault();
    }
  }
}
