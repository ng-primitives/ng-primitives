import {
  afterNextRender,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  Signal,
  signal,
  untracked,
  WritableSignal,
} from '@angular/core';
import { activeDescendantManager } from 'ng-primitives/a11y';
import { ngpFormControl } from 'ng-primitives/form-field';
import { ngpInteractions } from 'ng-primitives/interactions';
import { domSort, injectElementRef, isFocusField } from 'ng-primitives/internal';
import { NgpPlacement } from 'ng-primitives/portal';
import type { NgpFlip, NgpOffset, NgpOverlay } from 'ng-primitives/portal';
import {
  attrBinding,
  controlled,
  createPrimitive,
  dataBinding,
  deprecatedSetter,
  emitter,
  listener,
  SetterOptions,
  StateInjectionOptions,
} from 'ng-primitives/state';
import { uniqueId } from 'ng-primitives/utils';
import { Observable } from 'rxjs';
import type { NgpSelectDropdownState } from '../select-dropdown/select-dropdown-state';
import type { NgpSelectInputState } from '../select-input/select-input-state';
import type { NgpSelectListState } from '../select-list/select-list-state';
import type { NgpSelectOptionState } from '../select-option/select-option-state';
import { NgpSelectPortalState } from '../select-portal/select-portal-state';

export interface NgpSelectOpenOptions {
  /**
   * Which option to activate once the dropdown has opened and its options have registered.
   * A selected option always wins over this preference. Defaults to `'first'`.
   */
  readonly activate?: 'first' | 'last';
}

export interface NgpSelectState<T> {
  /**
   * @internal Access the select element.
   */
  readonly elementRef: ElementRef<HTMLElement>;

  /** The unique id of the select. */
  readonly id: Signal<string>;

  /** The value of the select. */
  readonly value: WritableSignal<T | undefined>;

  /** Whether the select is multiple selection. */
  readonly multiple: Signal<boolean>;

  /**
   * Whether the select is disabled (its own disabled state or its form control's). Writing to it
   * sets only the select's own state, so a disabled form control still keeps it disabled.
   */
  readonly disabled: WritableSignal<boolean>;

  /** The comparator function used to compare options. */
  readonly compareWith: Signal<(a: T | undefined, b: T | undefined) => boolean>;

  /** The position of the dropdown. */
  readonly placement: Signal<NgpPlacement>;

  /** The container for the dropdown. */
  readonly container: WritableSignal<HTMLElement | string | null>;

  /** Whether the dropdown should flip when there is not enough space. Can be a boolean to enable/disable, or an object with padding and fallbackPlacements options. */
  readonly flip: Signal<NgpFlip>;

  /**
   * Define the offset of the select dropdown relative to the trigger.
   * Can be a number (applies to mainAxis) or an object with mainAxis, crossAxis, and alignmentAxis.
   */
  readonly offset: Signal<NgpOffset>;

  /** Whether the dropdown is modal. */
  readonly modal: Signal<boolean>;

  /**
   * A function that will scroll the active option into view. This can be overridden
   * for cases such as virtual scrolling where we cannot scroll the option directly because
   * it may not be rendered.
   */
  readonly scrollToOption: Signal<((index: number) => void) | undefined>;

  /**
   * Provide all the option values to the select. This is useful for virtual scrolling scenarios
   * where not all options are rendered in the DOM. This is not an alternative to adding the options
   * in the DOM, it is only to provide the select with the full list of options. This list should match
   * the order of the options as they would appear in the DOM.
   */
  readonly allOptions: Signal<T[] | undefined>;

  /**
   * Store the select portal.
   * @internal
   */
  readonly portal: WritableSignal<NgpSelectPortalState | undefined>;

  /**
   * Store the select dropdown.
   * @internal
   */
  readonly dropdown: WritableSignal<NgpSelectDropdownState | undefined>;

  /**
   * Store the select list, when a dedicated listbox wraps the options
   * (e.g. when the popup also contains a filter input).
   * @internal
   */
  readonly list: Signal<NgpSelectListState | undefined>;

  /**
   * Store the select options.
   * @internal
   */
  readonly options: WritableSignal<NgpSelectOptionState[]>;

  /**
   * Access the overlay
   * @internal
   */
  readonly overlay: Signal<NgpOverlay<void> | null | undefined>;

  /**
   * The open state of the select.
   * @internal
   */
  readonly open: Signal<boolean>;

  /**
   * The options sorted by their index or DOM position.
   * @internal
   */
  readonly sortedOptions: Signal<NgpSelectOptionState[]>;

  /**
   * The active key descendant manager.
   * @internal
   */
  readonly activeDescendantManager: ReturnType<typeof activeDescendantManager>;

  /**
   * Open the dropdown.
   * @internal
   */
  openDropdown(options?: NgpSelectOpenOptions): Promise<void>;

  /**
   * Close the dropdown.
   * @param options.immediate - Skip the hide delay, so the dropdown leaves the page (and a modal
   * one lifts `inert`) right away. The exit animation still runs.
   * @param options.focusTrigger - Move focus from the search input to the trigger first. Defaults
   * to true.
   * @internal
   */
  closeDropdown(options?: { immediate?: boolean; focusTrigger?: boolean }): void;

  /**
   * Handle the overlay being closed (e.g. via outside click or Escape).
   * Emits the openChange event and resets the active descendant.
   * @internal
   */
  onOverlayClose(): void;

  /**
   * Toggle the dropdown.
   * @internal
   */
  toggleDropdown(): Promise<void>;

  /**
   * Select an option.
   * @param index The index of the option to select.
   * @internal
   */
  selectOption(id: string): void;

  /**
   * Deselect an option.
   * @param option The option to deselect.
   * @internal
   */
  deselectOption(option: NgpSelectOptionState): void;

  /**
   * Toggle the selection of an option.
   * @param id The id of the option to toggle.
   * @internal
   */
  toggleOption(id: string): void;

  /**
   * Determine if an option is selected.
   * @param option The option to check.
   * @internal
   */
  isOptionSelected(option: T): boolean;

  /**
   * Activate the next option in the list if there is one.
   * If there is no option currently active, activate the selected option or the first option.
   * @internal
   */
  activateNextOption(): void;

  /**
   * Activate the previous option in the list if there is one.
   * @internal
   */
  activatePreviousOption(): void;

  /**
   * Register the dropdown portal with the select.
   * @param portal The dropdown portal.
   * @internal
   */
  registerPortal(portal: NgpSelectPortalState): void;

  /**
   * Register the dropdown with the select.
   * @param dropdown The dropdown to register.
   * @internal
   */
  registerDropdown(dropdown: NgpSelectDropdownState): void;

  /**
   * Register the input with the select.
   * @param input The input to register.
   * @internal
   */
  registerInput(input: NgpSelectInputState): void;

  /**
   * Unregister the input from the select.
   * @param input The input to unregister.
   * @internal
   */
  unregisterInput(input: NgpSelectInputState): void;

  /**
   * Report that the user typed in the input: the first option becomes active, and stays so as the
   * results arrive.
   * @internal
   */
  onSearchInput(): void;

  /**
   * Register the list with the select.
   * @param list The list to register.
   * @internal
   */
  registerList(list: NgpSelectListState): void;

  /**
   * Unregister the list from the select.
   * @param list The list to unregister.
   * @internal
   */
  unregisterList(list: NgpSelectListState): void;

  /**
   * Register an option with the select.
   * @param option The option to register.
   * @internal
   */
  registerOption(option: NgpSelectOptionState): void;

  /**
   * Unregister an option from the select.
   * @param option The option to unregister.
   * @internal
   */
  unregisterOption(option: NgpSelectOptionState): void;

  /**
   * Focus the select.
   * @internal
   */
  focus(): void;

  /**
   * Programmatically set the value of the select. Fires `onValueChange` and
   * emits on `valueChange` by default. Pass `{ emit: false }` for cases like
   * form `writeValue` where the internal state should sync without notifying.
   */
  setValue(value: T | undefined, options?: SetterOptions): void;

  /**
   * Programmatically set the disabled state of the select. Used by the form
   * `setDisabledState` integration.
   */
  setDisabled(disabled: boolean): void;

  /**
   * Set the container in which the dropdown should be attached. Takes effect the
   * next time the dropdown is opened; it does not move a dropdown that is already
   * open.
   * @param container - The new container
   */
  setContainer(container: HTMLElement | string | null): void;

  /**
   * Observable that emits whenever the value changes.
   */
  readonly valueChange: Observable<T | undefined>;
}

export interface NgpSelectProps<T> {
  /** The unique id of the select. */
  readonly id?: Signal<string>;

  /** The value of the select. */
  readonly value?: Signal<T | undefined>;

  /** Event emitted when the value changes. */
  readonly onValueChange?: (value: T) => void;

  /** Whether the select is multiple selection. */
  readonly multiple?: Signal<boolean>;

  /** Whether the select is disabled. */
  readonly disabled?: Signal<boolean>;

  /** Emit when the dropdown open state changes. */
  readonly onOpenChange?: (open: boolean) => void;

  /** The comparator function used to compare options. */
  readonly compareWith?: Signal<(a: T | undefined, b: T | undefined) => boolean>;

  /** The position of the dropdown. */
  readonly placement?: Signal<NgpPlacement>;

  /** The container for the dropdown. */
  readonly container?: Signal<HTMLElement | string | null>;

  /** Whether the dropdown should flip when there is not enough space. Can be a boolean to enable/disable, or an object with padding and fallbackPlacements options. */
  readonly flip?: Signal<NgpFlip>;

  /**
   * Define the offset of the select dropdown relative to the trigger.
   * Can be a number (applies to mainAxis) or an object with mainAxis, crossAxis, and alignmentAxis.
   */
  readonly offset?: Signal<NgpOffset>;

  /** Whether the dropdown is modal: the rest of the page is `inert` while it is open. */
  readonly modal?: Signal<boolean>;

  /**
   * A function that will scroll the active option into view. This can be overridden
   * for cases such as virtual scrolling where we cannot scroll the option directly because
   * it may not be rendered.
   */
  readonly scrollToOption?: Signal<((index: number) => void) | undefined>;

  /**
   * Provide all the option values to the select. This is useful for virtual scrolling scenarios
   * where not all options are rendered in the DOM. This is not an alternative to adding the options
   * in the DOM, it is only to provide the select with the full list of options. This list should match
   * the order of the options as they would appear in the DOM.
   */
  readonly allOptions?: Signal<T[] | undefined>;
}

export const [NgpSelectStateToken, ngpSelect, _injectSelectState, provideSelectState] =
  createPrimitive(
    'NgpSelect',
    <T>({
      id = signal(uniqueId('ngp-select')),
      value: _value = signal<T | undefined>(undefined),
      multiple = signal(false),
      disabled: _disabled = signal(false),
      compareWith = signal<(a: T | undefined, b: T | undefined) => boolean>(Object.is),
      placement = signal<NgpPlacement>('bottom'),
      container: _container,
      flip = signal<NgpFlip>(true),
      offset = signal<NgpOffset>(0),
      modal = signal(false),
      scrollToOption = signal<((index: number) => void) | undefined>(undefined),
      allOptions = signal<T[] | undefined>(undefined),
      onValueChange,
      onOpenChange,
    }: NgpSelectProps<T>): NgpSelectState<T> => {
      const elementRef = injectElementRef<HTMLElement>();
      const injector = inject(Injector);
      const value = controlled(_value);
      const disabledInput = controlled(_disabled, false);
      const container = controlled(_container, 'body');
      const valueChangeEmitter = emitter<T | undefined>();

      function setValue(newValue: T | undefined, options?: SetterOptions): void {
        value.set(newValue);
        if (options?.emit !== false) {
          onValueChange?.(newValue as T);
          valueChangeEmitter.emit(newValue);
        }
      }

      function setDisabled(isDisabled: boolean): void {
        disabledInput.set(isDisabled);
      }

      function setContainer(newContainer: HTMLElement | string | null): void {
        container.set(newContainer);
      }

      // A form control can be disabled without telling the select (a value accessor with no
      // setDisabledState), so the status is part of the one state every reader below uses.
      const status = ngpFormControl({ id, disabled: disabledInput });
      const disabled = computed(() => status().disabled ?? false);

      ngpInteractions({
        focus: true,
        focusWithin: true,
        hover: true,
        press: true,
        disabled,
      });

      // Whether the last open was reported and not yet taken back or closed.
      let announcedOpen = false;
      const destroyRef = inject(DestroyRef);

      const portal = signal<NgpSelectPortalState | undefined>(undefined);
      const dropdown = signal<NgpSelectDropdownState | undefined>(undefined);
      const input = signal<NgpSelectInputState | undefined>(undefined);
      const list = signal<NgpSelectListState | undefined>(undefined);
      const options = signal<NgpSelectOptionState[]>([]);

      const overlay = computed(() => portal()?.overlay());
      const open = computed(() => overlay()?.isOpen() ?? false);
      const expanded = computed(() => open() && !overlay()?.isClosing());

      const sortedOptions = computed(() =>
        domSort(
          options(),
          option => option.elementRef.nativeElement,
          option => option.index?.(),
        ),
      );

      const activeDescendantManagerInstance = activeDescendantManager({
        // we must wrap the signal in a computed to ensure it is not used before it is defined
        disabled: computed(() => disabled()),
        wrap: signal(true),
        count: computed(() => allOptions()?.length ?? options().length),
        getItemId: index => getOptionAtIndex(index)?.id(),
        isItemDisabled: index => {
          const option = getOptionAtIndex(index);
          return !!option?.disabled() && !isStaleRow(option, index);
        },
        scrollIntoView: index => {
          const isPositioned = portal()?.overlay()?.isPositioned() ?? false;

          if (!isPositioned || index === -1) {
            return;
          }

          scrollTo(index);
        },
      });

      // The manager tracks the active option by index, so keep the lists it was last set on:
      // an option added or removed before the active one would otherwise shift it.
      let previousOptions: NgpSelectOptionState[] = [];
      let previousValues: T[] | undefined;

      // Set while the first option is the active one whatever the options become, instead of
      // following the active option. It ends once the active index is no longer `index`.
      let startOver: { index: number } | null = null;

      // Whether the dropdown is opening and has not chosen its active option yet.
      let opening = false;

      // Whether the values changed before the rows of a virtual list were rendered for them.
      let rowsMayBeStale = false;

      // Whether there was a value the last time the options were handled.
      let hadValue = false;

      // Set when the user unticks the last option, which empties the value without clearing it,
      // until the value is empty: the select can be disabled in between.
      let untickedLast = false;

      // With a single value, an array is itself a value.
      const hasValue = computed(() => {
        const current = value();
        return multiple() && Array.isArray(current)
          ? current.length > 0
          : current !== undefined && current !== null;
      });

      // When the options change while open, follow the active option to its new index and
      // revalidate. Keep a cleared (-1) index during virtual scrolling (only rendered rows changed),
      // and defer scrolling until after the new rows render.
      effect(() => {
        const currentOptions = sortedOptions();
        const currentValues = allOptions();
        const currentHasValue = hasValue();

        // the manager ignores activation while disabled, so keep the snapshot until re-enabled
        if (disabled()) {
          return;
        }

        if (open()) {
          const isVirtualScroll = currentValues !== undefined && currentValues === previousValues;
          const optionsChanged =
            !isVirtualScroll &&
            (currentOptions !== previousOptions || currentValues !== previousValues);
          const cleared = hadValue && !currentHasValue && !untickedLast && !opening;

          untracked(() => {
            if (cleared) {
              startOver = { index: activeDescendantManagerInstance.index() };
            }

            // a value that was only set or unticked leaves the active option alone
            if (cleared || optionsChanged || currentHasValue === hadValue) {
              updateActiveOption(isVirtualScroll && !cleared, optionsChanged || cleared);
            }

            // the list can have been scrolled away from an option that was already active
            if (cleared) {
              deferScrollTo(activeDescendantManagerInstance.index());
            }
          });
        }

        if (currentHasValue !== hadValue) {
          untickedLast = false;
        }
        hadValue = currentHasValue;

        previousOptions = currentOptions;
        previousValues = currentValues;
      });

      // Moving to another option ends the search, even when the user comes back to the same one.
      effect(() => {
        const index = activeDescendantManagerInstance.index();

        if (!opening && startOver?.index !== index) {
          startOver = null;
        }
      });

      /** Whether the row at this index still shows the option that was there before the values changed. */
      function isStaleRow(option: NgpSelectOptionState, index: number): boolean {
        const values = rowsMayBeStale ? allOptions() : undefined;
        return !!values && !compareWith()(option.value(), values[index]);
      }

      /**
       * Report that the user typed in the input: the first option becomes active, and stays so as
       * the results arrive.
       * @internal
       */
      function onSearchInput(): void {
        untickedLast = false;

        if (open() && !opening) {
          activeDescendantManagerInstance.first();
        }

        startOver = { index: activeDescendantManagerInstance.index() };
      }

      function updateActiveOption(isVirtualScroll: boolean, optionsChanged: boolean): void {
        const previousIndex = activeDescendantManagerInstance.index();

        if (isVirtualScroll && previousIndex === -1) {
          return;
        }

        // rows render after this, so until then they can still show the previous values
        rowsMayBeStale = optionsChanged;
        let expectedIndex = previousIndex;
        let needsScroll = false;
        const activeStartOver = startOver?.index === previousIndex ? startOver : null;

        if (optionsChanged && activeStartOver) {
          activeDescendantManagerInstance.first({ scroll: false });
          // the same option can have been scrolled away from, e.g. to load more options
          needsScroll = isActiveOptionReplaced(previousIndex);
        } else {
          needsScroll = restoreActiveOption();
          expectedIndex = activeDescendantManagerInstance.index();
        }

        activeDescendantManagerInstance.validate({ scroll: false });
        rowsMayBeStale = false;

        const index = activeDescendantManagerInstance.index();
        if (activeStartOver) {
          activeStartOver.index = index;
        }

        if (!isVirtualScroll && index !== -1 && (needsScroll || index !== expectedIndex)) {
          deferScrollTo(index);
        }
      }

      /** Whether the option that is now active is not the one that was at `previousIndex`. */
      function isActiveOptionReplaced(previousIndex: number): boolean {
        const index = activeDescendantManagerInstance.index();
        const values = allOptions();

        if (values && previousValues) {
          return (
            index < 0 ||
            previousIndex < 0 ||
            index >= values.length ||
            previousIndex >= previousValues.length ||
            !compareWith()(values[index], previousValues[previousIndex])
          );
        }

        return sortedOptions()[index] !== previousOptions[previousIndex];
      }

      /** Follows the active option to its new index. Returns whether it still has to be scrolled to. */
      function restoreActiveOption(): boolean {
        const index = activeDescendantManagerInstance.index();

        if (index < 0) {
          return false;
        }

        // virtual options are only known by value; rendered options keep their identity
        const values = allOptions();
        let nextIndex = -1;
        // the option the active one was rendered as, which tells the manager whether its origin
        // was recorded for it
        let previousOption: NgpSelectOptionState | undefined;

        if (values && previousValues && index < previousValues.length) {
          const activeValue = previousValues[index];
          // stay put while the value still matches, e.g. on a virtual scroll or with duplicates
          nextIndex =
            index < values.length && compareWith()(values[index], activeValue)
              ? index
              : values.findIndex(value => compareWith()(value, activeValue));
          previousOption = previousOptions.find(option =>
            compareWith()(option.value(), activeValue),
          );
        } else if (!values && index < previousOptions.length) {
          previousOption = previousOptions[index];
          nextIndex = sortedOptions().indexOf(previousOption);
        }

        if (nextIndex !== -1 && nextIndex !== index) {
          // a virtual list may not render the option at its new index, so bring it into view then
          const indexed = options().some(option => option.index?.() !== undefined);
          const rendered = indexed
            ? options().some(option => option.index?.() === nextIndex)
            : nextIndex < sortedOptions().length;
          activeDescendantManagerInstance.reindex(nextIndex, {
            scroll: false,
            id: previousOption?.id(),
          });
          return !rendered;
        }

        return false;
      }

      // While an ngpSelectInput is registered it is the combobox, so the host
      // drops the role and the ARIA state that belongs to it.
      function unlessInputIsCombobox<V>(value: () => V): () => V | undefined {
        return () => (input() ? undefined : value());
      }

      // Host bindings
      attrBinding(
        elementRef,
        'role',
        unlessInputIsCombobox(() => 'combobox'),
      );
      attrBinding(elementRef, 'aria-expanded', unlessInputIsCombobox(expanded));
      attrBinding(elementRef, 'aria-disabled', unlessInputIsCombobox(disabled));
      attrBinding(
        elementRef,
        'aria-controls',
        unlessInputIsCombobox(() => (open() ? (list()?.id() ?? dropdown()?.id()) : undefined)),
      );
      attrBinding(
        elementRef,
        'aria-activedescendant',
        unlessInputIsCombobox(() => (open() ? activeDescendantManagerInstance.id() : undefined)),
      );
      attrBinding(elementRef, 'tabindex', () => {
        if (input() || disabled()) return -1;
        return 0;
      });
      // `id` and `data-disabled` are bound by `ngpFormControl` from the same id and disabled state.
      dataBinding(elementRef, 'data-open', () => (open() ? '' : null));
      dataBinding(elementRef, 'data-multiple', () => (multiple() ? '' : null));

      // Event listeners
      listener(elementRef, 'click', onClick);
      listener(elementRef, 'keydown', handleKeydown);
      listener(elementRef, 'blur', onBlur);

      function onClick(event: MouseEvent): void {
        // a click in the dropdown (the input included) belongs to the dropdown. it only reaches
        // us when the dropdown is rendered into a container inside the select element.
        if (
          event.target === input()?.elementRef.nativeElement ||
          dropdown()?.elementRef.nativeElement.contains(event.target as Node)
        ) {
          return;
        }

        void toggleDropdown();
      }

      /**
       * Open the dropdown.
       * @internal
       */
      async function openDropdown(options?: NgpSelectOpenOptions): Promise<void> {
        if (disabled() || open()) {
          return;
        }

        if (!portal()?.canShow()) {
          return;
        }

        startOver = null;
        opening = true;
        untickedLast = false;

        if (!announcedOpen) {
          announcedOpen = true;
          onOpenChange?.(true);
        }
        await portal()?.show();
        opening = false;

        if (!open()) {
          // The open was cancelled before the dropdown mounted, so nothing closes to report it.
          // The report stands when another open has taken its place.
          const replaced = overlay()?.isOpenPending() ?? false;
          if (announcedOpen && !replaced && !destroyRef.destroyed) {
            announcedOpen = false;
            onOpenChange?.(false);
          }
          return;
        }

        input()?.focus();

        activateOnOpen(options);

        // point it at the option that is now active
        if (startOver) {
          (startOver as { index: number }).index = activeDescendantManagerInstance.index();
        }

        // the options that registered while opening are the ones it chose from, not a change
        previousOptions = sortedOptions();
        previousValues = allOptions();
      }

      function activateOnOpen(options?: NgpSelectOpenOptions): void {
        let selectedOptionIdx = -1;

        // if we have been provided with allOptions, we need to find the selected option(s) from that list
        if (allOptions()) {
          selectedOptionIdx = allOptions()!.findIndex(option => isOptionSelected(option));
        }

        // if we don't have allOptions, find the selected option(s) from the registered options
        if (selectedOptionIdx === -1) {
          // if there is a selected option(s), set the active descendant to the first selected option
          selectedOptionIdx = sortedOptions().findIndex(option => isOptionSelected(option.value()));
        }

        // if after checking there is a selected option, set the active descendant to the first option
        if (selectedOptionIdx !== -1) {
          // scroll to and activate the selected option
          scrollTo(selectedOptionIdx);
          activeDescendantManagerInstance.activateByIndex(selectedOptionIdx);
          return;
        }

        // handled here, not by the caller, because options only register after the portal resolves
        if (options?.activate === 'last') {
          // reset so the index stays -1, not 0, when there is nothing to activate
          activeDescendantManagerInstance.reset();
          activeDescendantManagerInstance.last();

          const activeIndex = activeDescendantManagerInstance.index();

          // the manager's own scroll is skipped until the overlay is positioned
          if (activeIndex !== -1) {
            scrollTo(activeIndex);
          }

          return;
        }

        // No option was chosen, so a filter reset as the dropdown opens still starts from the first.
        const opening = { index: -1 };
        startOver ??= opening;
        afterNextRender(
          () => {
            if (startOver === opening) {
              startOver = null;
            }
          },
          { injector },
        );

        activeDescendantManagerInstance.first();
      }

      /**
       * Close the dropdown.
       * @internal
       */
      function closeDropdown({
        immediate,
        focusTrigger = true,
      }: { immediate?: boolean; focusTrigger?: boolean } = {}): void {
        if (!open()) {
          return;
        }

        // the search input is about to be removed, so don't let focus fall back to the body
        if (focusTrigger && document.activeElement === input()?.elementRef.nativeElement) {
          focus();
        }

        portal()?.hide({ immediate });
      }

      /**
       * Handle the overlay being closed (whether via imperative closeDropdown(),
       * outside click, or Escape). Emits openChange(false) and resets the active
       * descendant. Wired in from select-portal-state.ts via the overlay onClose
       * config — this is the single source of truth for the close-side emit so
       * external close paths (outside click, Escape) also fire openChange.
       * @internal
       */
      function onOverlayClose(): void {
        announcedOpen = false;
        onOpenChange?.(false);
        activeDescendantManagerInstance.reset();
      }

      /**
       * Toggle the dropdown.
       * @internal
       */
      async function toggleDropdown(): Promise<void> {
        if (open()) {
          closeDropdown();
        } else {
          await openDropdown();
        }
      }

      /**
       * Select an option.
       * @param index The index of the option to select.
       * @internal
       */
      function selectOption(id: string): void {
        if (disabled()) {
          return;
        }

        const option = sortedOptions().find(opt => opt.id() === id);

        if (!option) {
          setValue(undefined, { emit: false });
          closeDropdown();
          return;
        }

        const optionValue = option.value();

        // If the option has no associated value, treat it as non-selectable.
        if (optionValue === undefined) {
          return;
        }

        if (multiple()) {
          // if the option is already selected, do nothing
          if (isOptionSelected(optionValue)) {
            return;
          }

          const newValue = [...((value() ?? []) as T[]), optionValue as T];

          // add the option to the value
          setValue(newValue as T | undefined);
        } else {
          setValue(optionValue as T | undefined);

          // close the dropdown on single selection
          closeDropdown();
        }
      }

      /**
       * Deselect an option.
       * @param option The option to deselect.
       * @internal
       */
      function deselectOption(option: NgpSelectOptionState): void {
        const optionValue = option.value();

        // Options without values cannot be deselected (and should never be selected).
        if (optionValue === undefined) {
          return;
        }

        // if the select is disabled or the option is not selected, do nothing
        // if the select is single selection, we don't allow deselecting
        if (disabled() || !isOptionSelected(optionValue) || !multiple()) {
          return;
        }

        const values = (value() as T[]) ?? [];

        const newValue = values.filter(v => !compareWith()(v, optionValue as T));

        untickedLast = newValue.length === 0;

        // remove the option from the value
        setValue(newValue as T | undefined);
      }

      /**
       * Toggle the selection of an option.
       * @param id The id of the option to toggle.
       * @internal
       */
      function toggleOption(id: string): void {
        if (disabled()) {
          return;
        }

        const option = sortedOptions().find(opt => opt.id() === id);

        if (!option) {
          return;
        }

        const optionValue = option.value();

        // Options without values cannot be toggled.
        if (optionValue === undefined) {
          return;
        }

        // if the state is single selection, we don't allow toggling
        if (!multiple()) {
          // always select the option in single selection mode even if it is already selected so that we update the input
          selectOption(id);
          return;
        }

        // otherwise toggle the option
        if (isOptionSelected(optionValue)) {
          deselectOption(option);
        } else {
          selectOption(id);
        }
      }

      /**
       * Determine if an option is selected.
       * @param option The option to check.
       * @internal
       */
      function isOptionSelected(option: T): boolean {
        if (disabled()) {
          return false;
        }

        const currentValue = value();

        // Only treat `undefined` as "no selection" (allow '', 0, false).
        if (currentValue === undefined) {
          return false;
        }

        if (multiple()) {
          return Array.isArray(currentValue) && currentValue.some(v => compareWith()(option, v));
        }

        return compareWith()(option, currentValue as T);
      }

      /**
       * Activate the next option in the list if there is one.
       * If there is no option currently active, activate the selected option or the first option.
       * @internal
       */
      function activateNextOption(): void {
        if (disabled()) {
          return;
        }

        const currentOptions = sortedOptions();

        // if there are no options, do nothing
        if (currentOptions.length === 0) {
          return;
        }

        // if there is no active option, activate the selected option or the first enabled option
        if (activeDescendantManagerInstance.index() === -1) {
          const selectedOption = currentOptions.findIndex(
            option => isOptionSelected(option.value()) && !option.disabled(),
          );

          if (selectedOption !== -1) {
            const targetIndex = currentOptions[selectedOption].index() ?? selectedOption;
            activeDescendantManagerInstance.activateByIndex(targetIndex, { origin: 'keyboard' });
          } else {
            activeDescendantManagerInstance.first({ origin: 'keyboard' });
          }
          return;
        }

        // otherwise activate the next option
        activeDescendantManagerInstance.next({ origin: 'keyboard' });
      }

      /**
       * Activate the previous option in the list if there is one.
       * @internal
       */
      function activatePreviousOption(): void {
        if (disabled()) {
          return;
        }
        const currentOptions = sortedOptions();
        // if there are no options, do nothing
        if (currentOptions.length === 0) {
          return;
        }
        // if there is no active option, activate the selected option or the last enabled option
        if (activeDescendantManagerInstance.index() === -1) {
          const selectedOption = currentOptions.findIndex(
            option => isOptionSelected(option.value()) && !option.disabled(),
          );

          if (selectedOption !== -1) {
            const targetIndex = currentOptions[selectedOption].index() ?? selectedOption;
            activeDescendantManagerInstance.activateByIndex(targetIndex, { origin: 'keyboard' });
          } else {
            activeDescendantManagerInstance.last({ origin: 'keyboard' });
          }
          return;
        }
        // otherwise activate the previous option
        activeDescendantManagerInstance.previous({ origin: 'keyboard' });
      }

      /**
       * Register the dropdown portal with the select.
       * @param portal The dropdown portal.
       * @internal
       */
      function registerPortal(portalInstance: NgpSelectPortalState): void {
        portal.set(portalInstance);
      }

      /**
       * Register the dropdown with the select.
       * @param dropdown The dropdown to register.
       * @internal
       */
      function registerDropdown(dropdownInstance: NgpSelectDropdownState): void {
        dropdown.set(dropdownInstance);
      }

      /**
       * Register the input with the select.
       * @param inputInstance The input to register.
       * @internal
       */
      function registerInput(inputInstance: NgpSelectInputState): void {
        input.set(inputInstance);
      }

      /**
       * Unregister the input from the select.
       * @param inputInstance The input to unregister.
       * @internal
       */
      function unregisterInput(inputInstance: NgpSelectInputState): void {
        if (input() === inputInstance) {
          input.set(undefined);
        }
      }

      /**
       * Register the list with the select.
       * @param listInstance The list to register.
       * @internal
       */
      function registerList(listInstance: NgpSelectListState): void {
        list.set(listInstance);
      }

      /**
       * Unregister the list from the select.
       * @param listInstance The list to unregister.
       * @internal
       */
      function unregisterList(listInstance: NgpSelectListState): void {
        if (list() === listInstance) {
          list.set(undefined);
        }
      }

      /**
       * Register an option with the select.
       * @param option The option to register.
       * @internal
       */
      function registerOption(option: NgpSelectOptionState): void {
        options.update(current => [...current, option]);
      }

      /**
       * Unregister an option from the select.
       * @param option The option to unregister.
       * @internal
       */
      function unregisterOption(option: NgpSelectOptionState): void {
        options.update(current => current.filter(o => o !== option));
      }

      /**
       * Focus the select.
       * @internal
       */
      function focus(): void {
        elementRef.nativeElement.focus();
      }

      /** Handle keydown events for accessibility. */
      function handleKeydown(event: KeyboardEvent): void {
        // a key pressed in the input, or in another field of the dropdown, belongs to that field.
        // it only bubbles here when the dropdown is rendered into a container inside the select.
        if (
          event.target === input()?.elementRef.nativeElement ||
          (event.target instanceof Element &&
            isFocusField(event.target) &&
            !!dropdown()?.elementRef.nativeElement.contains(event.target))
        ) {
          return;
        }

        switch (event.key) {
          case 'ArrowDown':
            if (open()) {
              activateNextOption();
            } else {
              void openDropdown();
            }
            event.preventDefault();
            break;
          case 'ArrowUp':
            if (open()) {
              activatePreviousOption();
            } else {
              void openDropdown({ activate: 'last' });
            }
            event.preventDefault();
            break;
          case 'Home':
            if (open()) {
              activeDescendantManagerInstance.first({ origin: 'keyboard' });
            }
            event.preventDefault();
            break;
          case 'End':
            if (open()) {
              activeDescendantManagerInstance.last({ origin: 'keyboard' });
            }
            event.preventDefault();
            break;
          case 'Enter':
            if (open()) {
              const activeId = activeDescendantManagerInstance.id();

              if (activeId) {
                const option = sortedOptions().find(opt => opt.id() === activeId);
                option?.select();
              }
            } else {
              void openDropdown();
            }
            event.preventDefault();
            break;
          case ' ':
            void toggleDropdown();
            event.preventDefault();
            break;
          case 'Tab':
            // close right away, so a modal dropdown lifts `inert` from the page before the
            // browser picks where focus goes next
            closeDropdown({ immediate: true });
            break;
        }
      }

      function onBlur(event: FocusEvent): void {
        const relatedTarget = event.relatedTarget as HTMLElement;

        // if the blur was caused by focus moving to the dropdown, don't close
        if (relatedTarget && dropdown()?.elementRef.nativeElement.contains(relatedTarget)) {
          return;
        }

        // if the blur was caused by focus moving to the input, don't close. opening the
        // dropdown moves focus from the trigger to the input, which blurs the trigger.
        if (relatedTarget === input()?.elementRef.nativeElement) {
          return;
        }

        closeDropdown();
        event.preventDefault();
      }

      function scrollTo(index: number): void {
        const customScrollToOption = scrollToOption();

        if (customScrollToOption) {
          customScrollToOption(index);
          return;
        }
        const option = getOptionAtIndex(index);
        if (option) {
          option.scrollIntoView();
        }
      }

      function deferScrollTo(index: number): void {
        if (index === -1) {
          return;
        }

        afterNextRender(
          {
            write: () => {
              if (open() && activeDescendantManagerInstance.index() === index) {
                scrollTo(index);
              }
            },
          },
          { injector },
        );
      }

      function getOptionAtIndex(index: number): NgpSelectOptionState | undefined {
        // a virtual list gives its options an index, and may not render the one at this index
        return options().some(option => option.index?.() !== undefined)
          ? options().find(option => option.index?.() === index)
          : sortedOptions()[index];
      }

      return {
        elementRef,
        id,
        value: deprecatedSetter(value, 'setValue', v => setValue(v)),
        multiple,
        disabled: deprecatedSetter(disabled, 'setDisabled', setDisabled),
        compareWith,
        placement,
        container: deprecatedSetter(container, 'setContainer', setContainer),
        flip,
        offset,
        modal,
        scrollToOption,
        allOptions,
        portal,
        dropdown,
        list: list.asReadonly(),
        options,
        overlay,
        open,
        sortedOptions,
        activeDescendantManager: activeDescendantManagerInstance,
        openDropdown,
        closeDropdown,
        onOverlayClose,
        toggleDropdown,
        selectOption,
        deselectOption,
        toggleOption,
        isOptionSelected,
        activateNextOption,
        activatePreviousOption,
        setValue,
        setDisabled,
        setContainer,
        valueChange: valueChangeEmitter.asObservable(),
        registerPortal,
        registerDropdown,
        registerInput,
        unregisterInput,
        onSearchInput,
        registerList,
        unregisterList,
        registerOption,
        unregisterOption,
        focus,
      } satisfies NgpSelectState<T>;
    },
  );

export function injectSelectState<T>(options?: StateInjectionOptions): Signal<NgpSelectState<T>> {
  return _injectSelectState(options) as Signal<NgpSelectState<T>>;
}
