import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { activeDescendantManager, NgpActiveDescendantManagerState } from 'ng-primitives/a11y';
import { describe, expect, it, vi } from 'vitest';

interface ManagerOptions {
  /** Indices that should report as disabled. */
  disabledIndices?: number[];
  /** Whether navigation wraps around the ends. */
  wrap?: boolean;
  /** Set to false to omit `getItemLabel` (disables typeahead). */
  withLabels?: boolean;
}

function createManager(
  labels: string[],
  options: ManagerOptions = {},
): NgpActiveDescendantManagerState {
  const disabledIndices = new Set(options.disabledIndices ?? []);
  const items = signal(labels);

  return TestBed.runInInjectionContext(() =>
    activeDescendantManager({
      count: computed(() => items().length),
      getItemId: index => `opt-${index}`,
      isItemDisabled: index => disabledIndices.has(index),
      getItemLabel: options.withLabels === false ? undefined : index => items()[index],
      scrollIntoView: () => {
        /* no scrolling in the test environment */
      },
      disabled: signal(false),
      wrap: signal(options.wrap ?? false),
    }),
  );
}

describe('activeDescendantManager', () => {
  it('starts on the first item', () => {
    const manager = createManager(['A', 'B', 'C']);
    expect(manager.index()).toBe(0);
    expect(manager.id()).toBe('opt-0');
  });

  it('reset() clears the active item', () => {
    const manager = createManager(['A', 'B', 'C']);
    manager.reset();
    expect(manager.index()).toBe(-1);
    expect(manager.id()).toBeUndefined();
  });

  it('activateByIndex() activates a given item', () => {
    const manager = createManager(['A', 'B', 'C']);
    manager.activateByIndex(2);
    expect(manager.index()).toBe(2);
    expect(manager.id()).toBe('opt-2');
  });

  it('activateByIndex() ignores a disabled item', () => {
    const manager = createManager(['A', 'B', 'C'], { disabledIndices: [1] });
    manager.reset();
    manager.activateByIndex(1);
    expect(manager.index()).toBe(-1);
  });

  it('does not move the active item while the group is disabled', () => {
    const disabled = signal(false);
    const items = signal(['A', 'B', 'C']);
    const manager = TestBed.runInInjectionContext(() =>
      activeDescendantManager({
        count: computed(() => items().length),
        getItemId: index => `opt-${index}`,
        isItemDisabled: () => false,
        scrollIntoView: () => {
          /* no scrolling in the test environment */
        },
        disabled,
        wrap: signal(false),
      }),
    );

    manager.activateByIndex(2);
    expect(manager.index()).toBe(2);

    // once disabled, navigation is blocked and the active item stays put
    disabled.set(true);
    manager.activateByIndex(0);
    manager.next();
    expect(manager.index()).toBe(2);
  });

  it('first()/last() activate the first/last enabled item', () => {
    const manager = createManager(['A', 'B', 'C', 'D'], { disabledIndices: [0, 3] });
    manager.first();
    expect(manager.index()).toBe(1);
    manager.last();
    expect(manager.index()).toBe(2);
  });

  it('next()/previous() move between items and skip disabled ones', () => {
    const manager = createManager(['A', 'B', 'C'], { disabledIndices: [1] });
    manager.activateByIndex(0);
    manager.next();
    expect(manager.index()).toBe(2); // skips disabled B
    manager.previous();
    expect(manager.index()).toBe(0);
  });

  describe('when every item is disabled', () => {
    /** Activate an item of a longer list, then leave three disabled items. */
    function createDisabledManager(activeIndex: number, remaining = 3, wrap = true) {
      const count = signal(10);
      const looked: number[] = [];
      let disabled = false;

      const manager = TestBed.runInInjectionContext(() =>
        activeDescendantManager({
          count,
          getItemId: index => `opt-${index}`,
          isItemDisabled: index => {
            // fail instead of hanging the browser when a search never ends
            if (disabled && looked.push(index) > 300) {
              throw new Error('The search for an enabled item does not end');
            }
            return disabled;
          },
          scrollIntoView: () => {
            /* no scrolling in the test environment */
          },
          wrap: signal(wrap),
        }),
      );

      manager.activateByIndex(activeIndex);
      count.set(remaining);
      disabled = true;

      return { manager, looked };
    }

    it.each([
      ['the first item', 0, [1, 2, 0]],
      ['a middle item', 1, [2, 0]],
      ['the last item', 2, [0, 1]],
      ['no item', -1, [0, 1, 2]],
      ['an item past the end', 5, [0, 1, 2]],
    ])('next() looks at each item once from %s', (_, activeIndex, expected) => {
      const { manager, looked } = createDisabledManager(activeIndex);

      manager.next();

      expect(looked).toEqual(expected);
      expect(manager.index()).toBe(activeIndex);
    });

    it.each([
      ['the first item', 0, [2, 1]],
      ['a middle item', 1, [0, 2]],
      ['the last item', 2, [1, 0, 2]],
      ['no item', -1, [2, 1, 0]],
      ['an item past the end', 5, [2, 1, 0]],
    ])('previous() looks at each item once from %s', (_, activeIndex, expected) => {
      const { manager, looked } = createDisabledManager(activeIndex);

      manager.previous();

      expect(looked).toEqual(expected);
      expect(manager.index()).toBe(activeIndex);
    });

    it('next() and previous() stop at the ends without wrap', () => {
      const { manager, looked } = createDisabledManager(1, 3, false);

      manager.next();
      manager.previous();

      expect(looked).toEqual([2, 0]);
      expect(manager.index()).toBe(1);
    });

    it('next() and previous() do nothing in an empty list', () => {
      const { manager, looked } = createDisabledManager(0, 0);

      manager.next();
      manager.previous();

      expect(looked).toEqual([]);
      expect(manager.index()).toBe(0);
    });
  });

  it('next()/previous() find an enabled item after the list shrank below the active one', () => {
    const count = signal(10);
    const manager = TestBed.runInInjectionContext(() =>
      activeDescendantManager({
        count,
        getItemId: index => `opt-${index}`,
        isItemDisabled: index => index === 0,
        scrollIntoView: () => {
          /* no scrolling in the test environment */
        },
        wrap: signal(true),
      }),
    );

    manager.activateByIndex(9);
    count.set(3);
    manager.next();
    expect(manager.index()).toBe(1);

    count.set(10);
    manager.activateByIndex(9);
    count.set(3);
    manager.previous();
    expect(manager.index()).toBe(2);
  });

  it('does not wrap at the ends by default', () => {
    const manager = createManager(['A', 'B']);
    manager.activateByIndex(1);
    manager.next();
    expect(manager.index()).toBe(1); // stays on the last item
    manager.activateByIndex(0);
    manager.previous();
    expect(manager.index()).toBe(0); // stays on the first item
  });

  it('wraps at the ends when wrap is enabled', () => {
    const manager = createManager(['A', 'B'], { wrap: true });
    manager.activateByIndex(1);
    manager.next();
    expect(manager.index()).toBe(0);
    manager.previous();
    expect(manager.index()).toBe(1);
  });

  it('validate() moves to the first enabled item when the active index is invalid', () => {
    const scrollIntoView = vi.fn();
    const items = signal(['A', 'B', 'C']);
    const disabledIndices = new Set<number>([0]);
    const manager = TestBed.runInInjectionContext(() =>
      activeDescendantManager({
        count: computed(() => items().length),
        getItemId: index => `opt-${index}`,
        isItemDisabled: index => disabledIndices.has(index),
        scrollIntoView,
        disabled: signal(false),
        wrap: signal(false),
      }),
    );

    manager.reset(); // index -1 is invalid
    scrollIntoView.mockClear();

    manager.validate();
    expect(manager.index()).toBe(1);
    expect(scrollIntoView).toHaveBeenCalledWith(1);

    // Passing { scroll: false } repairs without scrolling
    manager.activateByIndex(2, { scroll: false });
    items.set(['A', 'B']);
    scrollIntoView.mockClear();

    manager.validate({ scroll: false });
    expect(manager.index()).toBe(1);
    expect(scrollIntoView).not.toHaveBeenCalled();

    // When all items disappear, validate() clears to -1, then recovers when items return
    items.set([]);
    manager.validate({ scroll: false });
    expect(manager.index()).toBe(-1);

    items.set(['A', 'B']);
    scrollIntoView.mockClear();
    manager.validate({ scroll: false });
    expect(manager.index()).toBe(1);
    expect(scrollIntoView).not.toHaveBeenCalled();

    // Out-of-range negative indices other than -1 are repaired
    manager.activateByIndex(-2, { scroll: false });
    manager.validate({ scroll: false });
    expect(manager.index()).toBe(1);
  });

  it('validate() recovers after all items become disabled and one is re-enabled', () => {
    const scrollIntoView = vi.fn();
    const items = signal(['A', 'B', 'C']);
    const disabledIndices = new Set<number>();
    const manager = TestBed.runInInjectionContext(() =>
      activeDescendantManager({
        count: computed(() => items().length),
        getItemId: index => `opt-${index}`,
        isItemDisabled: index => disabledIndices.has(index),
        scrollIntoView,
        disabled: signal(false),
        wrap: signal(false),
      }),
    );

    manager.activateByIndex(1, { scroll: false });
    disabledIndices.add(0);
    disabledIndices.add(1);
    disabledIndices.add(2);
    scrollIntoView.mockClear();

    manager.validate({ scroll: false });
    expect(manager.index()).toBe(-1);
    expect(scrollIntoView).not.toHaveBeenCalled();

    disabledIndices.delete(2);
    manager.validate({ scroll: false });
    expect(manager.index()).toBe(2);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('validate() fulfills pending first() or last() activation when options arrive after an empty open', () => {
    const scrollIntoView = vi.fn();
    const items = signal<string[]>([]);
    const disabledIndices = new Set<number>([0]);
    const manager = TestBed.runInInjectionContext(() =>
      activeDescendantManager({
        count: computed(() => items().length),
        getItemId: index => `opt-${index}`,
        isItemDisabled: index => disabledIndices.has(index),
        scrollIntoView,
        disabled: signal(false),
        wrap: signal(false),
      }),
    );

    // Simulate closing a dropdown (reset to -1) then reopening while empty with first()
    manager.reset();
    manager.first({ origin: 'keyboard' });
    expect(manager.index()).toBe(-1);

    items.set(['A', 'B', 'C']);
    scrollIntoView.mockClear();
    manager.validate({ scroll: false });
    expect(manager.index()).toBe(1);
    expect(manager.origin()).toBe('keyboard');
    expect(scrollIntoView).not.toHaveBeenCalled();

    // Simulate closing then reopening while empty with last(), including an intermediate empty validate()
    items.set([]);
    manager.reset();
    manager.last({ origin: 'keyboard' });
    manager.validate({ scroll: false });
    expect(manager.index()).toBe(-1);

    items.set(['A', 'B', 'C']);
    scrollIntoView.mockClear();
    manager.validate({ scroll: false });
    expect(manager.index()).toBe(2);
    expect(manager.origin()).toBe('keyboard');
    expect(scrollIntoView).not.toHaveBeenCalled();

    // A deliberate reset() while pending cancels the pending 'last' target so validate() falls back to first
    items.set([]);
    manager.reset();
    manager.last({ origin: 'keyboard' });
    manager.reset();
    items.set(['A', 'B', 'C']);
    manager.validate({ scroll: false });
    expect(manager.index()).toBe(1);
    expect(manager.origin()).toBe('program');
  });

  it('first() and last() do nothing while disabled or ignoring pointer', () => {
    const disabled = signal(true);
    const items = signal<string[]>([]);
    const manager = TestBed.runInInjectionContext(() =>
      activeDescendantManager({
        count: computed(() => items().length),
        getItemId: index => `opt-${index}`,
        isItemDisabled: () => false,
        scrollIntoView: vi.fn(),
        disabled,
        wrap: signal(false),
      }),
    );

    // While disabled, first()/last() are ignored and do not record pending recovery
    manager.first();
    manager.last();

    disabled.set(false);
    manager.reset();
    items.set(['A', 'B', 'C']);
    manager.validate({ scroll: false });
    expect(manager.index()).toBe(0);

    // Keyboard activation with scrolling starts pointer-ignore window; pointer first()/last() are ignored
    manager.activateByIndex(1, { origin: 'keyboard' });
    manager.first({ origin: 'pointer' });
    expect(manager.index()).toBe(1);
    manager.last({ origin: 'pointer' });
    expect(manager.index()).toBe(1);
  });

  describe('typeahead', () => {
    it('jumps to the next item whose label matches (case-insensitive)', () => {
      const manager = createManager(['Apple', 'Banana', 'Cherry']);
      manager.typeahead('C');
      expect(manager.index()).toBe(2);
    });

    it('matches on multiple characters', () => {
      const manager = createManager(['Apple', 'Banana', 'Blueberry']);
      manager.typeahead('b');
      expect(manager.index()).toBe(1); // Banana
      manager.typeahead('l');
      expect(manager.index()).toBe(2); // "bl" -> Blueberry
    });

    it('cycles through matches when a character is repeated', () => {
      const manager = createManager(['Apple', 'Apricot', 'Banana']);
      manager.typeahead('a');
      expect(manager.index()).toBe(1); // Apricot
      manager.typeahead('a');
      expect(manager.index()).toBe(0); // wraps back to Apple
    });

    it('matches the first item when nothing is active', () => {
      const manager = createManager(['Apple', 'Apricot', 'Banana']);
      manager.reset(); // no active item
      manager.typeahead('a');
      expect(manager.index()).toBe(0); // must land on Apple, not skip to Apricot
    });

    it('skips disabled items', () => {
      const manager = createManager(['Apple', 'Banana', 'Blueberry'], { disabledIndices: [1] });
      manager.typeahead('b');
      expect(manager.index()).toBe(2); // skips disabled Banana
    });

    it('is a no-op when no label accessor is provided', () => {
      const manager = createManager(['Apple', 'Banana'], { withLabels: false });
      manager.typeahead('b');
      expect(manager.index()).toBe(0);
    });
  });
});
