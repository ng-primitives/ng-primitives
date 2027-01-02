import { BooleanInput } from '@angular/cdk/coercion';
import {
  afterNextRender,
  booleanAttribute,
  computed,
  DestroyRef,
  Directive,
  effect,
  HostListener,
  inject,
  Injector,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { activeDescendantManager } from 'ng-primitives/a11y';
import { ngpInteractions } from 'ng-primitives/interactions';
import { domSort, injectElementRef, isFocusField } from 'ng-primitives/internal';
import {
  coerceFlip,
  coerceOffset,
  NgpFlip,
  NgpFlipInput,
  NgpOffset,
  NgpOffsetInput,
  NgpPlacement,
} from 'ng-primitives/portal';
import { controlStatus } from 'ng-primitives/utils';
import type { NgpComboboxButton } from '../combobox-button/combobox-button';
import type { NgpComboboxDropdown } from '../combobox-dropdown/combobox-dropdown';
import type { NgpComboboxInput } from '../combobox-input/combobox-input';
import type { NgpComboboxListState } from '../combobox-list/combobox-list-state';
import { NgpComboboxOption } from '../combobox-option/combobox-option';
import type { NgpComboboxPortal } from '../combobox-portal/combobox-portal';
import { injectComboboxConfig } from '../config/combobox-config';
import { areAllOptionsSelected, leavesKeyToList } from '../utils';
import { comboboxState, provideComboboxState } from './combobox-state';

/**
 * Ideally we would use a generic type here, unfortunately, unlike in React,
 * we cannot infer the type based on another input. For example, if multiple
 * is true, we cannot infer that the value is an array of T. Using a union
 * type is not ideal either because it requires the user to handle multiple cases.
 * Using a generic also isn't ideal because we need to use T as both an array and
 * a single value.
 *
 * Any seems to be used by Angular Material, ng-select, and other libraries
 * so we will use it here as well.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type T = any;

@Directive({
  selector: '[ngpCombobox]',
  exportAs: 'ngpCombobox',
  providers: [provideComboboxState()],
  host: {
    '[attr.tabindex]': 'input() ? -1 : (state.disabled() ? -1 : 0)',
    '[attr.data-open]': 'open() ? "" : undefined',
    '[attr.data-disabled]': 'state.disabled() ? "" : undefined',
    '[attr.data-multiple]': 'state.multiple() ? "" : undefined',
    '[attr.data-invalid]': 'controlStatus()?.invalid ? "" : undefined',
    '[attr.data-valid]': 'controlStatus()?.valid ? "" : undefined',
    '[attr.data-touched]': 'controlStatus()?.touched ? "" : undefined',
    '[attr.data-pristine]': 'controlStatus()?.pristine ? "" : undefined',
    '[attr.data-dirty]': 'controlStatus()?.dirty ? "" : undefined',
    '[attr.data-pending]': 'controlStatus()?.pending ? "" : undefined',
  },
})
export class NgpCombobox {
  /** Access the combobox configuration. */
  protected readonly config = injectComboboxConfig();

  /** @internal Access the combobox element. */
  readonly elementRef = injectElementRef();

  /** Access the injector. */
  protected readonly injector = inject(Injector);

  /** The value of the combobox. */
  readonly value = input<T>(undefined, {
    alias: 'ngpComboboxValue',
  });

  /** Event emitted when the value changes. */
  readonly valueChange = output<T>({
    alias: 'ngpComboboxValueChange',
  });

  /** Whether the combobox is multiple selection. */
  readonly multiple = input<boolean, BooleanInput>(false, {
    alias: 'ngpComboboxMultiple',
    transform: booleanAttribute,
  });

  /** Whether the combobox is disabled. */
  readonly disabled = input<boolean, BooleanInput>(false, {
    alias: 'ngpComboboxDisabled',
    transform: booleanAttribute,
  });

  /** Whether the combobox allows deselection in single selection mode. */
  readonly allowDeselect = input<boolean, BooleanInput>(false, {
    alias: 'ngpComboboxAllowDeselect',
    transform: booleanAttribute,
  });

  /** Emit when the dropdown open state changes. */
  readonly openChange = output<boolean>({
    alias: 'ngpComboboxOpenChange',
  });

  /** The comparator function used to compare options. */
  readonly compareWith = input<(a: T | undefined, b: T | undefined) => boolean>(Object.is, {
    alias: 'ngpComboboxCompareWith',
  });

  /** The position of the dropdown. */
  readonly placement = input<NgpPlacement>(this.config.placement, {
    alias: 'ngpComboboxDropdownPlacement',
  });

  /** The container for the dropdown. */
  readonly container = input<HTMLElement | string | null>(this.config.container, {
    alias: 'ngpComboboxDropdownContainer',
  });

  /** Whether the dropdown should flip when there is not enough space. Can be a boolean to enable/disable, or an object with padding and fallbackPlacements options. */
  readonly flip = input<NgpFlip, NgpFlipInput>(this.config.flip, {
    alias: 'ngpComboboxDropdownFlip',
    transform: coerceFlip,
  });

  /**
   * Define the offset of the combobox dropdown relative to the trigger.
   * Can be a number (applies to mainAxis) or an object with mainAxis, crossAxis, and alignmentAxis.
   * @default 0
   */
  readonly offset = input<NgpOffset, NgpOffsetInput>(this.config.offset, {
    alias: 'ngpComboboxDropdownOffset',
    transform: coerceOffset,
  });

  /**
   * A function that will scroll the active option into view. This can be overridden
   * for cases such as virtual scrolling where we cannot scroll the option directly because
   * it may not be rendered.
   */
  readonly scrollToOption = input<(index: number) => void>(undefined, {
    alias: 'ngpComboboxScrollToOption',
  });

  /**
   * Provide all the option values to the combobox. This is useful for virtual scrolling scenarios
   * where not all options are rendered in the DOM. This is not an alternative to adding the options
   * in the DOM, it is only to provide the combobox with the full list of options. This list should match
   * the order of the options as they would appear in the DOM.
   */
  readonly allOptions = input<T[]>(undefined, { alias: 'ngpComboboxOptions' });

  /**
   * Store the combobox input
   * @internal
   */
  readonly input = signal<NgpComboboxInput | undefined>(undefined);

  /**
   * Store the combobox button.
   * @internal
   */
  readonly button = signal<NgpComboboxButton | undefined>(undefined);

  /**
   * Store the combobox portal.
   * @internal
   */
  readonly portal = signal<NgpComboboxPortal | undefined>(undefined);

  /**
   * Store the combobox dropdown.
   * @internal
   */
  readonly dropdown = signal<NgpComboboxDropdown | undefined>(undefined);

  private readonly registeredLists = signal<NgpComboboxListState[]>([]);

  /**
   * The combobox list, when a dedicated listbox wraps the options: the one registered last.
   * @internal
   */
  readonly list = computed(() => this.registeredLists().at(-1));

  /**
   * The id of the listbox the combobox controls: the list when there is one, otherwise the dropdown.
   * @internal
   */
  readonly listboxId = computed(() => this.list()?.id() ?? this.dropdown()?.id());

  /**
   * Store the combobox options.
   * @internal
   */
  readonly options = signal<NgpComboboxOption[]>([]);

  /**
   * Access the overlay
   * @internal
   */
  readonly overlay = computed(() => this.portal()?.overlay());

  /**
   * Whether the dropdown has been dismissed and is only playing its exit animation.
   * The overlay keeps reporting itself open until that animation ends.
   */
  private readonly closing = signal(false);

  // The manager tracks the active option by index, so keep the lists it was last set on:
  // an option added or removed before the active one would otherwise shift it.
  private previousOptions: NgpComboboxOption[] = [];
  private previousValues: T[] | undefined;

  // Set while the first option is the active one whatever the options become, instead of following
  // the active option. It ends once the active index is no longer `index`.
  private startOver: { index: number } | null = null;

  // Whether the dropdown is opening and has not chosen its active option yet.
  private opening = false;

  // Whether the values changed before the rows of a virtual list were rendered for them.
  private rowsMayBeStale = false;

  // Whether there was a value the last time the options were handled.
  private hadValue = false;

  // Set when the user unticks the last option, which empties the value without clearing it, until
  // the value is empty: a parent can apply it later.
  private untickedLast = false;

  private readonly hasValue = computed(() => !this.isEmptyValue(this.state.value()));

  /** Whether the last open was reported and not yet taken back or closed. */
  private announcedOpen = false;

  private readonly destroyRef = inject(DestroyRef);

  /**
   * The open state of the combobox. A dropdown that is closing counts as closed, so
   * input that arrives during its exit animation opens it again.
   * @internal
   */
  readonly open = computed(() => !this.closing() && (this.overlay()?.isOpen() ?? false));

  /**
   * The options sorted by their index or DOM position.
   * @internal
   */
  readonly sortedOptions = computed(() =>
    domSort(
      this.options(),
      option => option.elementRef.nativeElement,
      option => option.index(),
    ),
  );

  /**
   * The active key descendant manager.
   * @internal
   */
  readonly activeDescendantManager = activeDescendantManager({
    // we must wrap the signal in a computed to ensure it is not used before it is defined
    disabled: computed(() => this.state.disabled()),
    wrap: signal(true),
    count: computed(() => this.state.allOptions()?.length ?? this.options().length),
    getItemId: index => this.getOptionAtIndex(index)?.id(),
    isItemDisabled: index => {
      const option = this.getOptionAtIndex(index);
      return !!option?.disabled() && !this.isStaleRow(option, index);
    },
    scrollIntoView: index => {
      const isPositioned = this.portal()?.overlay()?.isPositioned() ?? false;

      if (!isPositioned || index === -1) {
        return;
      }

      this.scrollTo(index);
    },
  });

  /**
   * The form control status of the combobox host element itself. When the combobox is used as a
   * form control (e.g. via a `ControlValueAccessor` wrapper) the `NgControl` lives on an ancestor
   * element, so this resolves it even when there is no `ngpComboboxInput`.
   */
  private readonly hostControlStatus = controlStatus();

  /**
   * The control status. When an input is present it can resolve the associated `NgControl` (whether
   * the control is on the input itself or an ancestor), so we use its status. Otherwise we fall back
   * to the combobox host's own control status so an input-less combobox still reflects validity.
   */
  protected readonly controlStatus = computed(() =>
    this.input() ? this.input()?.controlStatus() : this.hostControlStatus(),
  );

  /** The state of the combobox. */
  protected readonly state = comboboxState<NgpCombobox>(this);

  constructor() {
    // The manager tracks the active option by index, so when the options change while open, follow
    // the active option to its new index and revalidate. Keep a cleared (-1) index during virtual
    // scrolling (only rendered rows changed), and defer scrolling until after the new rows render.
    effect(() => {
      const currentOptions = this.sortedOptions();
      const currentValues = this.state.allOptions();
      const hasValue = this.hasValue();

      // the manager ignores activation while disabled, so keep the snapshot until re-enabled
      if (this.state.disabled()) {
        return;
      }

      if (this.open()) {
        const isVirtualScroll =
          currentValues !== undefined && currentValues === this.previousValues;
        const optionsChanged =
          !isVirtualScroll &&
          (currentOptions !== this.previousOptions || currentValues !== this.previousValues);
        const cleared = this.hadValue && !hasValue && !this.untickedLast && !this.opening;

        untracked(() => {
          if (cleared) {
            this.startOver = { index: this.activeDescendantManager.index() };
          }

          // a value that was only set or unticked leaves the active option alone
          if (cleared || optionsChanged || hasValue === this.hadValue) {
            this.updateActiveOption(isVirtualScroll && !cleared, optionsChanged || cleared);
          }

          // the list can have been scrolled away from an option that was already active
          if (cleared) {
            this.deferScrollTo(this.activeDescendantManager.index());
          }
        });
      }

      if (hasValue !== this.hadValue) {
        this.untickedLast = false;
      }
      this.hadValue = hasValue;

      this.previousOptions = currentOptions;
      this.previousValues = currentValues;
    });

    // Moving to another option ends the search, even when the user comes back to the same one.
    effect(() => {
      const index = this.activeDescendantManager.index();

      if (!this.opening && this.startOver?.index !== index) {
        this.startOver = null;
      }
    });

    // The exit animation has ended once the overlay stops reporting itself open, so the
    // next open starts from a fully closed dropdown.
    effect(() => {
      if (!this.overlay()?.isOpen()) {
        untracked(() => this.closing.set(false));
      }
    });

    ngpInteractions({
      focus: true,
      focusWithin: true,
      hover: true,
      press: true,
      disabled: this.state.disabled,
    });
  }

  /**
   * Open the dropdown.
   * @internal
   */
  async openDropdown(options?: NgpComboboxOpenOptions): Promise<void> {
    if (this.state.disabled() || this.open()) {
      return;
    }

    // a search typed before this open is over; typing that opens the dropdown reports after this
    this.startOver = null;

    // A closing dropdown is brought back by show(), which cancels its exit animation.
    const wasClosing = this.closing();
    this.closing.set(false);

    // Reopened from an openChange(false) handler, the overlay has not started its exit yet,
    // so show() would find it open and do nothing. The exit starts once that notification
    // returns, so show it again after that.
    if (wasClosing) {
      await Promise.resolve();
    }

    if (!this.portal()?.canShow()) {
      this.closing.set(wasClosing);
      return;
    }

    this.opening = true;
    this.untickedLast = false;

    if (!this.announcedOpen) {
      this.announcedOpen = true;
      this.openChange.emit(true);
    }
    await this.portal()?.show();
    this.opening = false;

    if (!this.open()) {
      // The open was cancelled before the dropdown mounted, so nothing closes to report it.
      // The report stands when another open has taken its place.
      const replaced = this.overlay()?.isOpenPending() ?? false;
      if (this.announcedOpen && !replaced && !this.destroyRef.destroyed) {
        this.announcedOpen = false;
        this.openChange.emit(false);
      }
      return;
    }

    if (this.activateForSearch()) {
      return;
    }

    this.activateOnOpen(options);

    // the options that registered while opening are the ones it chose from, not a change
    this.previousOptions = this.sortedOptions();
    this.previousValues = this.state.allOptions();
  }

  /**
   * When typing opened the dropdown, start from the first option rather than the selected one.
   */
  private activateForSearch(): boolean {
    if (!this.startOver) {
      return false;
    }

    this.activeDescendantManager.first();
    this.startOver.index = this.activeDescendantManager.index();
    return true;
  }

  private activateOnOpen(options?: NgpComboboxOpenOptions): void {
    let selectedOptionIdx = -1;

    // if we have been provided with allOptions, we need to find the selected option(s) from that list
    if (this.state.allOptions()) {
      selectedOptionIdx = this.state
        .allOptions()!
        .findIndex(option => this.isOptionSelected(option));
    }

    // if we don't have allOptions, find the selected option(s) from the registered options
    if (selectedOptionIdx === -1) {
      // if there is a selected option(s), set the active descendant to the first selected option
      selectedOptionIdx = this.sortedOptions().findIndex(option =>
        this.isOptionSelected(option.value()),
      );
    }

    // if after checking there is a selected option, set the active descendant to the first option
    if (selectedOptionIdx !== -1) {
      // scroll to and activate the selected option
      this.scrollTo(selectedOptionIdx);
      this.activeDescendantManager.activateByIndex(selectedOptionIdx, { scroll: false });
      return;
    }

    if (options?.activate === 'last') {
      this.activeDescendantManager.reset();
      this.activeDescendantManager.last({ scroll: false });
      const activeIndex = this.activeDescendantManager.index();
      this.deferScrollTo(activeIndex);
      return;
    }

    // No option was chosen, so a filter reset as the dropdown opens still starts from the first.
    const opening = { index: -1 };
    this.startOver = opening;
    afterNextRender(
      () => {
        if (this.startOver === opening) {
          this.startOver = null;
        }
      },
      { injector: this.injector },
    );

    // activate the selected option or the first option
    this.activeDescendantManager.first();
    opening.index = this.activeDescendantManager.index();
  }

  /**
   * Close the dropdown.
   * @internal
   */
  closeDropdown(): void {
    if (!this.open()) {
      return;
    }
    this.portal()?.detach();
  }

  /**
   * Handles the dropdown being closed.
   * Emits the openChange event and resets the active descendant.
   * @internal
   */
  onOverlayClosed(): void {
    this.closing.set(true);
    this.announcedOpen = false;
    this.openChange.emit(false);
    // clear the active descendant
    this.activeDescendantManager.reset();
  }

  /**
   * Toggle the dropdown.
   * @internal
   */
  async toggleDropdown(): Promise<void> {
    if (this.open()) {
      this.closeDropdown();
    } else {
      await this.openDropdown();
    }
  }

  /**
   * Select an option.
   * @param option The option to select.
   * @internal
   */
  selectOption(option: NgpComboboxOption | undefined): void {
    if (this.state.disabled()) {
      return;
    }

    if (!option) {
      this.state.value.set(undefined);
      this.closeDropdown();
      return;
    }

    const optionValue = option.value();

    // if the option has no associated value, do nothing
    if (optionValue === undefined) {
      return;
    }

    // Handle select all functionality - only works in multiple selection mode
    if (optionValue === 'all') {
      if (!this.state.multiple()) {
        return; // Do nothing in single selection mode
      }

      // Get currently visible regular options (respects filtering)
      const regularOptions = this.sortedOptions().filter(
        opt => opt.value() !== 'all' && opt.value() !== undefined,
      );
      const allValues = regularOptions.map(opt => opt.value());

      this.state.value.set(allValues as T);
      this.valueChange.emit(allValues as T);
      return;
    }

    if (this.state.multiple()) {
      // if the option is already selected, do nothing
      if (this.isOptionSelected(optionValue)) {
        return;
      }

      const value = [...(this.state.value() as T[]), optionValue as T];

      // add the option to the value
      this.state.value.set(value as T);
      this.valueChange.emit(value as T);
    } else {
      this.state.value.set(optionValue as T);
      this.valueChange.emit(optionValue as T);

      // close the dropdown on single selection
      this.closeDropdown();
    }
  }

  /**
   * Deselect an option.
   * @param option The option to deselect.
   * @internal
   */
  deselectOption(option: NgpComboboxOption): void {
    const optionValue = option.value();

    // Options without values cannot be deselected (and should never be selected).
    if (optionValue === undefined) {
      return;
    }

    // if the combobox is disabled or the option is not selected, do nothing
    if (this.state.disabled() || !this.isOptionSelected(optionValue)) {
      return;
    }

    // in single selection mode, only allow deselecting if allowDeselect is true
    if (!this.state.multiple() && !this.state.allowDeselect()) {
      return;
    }

    // Handle select all for deselect all functionality - only works in multiple selection mode
    if (optionValue === 'all') {
      if (!this.state.multiple()) {
        return; // Do nothing in single selection mode
      }

      this.untick([] as T);
      return;
    }

    if (this.state.multiple()) {
      const values = (this.state.value() as T[]) ?? [];
      const newValue = values.filter(v => !this.state.compareWith()(v, optionValue as T));

      // remove the option from the value
      this.untick(newValue as T);
    } else {
      // in single selection mode with allowDeselect enabled, set value to undefined
      this.untick(undefined);
    }
  }

  /** Whether nothing is selected. With a single value, an array is itself a value. */
  private isEmptyValue(value: T | undefined): boolean {
    return this.state.multiple() && Array.isArray(value)
      ? value.length === 0
      : value === undefined || value === null;
  }

  /** Set the value left once the user unticked an option. */
  private untick(value: T): void {
    this.untickedLast = this.isEmptyValue(value);
    this.state.value.set(value);
    this.valueChange.emit(value);
  }

  /**
   * Toggle the selection of an option.
   * @param id The id of the option to toggle.
   * @internal
   */
  toggleOption(id: string): void {
    if (this.state.disabled()) {
      return;
    }

    const option = this.sortedOptions().find(opt => opt.id() === id);

    if (!option) {
      return;
    }

    const optionValue = option.value();

    // Options without values cannot be toggled.
    if (optionValue === undefined) {
      return;
    }

    // Handle select all for select/deselect all functionality - only works in multiple selection mode
    if (optionValue === 'all') {
      if (!this.state.multiple()) {
        return; // Do nothing in single selection mode
      }

      if (this.isOptionSelected(optionValue)) {
        this.deselectOption(option);
      } else {
        this.selectOption(option);
      }
      return;
    }

    if (this.state.multiple()) {
      // In multiple selection mode, always allow toggling
      if (this.isOptionSelected(optionValue)) {
        this.deselectOption(option);
      } else {
        this.selectOption(option);
      }
    } else {
      // In single selection mode, check if deselection is allowed
      if (this.isOptionSelected(optionValue) && this.state.allowDeselect()) {
        // Deselect the option by setting value to undefined
        this.untick(undefined);
      } else {
        // Select the option (works even if already selected to update the input)
        this.selectOption(option);
      }
    }
  }

  /**
   * Determine if an option is selected.
   * @param option The option to check.
   * @internal
   */
  isOptionSelected(option: T): boolean {
    if (this.state.disabled()) {
      return false;
    }

    // Handle both NgpComboboxOption and T types
    const optionValue = isOption(option) ? option.value() : (option as T);
    const value = this.state.value();

    // Only treat `undefined` as "no value" (allow '', 0, false).
    if (optionValue === undefined) {
      return false;
    }

    // Handle select all functionality - only works in multiple selection mode
    if (optionValue === 'all') {
      if (!this.state.multiple()) {
        return false; // Never selected in single selection mode
      }

      const selectedValues = Array.isArray(value) ? value : [];
      return areAllOptionsSelected(this.sortedOptions(), selectedValues, this.state.compareWith());
    }

    // Only treat `undefined` as "no selection" (allow '', 0, false).
    if (value === undefined) {
      return false;
    }

    if (this.state.multiple()) {
      return Array.isArray(value) && value.some(v => this.state.compareWith()(optionValue, v));
    }

    return this.state.compareWith()(optionValue, value);
  }

  /**
   * Activate the next option in the list if there is one.
   * If there is no option currently active, activate the selected option or the first option.
   * @internal
   */
  activateNextOption(): void {
    if (this.state.disabled()) {
      return;
    }

    const options = this.sortedOptions();

    // if there are no options, do nothing
    if (options.length === 0) {
      return;
    }

    // if there is no active option, activate the selected option or the first enabled option
    if (this.activeDescendantManager.index() === -1) {
      const selectedOption = options.findIndex(
        option => this.isOptionSelected(option.value()) && !option.disabled(),
      );

      if (selectedOption !== -1) {
        const targetIndex = options[selectedOption].index() ?? selectedOption;
        this.activeDescendantManager.activateByIndex(targetIndex, { origin: 'keyboard' });
      } else {
        this.activeDescendantManager.first({ origin: 'keyboard' });
      }
      return;
    }

    // otherwise activate the next option
    this.activeDescendantManager.next({ origin: 'keyboard' });
  }

  /**
   * Activate the previous option in the list if there is one.
   * @internal
   */
  activatePreviousOption(): void {
    if (this.state.disabled()) {
      return;
    }
    const options = this.sortedOptions();
    // if there are no options, do nothing
    if (options.length === 0) {
      return;
    }
    // if there is no active option, activate the selected option or the last enabled option
    if (this.activeDescendantManager.index() === -1) {
      const selectedOption = options.findIndex(
        option => this.isOptionSelected(option.value()) && !option.disabled(),
      );

      if (selectedOption !== -1) {
        const targetIndex = options[selectedOption].index() ?? selectedOption;
        this.activeDescendantManager.activateByIndex(targetIndex, { origin: 'keyboard' });
      } else {
        this.activeDescendantManager.last({ origin: 'keyboard' });
      }
      return;
    }
    // otherwise activate the previous option
    this.activeDescendantManager.previous({ origin: 'keyboard' });
  }

  /**
   * Register the dropdown portal with the combobox.
   * @param portal The dropdown portal.
   * @internal
   */
  registerPortal(portal: NgpComboboxPortal): void {
    this.portal.set(portal);
  }

  /**
   * Register the combobox input with the combobox.
   * @param input The combobox input.
   * @internal
   */
  registerInput(input: NgpComboboxInput): void {
    this.input.set(input);
  }

  /**
   * Register the combobox button with the combobox.
   * @param button The combobox button.
   * @internal
   */
  registerButton(button: NgpComboboxButton): void {
    this.button.set(button);
  }

  /**
   * Register the dropdown with the combobox.
   * @param dropdown The dropdown to register.
   * @internal
   */
  registerDropdown(dropdown: NgpComboboxDropdown): void {
    this.dropdown.set(dropdown);
  }

  /**
   * Unregister the dropdown from the combobox.
   * @param dropdown The dropdown to unregister.
   * @internal
   */
  unregisterDropdown(dropdown: NgpComboboxDropdown): void {
    // a newer dropdown may have replaced this one; keep it
    this.dropdown.update(registered => (registered === dropdown ? undefined : registered));
  }

  /**
   * Register the list with the combobox.
   * @param list The list to register.
   * @internal
   */
  registerList(list: NgpComboboxListState): void {
    this.registeredLists.update(lists => [...lists, list]);
  }

  /**
   * Unregister the list from the combobox.
   * @param list The list to unregister.
   * @internal
   */
  unregisterList(list: NgpComboboxListState): void {
    this.registeredLists.update(lists => lists.filter(registered => registered !== list));
  }

  /**
   * Register an option with the combobox.
   * @param option The option to register.
   * @internal
   */
  registerOption(option: NgpComboboxOption): void {
    this.options.update(options => [...options, option]);
  }

  /**
   * Unregister an option from the combobox.
   * @param option The option to unregister.
   * @internal
   */
  unregisterOption(option: NgpComboboxOption): void {
    this.options.update(options => options.filter(o => o !== option));
  }

  /**
   * Focus the combobox.
   * When an input element is present, it will be focused.
   * Otherwise, the combobox element itself will be focused.
   * This enables keyboard navigation for comboboxes without input elements.
   * @internal
   */
  focus(): void {
    if (this.input()) {
      this.input()?.focus();
    } else {
      this.elementRef.nativeElement.focus();
    }
  }

  /**
   * Handle keydown events for keyboard navigation and accessibility.
   * Supports:
   * - Arrow Down: Open dropdown or navigate to next option
   * - Arrow Up: Open dropdown or navigate to previous option
   * - Home: Navigate to first option
   * - End: Navigate to last option
   * - Enter: Select the currently active option
   * - Escape: Close the dropdown
   * @param event - The keyboard event
   * @internal
   */
  @HostListener('keydown', ['$event'])
  protected handleKeydown(event: KeyboardEvent): void {
    // a key pressed in the input, or in another field of the dropdown, belongs to that field,
    // except the list keys a single-line text field has no use for
    if (
      event.target === this.input()?.elementRef.nativeElement ||
      (event.target instanceof Element &&
        isFocusField(event.target) &&
        !leavesKeyToList(event) &&
        !!this.dropdown()?.elementRef.nativeElement.contains(event.target))
    ) {
      return;
    }

    if (this.handlesOwnKey(event)) {
      return;
    }

    switch (event.key) {
      case 'ArrowDown':
        if (this.open()) {
          this.activateNextOption();
        } else {
          this.openDropdown();
        }
        event.preventDefault();
        break;
      case 'ArrowUp':
        if (this.open()) {
          this.activatePreviousOption();
        } else {
          this.openDropdown({ activate: 'last' });
        }
        event.preventDefault();
        break;
      case 'Home':
        if (this.open()) {
          this.activeDescendantManager.first({ origin: 'keyboard' });
        }
        event.preventDefault();
        break;
      case 'End':
        if (this.open()) {
          this.activeDescendantManager.last({ origin: 'keyboard' });
        }
        event.preventDefault();
        break;
      case 'Enter':
        if (this.open()) {
          const activeId = this.activeDescendantManager.id();

          if (activeId) {
            const option = this.sortedOptions().find(opt => opt.id() === activeId);
            option?.select();
          }
        }
        event.preventDefault();
        break;
      case 'Escape':
        if (this.open()) {
          this.closeDropdown();
        }
        event.preventDefault();
        break;
      case ' ':
        if (!this.input()) {
          this.toggleDropdown();
          event.preventDefault();
        }
        break;
    }
  }

  /**
   * Whether the key was pressed on content beside the list in the dropdown, which handles its own
   * keys: anything other than one of this combobox's options, such as a button or a field. Such
   * keys reach the combobox only when the dropdown is rendered inside it. A single-line text field
   * still leaves the keys it has no use for to the combobox, as the combobox input does; a web
   * component keeps every key, since its events arrive with the host as their target. Without a
   * list the dropdown is the listbox, and every key pressed in it stays the combobox's.
   */
  private handlesOwnKey(event: KeyboardEvent): boolean {
    const { target } = event;
    const dropdown = this.dropdown()?.elementRef.nativeElement;

    return (
      !!this.list() &&
      target instanceof Element &&
      target !== dropdown &&
      !!dropdown?.contains(target) &&
      !this.options().some(option => option.elementRef.nativeElement.contains(target)) &&
      !leavesKeyToList(event)
    );
  }

  /**
   * Handle blur events to manage dropdown closing behavior.
   * The dropdown will remain open if focus moves to:
   * - The dropdown itself
   * - The combobox button
   * - The combobox input
   * Otherwise, the dropdown will be closed.
   * @param event - The focus event
   * @internal
   */
  @HostListener('blur', ['$event'])
  protected onBlur(event: FocusEvent): void {
    const relatedTarget = event.relatedTarget as HTMLElement;

    // if the blur was caused by focus moving to the dropdown, don't close
    if (relatedTarget && this.dropdown()?.elementRef.nativeElement.contains(relatedTarget)) {
      return;
    }

    // if the blur was caused by focus moving to the button, don't close
    if (relatedTarget && this.button()?.elementRef.nativeElement.contains(relatedTarget)) {
      return;
    }

    // if the blur was caused by focus moving to the input, don't close
    if (relatedTarget && this.input()?.elementRef.nativeElement === relatedTarget) {
      return;
    }

    this.closeDropdown();
  }

  private scrollTo(index: number): void {
    const scrollToOption = this.state.scrollToOption();

    if (scrollToOption) {
      scrollToOption(index);
      return;
    }

    const option = this.getOptionAtIndex(index);
    if (option) {
      option.scrollIntoView();
    }
  }

  /**
   * Report that the user typed in the input: the first option becomes active, and stays so as the
   * results arrive.
   * @internal
   */
  onSearchInput(): void {
    this.untickedLast = false;

    if (this.open() && !this.opening) {
      this.activeDescendantManager.first();
    }

    this.startOver = { index: this.activeDescendantManager.index() };
  }

  private updateActiveOption(isVirtualScroll: boolean, optionsChanged: boolean): void {
    const previousIndex = this.activeDescendantManager.index();

    if (isVirtualScroll && previousIndex === -1) {
      return;
    }

    // rows render after this, so until then they can still show the previous values
    this.rowsMayBeStale = optionsChanged;
    let expectedIndex = previousIndex;
    let needsScroll = false;
    const startOver = this.startOver?.index === previousIndex ? this.startOver : null;

    if (optionsChanged && startOver) {
      this.activeDescendantManager.first({ scroll: false });
      // the same option can have been scrolled away from, e.g. to load more options
      needsScroll = this.isActiveOptionReplaced(previousIndex);
    } else {
      needsScroll = this.restoreActiveOption();
      expectedIndex = this.activeDescendantManager.index();
    }

    this.activeDescendantManager.validate({ scroll: false });
    this.rowsMayBeStale = false;

    const index = this.activeDescendantManager.index();
    if (startOver) {
      startOver.index = index;
    }

    if (!isVirtualScroll && index !== -1 && (needsScroll || index !== expectedIndex)) {
      this.deferScrollTo(index);
    }
  }

  /** Whether the option that is now active is not the one that was at `previousIndex`. */
  private isActiveOptionReplaced(previousIndex: number): boolean {
    const index = this.activeDescendantManager.index();
    const values = this.state.allOptions();

    if (values && this.previousValues) {
      return (
        index < 0 ||
        previousIndex < 0 ||
        index >= values.length ||
        previousIndex >= this.previousValues.length ||
        !this.state.compareWith()(values[index], this.previousValues[previousIndex])
      );
    }

    return this.sortedOptions()[index] !== this.previousOptions[previousIndex];
  }

  /** Follows the active option to its new index. Returns whether it still has to be scrolled to. */
  private restoreActiveOption(): boolean {
    const index = this.activeDescendantManager.index();

    if (index < 0) {
      return false;
    }

    // virtual options are only known by value; rendered options keep their identity
    const values = this.state.allOptions();
    let nextIndex = -1;
    // the option the active one was rendered as, which tells the manager whether its origin was
    // recorded for it
    let previousOption: NgpComboboxOption | undefined;

    if (values && this.previousValues && index < this.previousValues.length) {
      const activeValue = this.previousValues[index];
      const compareWith = this.state.compareWith();
      // stay put while the value still matches, e.g. on a virtual scroll or with duplicates
      nextIndex =
        index < values.length && compareWith(values[index], activeValue)
          ? index
          : values.findIndex(value => compareWith(value, activeValue));
      previousOption = this.previousOptions.find(option =>
        compareWith(option.value(), activeValue),
      );
    } else if (!values && index < this.previousOptions.length) {
      previousOption = this.previousOptions[index];
      nextIndex = this.sortedOptions().indexOf(previousOption);
    }

    if (nextIndex !== -1 && nextIndex !== index) {
      // a virtual list may not render the option at its new index, so bring it into view then
      const indexed = this.options().some(option => option.index() !== undefined);
      const rendered = indexed
        ? this.options().some(option => option.index() === nextIndex)
        : nextIndex < this.sortedOptions().length;
      this.activeDescendantManager.reindex(nextIndex, {
        scroll: false,
        id: previousOption?.id(),
      });
      return !rendered;
    }

    return false;
  }

  /** Whether the row at this index still shows the option that was there before the values changed. */
  private isStaleRow(option: NgpComboboxOption, index: number): boolean {
    const values = this.rowsMayBeStale ? this.state.allOptions() : undefined;
    return !!values && !this.state.compareWith()(option.value(), values[index]);
  }

  private getOptionAtIndex(index: number): NgpComboboxOption | undefined {
    // a virtual list gives its options an index, and may not render the one at this index
    const options = this.options();

    return options.some(option => option.index() !== undefined)
      ? options.find(option => option.index() === index)
      : this.sortedOptions()[index];
  }

  private deferScrollTo(index: number): void {
    if (index === -1) {
      return;
    }

    afterNextRender(
      {
        write: () => {
          if (this.open() && this.activeDescendantManager.index() === index) {
            this.scrollTo(index);
          }
        },
      },
      { injector: this.injector },
    );
  }
}

/**
 * Where the combobox dropdown is placed relative to its trigger.
 * @deprecated Identical to `NgpPlacement` from `ng-primitives/portal` - use that instead.
 * Will be removed in a future major.
 */
export type NgpComboboxPlacement = NgpPlacement;

export interface NgpComboboxOpenOptions {
  /**
   * Which option to activate once the dropdown has opened and its options have registered.
   * A selected option always wins over this preference. Defaults to `'first'`.
   */
  readonly activate?: 'first' | 'last';
}

function isOption(value: any): value is NgpComboboxOption {
  return (
    value && typeof value === 'object' && 'value' in value && typeof value.value === 'function'
  );
}
