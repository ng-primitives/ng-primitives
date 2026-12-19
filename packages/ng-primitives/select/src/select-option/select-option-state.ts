import { computed, ElementRef, Signal, signal } from '@angular/core';
import { ngpInteractions } from 'ng-primitives/interactions';
import { injectElementRef, scrollIntoViewIfNeeded } from 'ng-primitives/internal';
import {
  attrBinding,
  createPrimitive,
  dataBinding,
  listener,
  onDestroy,
  StateInjectionOptions,
} from 'ng-primitives/state';
import { uniqueId } from 'ng-primitives/utils';
import { injectSelectState } from '../select/select-state';

export interface NgpSelectOptionState {
  /**
   * @internal Access the element reference.
   */
  readonly elementRef: ElementRef<HTMLElement>;

  /** The id of the option. */
  readonly id: Signal<string>;

  /** The value of the option. */
  readonly value: Signal<any>;

  /** Whether the option is disabled (its own disabled state or the select's). */
  readonly disabled: Signal<boolean>;

  /** The index of the option in the list. */
  readonly index: Signal<number | undefined>;

  /**
   * Whether this option is the active descendant.
   * @internal
   */
  readonly active: Signal<boolean>;

  /**
   * Whether this option is selected.
   * @internal
   */
  readonly selected: Signal<boolean>;

  /**
   * Select the option.
   * @internal
   */
  select(): void;

  /**
   * Scroll the option into view.
   * @internal
   */
  scrollIntoView(): void;

  /**
   * Activate on pointer enter.
   * @internal
   */
  activateOnPointerEnter(): void;

  /**
   * Deactivate on pointer leave.
   * @internal
   */
  deactivateOnPointerLeave(): void;

  /**
   * Emit activated event.
   * @internal
   */
  emitActivated(): void;
}

export interface NgpSelectOptionProps {
  /** The id of the option. */
  readonly id?: Signal<string>;

  /** The value of the option. */
  readonly value?: Signal<any>;

  /** The disabled state of the option. */
  readonly disabled?: Signal<boolean>;

  /** The index of the option in the list. */
  readonly index?: Signal<number | undefined>;

  /** Callback when option is activated. */
  readonly onActivated?: () => void;
}

export const [
  NgpSelectOptionStateToken,
  ngpSelectOption,
  _injectSelectOptionState,
  provideSelectOptionState,
] = createPrimitive(
  'NgpSelectOption',
  ({
    id = signal(uniqueId('ngp-select-option')),
    value = signal<any>(undefined),
    disabled: _disabled = signal(false),
    index = signal<number | undefined>(undefined),
    onActivated,
  }: NgpSelectOptionProps) => {
    const elementRef = injectElementRef<HTMLElement>();
    const selectState = injectSelectState();

    const disabled = computed(() => _disabled() || selectState().disabled());

    ngpInteractions({
      hover: true,
      press: true,
      disabled,
    });
    // Computed states
    const active = computed(() => {
      const idx = index();

      if (idx !== undefined) {
        return selectState().activeDescendantManager.index() === idx;
      }

      return selectState().activeDescendantManager.id() === id();
    });

    // options never take DOM focus, so the keyboard ring follows how the option became active
    const focusVisible = computed(
      () => active() && selectState().activeDescendantManager.origin() === 'keyboard',
    );

    const selected = computed(() => {
      const val = value();
      const stateValue = selectState().value();

      if (val === undefined) {
        return false;
      }

      if (selectState().multiple()) {
        return (
          Array.isArray(stateValue) && stateValue.some(v => selectState().compareWith()(val, v))
        );
      }

      if (stateValue === undefined) {
        return false;
      }

      return selectState().compareWith()(val, stateValue);
    });

    // Host bindings
    attrBinding(elementRef, 'role', 'option');
    attrBinding(elementRef, 'tabindex', -1);
    attrBinding(elementRef, 'id', id);
    attrBinding(elementRef, 'aria-selected', () => (selected() ? 'true' : undefined));
    attrBinding(elementRef, 'aria-disabled', disabled);
    dataBinding(elementRef, 'data-selected', () => (selected() ? '' : null));
    dataBinding(elementRef, 'data-active', () => (active() ? '' : null));
    dataBinding(elementRef, 'data-focus-visible', () => (focusVisible() ? '' : null));
    dataBinding(elementRef, 'data-disabled', () => (disabled() ? '' : null));

    // Event listeners
    listener(elementRef, 'click', () => select());
    listener(elementRef, 'pointerenter', () => activateOnPointerEnter());
    listener(elementRef, 'pointerleave', () => deactivateOnPointerLeave());

    // Methods
    function select(): void {
      if (disabled()) {
        return;
      }

      onActivated?.();
      selectState().toggleOption(id());
    }

    function scrollIntoView(): void {
      scrollIntoViewIfNeeded(elementRef.nativeElement);
    }

    function activateOnPointerEnter(): void {
      const idx = index();

      if (idx !== undefined) {
        selectState().activeDescendantManager.activateByIndex(idx, {
          scroll: false,
          origin: 'pointer',
        });
        return;
      }

      selectState().activeDescendantManager.activateById(id(), {
        scroll: false,
        origin: 'pointer',
      });
    }

    function deactivateOnPointerLeave(): void {
      if (selectState().activeDescendantManager.id() === id()) {
        selectState().activeDescendantManager.reset({ origin: 'pointer' });
      }
    }

    const state = {
      elementRef,
      id,
      value,
      disabled,
      index,
      active,
      selected,
      select,
      scrollIntoView,
      activateOnPointerEnter,
      deactivateOnPointerLeave,
      emitActivated: () => onActivated?.(),
    } satisfies NgpSelectOptionState;

    selectState().registerOption(state);

    onDestroy(() => {
      selectState().unregisterOption(state);
    });

    return state;
  },
);

export function injectSelectOptionState(
  options?: StateInjectionOptions,
): Signal<NgpSelectOptionState> {
  return _injectSelectOptionState(options) as Signal<NgpSelectOptionState>;
}
