import { computed, Signal, signal } from '@angular/core';
import { createTypeahead } from 'ng-primitives/internal';
import { controlled } from 'ng-primitives/state';
import { injectDisposables } from 'ng-primitives/utils';

export interface NgpActiveDescendantManagerProps {
  /**
   * The disabled state of the active descendant group.
   * @default false
   */
  disabled?: Signal<boolean>;

  /**
   * The number of items in the active descendant group.
   */
  count: Signal<number>;

  /**
   * Get the id for the item at a given index.
   */
  getItemId: (index: number) => string | undefined;

  /**
   * Whether the item at a given index is disabled.
   */
  isItemDisabled: (index: number) => boolean;

  /**
   * Get the label of the item at a given index. When provided, enables typeahead
   * (letter-key) navigation through the `typeahead` method.
   */
  getItemLabel?: (index: number) => string;

  /**
   * Scroll the active descendant item into view.
   */
  scrollIntoView: (index: number) => void;

  /**
   * Whether active descendant should wrap around.
   * @default false
   */
  wrap?: Signal<boolean>;
}

export interface NgpActiveDescendantManagerState {
  /**
   * The index of the active descendant item.
   */
  index: Signal<number>;

  /**
   * The id of the active descendant item.
   */
  id: Signal<string | undefined>;

  /**
   * How the active item was made active, or `null` before the first activation.
   */
  origin: Signal<NgpActivationOrigin | null>;

  /**
   * Activate an item in the active descendant group.
   */
  activateByIndex: (index: number, options?: ActivationOptions) => void;

  /**
   * Activate an item in the active descendant group by id.
   */
  activateById: (id: string, options?: ActivationOptions) => void;

  /**
   * Activate the first enabled item in the active descendant group.
   */
  first: (options?: ActivationOptions) => void;
  /**
   * Activate the last enabled item in the active descendant group.
   */
  last: (options?: ActivationOptions) => void;
  /**
   * Activate the next enabled item in the active descendant group.
   */
  next: (options?: ActivationOptions) => void;
  /**
   * Activate the previous enabled item in the active descendant group.
   */
  previous: (options?: ActivationOptions) => void;
  /**
   * Ensure the current active descendant is still valid when the items in the group change.
   * Leaves an intentionally cleared (`-1`) index alone, and repairs out-of-range or disabled
   * indices without scrolling.
   */
  validate: () => void;
  /**
   * Reset the active descendant group, clearing the active index.
   */
  reset: (options?: ActivationOptions) => void;
  /**
   * Activate the next enabled item whose label matches the typed characters.
   * No-op unless `getItemLabel` was provided.
   */
  typeahead: (key: string, options?: ActivationOptions) => void;
}

export function activeDescendantManager({
  disabled: _disabled = signal(false),
  wrap,
  count,
  getItemId,
  isItemDisabled,
  getItemLabel,
  scrollIntoView,
}: NgpActiveDescendantManagerProps) {
  const disposables = injectDisposables();

  const activeIndex = signal<number>(0);
  // Tracks whether -1 should recover automatically when enabled items arrive in validate():
  // - target 'first' when validate() deactivated due to no enabled items, or first() found none
  // - target 'last' when last() found no enabled items (e.g. opening with activate: 'last' while empty)
  // - null when cleared deliberately via reset() / activateByIndex(-1)
  let pendingRecovery: { target: 'first' | 'last'; origin?: NgpActivationOrigin } | null = null;
  // the origin belongs to the item it was recorded for, so it follows that item across re-indexing
  const lastActivation = signal<{ origin: NgpActivationOrigin; id: string | undefined } | null>(
    null,
  );
  const disabled = controlled(_disabled);
  let isIgnoringPointer = false;

  let clearPointerIgnoreTimer: (() => void) | undefined;

  const typeaheadSearch = createTypeahead();

  // compute the id of the active descendant
  const id = computed(() => getActiveItemId(activeIndex()));

  // a virtual list's item has no id until it renders, so an unknown id counts as the same item
  const origin = computed(() => {
    const activation = lastActivation();

    if (!activation) {
      return null;
    }

    return activation.id === undefined || activation.id === id() ? activation.origin : 'program';
  });

  function getActiveItemId(index: number): string | undefined {
    return index >= 0 && index < count() ? getItemId(index) : undefined;
  }

  /**
   * Start ignoring pointer interactions temporarily.
   */
  function startIgnoringPointer(): void {
    isIgnoringPointer = true;

    // Clear any existing timer
    clearPointerIgnoreTimer?.();

    // Reset ignore state after a short delay
    clearPointerIgnoreTimer = disposables.setTimeout(() => {
      isIgnoringPointer = false;
      clearPointerIgnoreTimer = undefined;
    }, 200); // 200ms should be enough for scroll to complete
  }

  function activateByIndex(
    index: number,
    { scroll = true, origin: activationOrigin }: ActivationOptions = {},
  ): void {
    if (disabled() || (index >= 0 && isItemDisabled(index))) {
      return;
    }

    // if the origin is the pointer but we are ignoring pointer interactions, do nothing
    if (activationOrigin === 'pointer' && isIgnoringPointer) {
      return;
    }

    // ensure any pointer interactions triggered via scrolling due to keyboard navigation are ignored
    // (nothing scrolls when scroll is false, so there is nothing to ignore)
    if (activationOrigin === 'keyboard' && scroll) {
      startIgnoringPointer();
    }

    // an activation with no origin of the same item (selecting it, or re-indexing it after the
    // list changed) keeps how it became active
    const itemId = getActiveItemId(index);

    if (activationOrigin || itemId !== lastActivation()?.id) {
      lastActivation.set({ origin: activationOrigin ?? 'program', id: itemId });
    }

    pendingRecovery = null;
    activeIndex.set(index);

    if (index < 0 || index >= count()) {
      return;
    }

    if (scroll) {
      scrollIntoView(index);
    }
  }

  function activateById(id: string, options: ActivationOptions = {}): void {
    for (let i = 0; i < count(); i++) {
      if (getItemId(i) === id) {
        activateByIndex(i, options);
        return;
      }
    }
  }

  function first(options: ActivationOptions = {}): void {
    if (disabled() || (options.origin === 'pointer' && isIgnoringPointer)) {
      return;
    }

    for (let i = 0; i < count(); i++) {
      if (!isItemDisabled(i)) {
        activateByIndex(i, options);
        return;
      }
    }

    if (activeIndex() === -1) {
      pendingRecovery = { target: 'first', origin: options.origin };
    }
  }

  function last(options: ActivationOptions = {}): void {
    if (disabled() || (options.origin === 'pointer' && isIgnoringPointer)) {
      return;
    }

    for (let i = count() - 1; i >= 0; i--) {
      if (!isItemDisabled(i)) {
        activateByIndex(i, options);
        return;
      }
    }

    if (activeIndex() === -1) {
      pendingRecovery = { target: 'last', origin: options.origin };
    }
  }

  function next(options: ActivationOptions = {}): void {
    let index = activeIndex() + 1;

    while (index !== activeIndex()) {
      if (index >= count()) {
        if (wrap?.()) {
          index = 0;
        } else {
          return;
        }
      }

      if (!isItemDisabled(index)) {
        activateByIndex(index, options);
        return;
      }

      index++;
    }
  }

  function previous(options: ActivationOptions = {}): void {
    let index = activeIndex() - 1;

    while (index !== activeIndex()) {
      if (index < 0) {
        if (wrap?.()) {
          index = count() - 1;
        } else {
          return;
        }
      }

      if (!isItemDisabled(index)) {
        activateByIndex(index, options);
        return;
      }

      index--;
    }
  }

  // any time the item list changes, check if the active index is still valid
  function validate(): void {
    const index = activeIndex();

    // A deliberately cleared active index (-1, for example after pointerleave) is preserved so
    // changing rendered options during virtual scrolling does not jump to index 0. If validate()
    // itself deactivated the index (or first()/last() found no enabled items), recover once
    // enabled items return.
    if (index === -1 && pendingRecovery === null) {
      return;
    }

    // if the index is out of bounds or now disabled, move to an enabled item without scrolling
    if (index < 0 || index >= count() || isItemDisabled(index)) {
      const recovery = pendingRecovery ?? { target: 'first' };

      if (recovery.target === 'last') {
        for (let i = count() - 1; i >= 0; i--) {
          if (!isItemDisabled(i)) {
            activateByIndex(i, { scroll: false, origin: recovery.origin });
            return;
          }
        }
      } else {
        for (let i = 0; i < count(); i++) {
          if (!isItemDisabled(i)) {
            activateByIndex(i, { scroll: false, origin: recovery.origin });
            return;
          }
        }
      }
      // if no enabled items, deactivate and allow recovery when enabled items return
      activateByIndex(-1, { scroll: false });
      pendingRecovery = recovery;
    }
  }

  /**
   * Reset the active descendant group, clearing the active index.
   */
  const reset = ({ scroll = false, origin }: ActivationOptions = {}) => {
    activateByIndex(-1, { scroll, origin });
  };

  function typeahead(key: string, options: ActivationOptions = {}): void {
    // typeahead is only enabled when a label accessor is provided
    if (!getItemLabel) {
      return;
    }

    const index = typeaheadSearch.search(key, count(), activeIndex(), getItemLabel, isItemDisabled);

    if (index >= 0) {
      activateByIndex(index, { origin: 'keyboard', ...options });
    }
  }

  return {
    id,
    index: activeIndex,
    origin,
    activateByIndex,
    activateById,
    first,
    last,
    next,
    previous,
    reset,
    validate,
    typeahead,
  } satisfies NgpActiveDescendantManagerState;
}

/**
 * How an item was made active: by the keyboard, the pointer, or the program (an activation
 * given no origin).
 */
export type NgpActivationOrigin = 'keyboard' | 'pointer' | 'program';

export interface ActivationOptions {
  /** Whether to scroll the activated item into view. */
  scroll?: boolean;
  /** Define the source of activation. */
  origin?: NgpActivationOrigin;
}
