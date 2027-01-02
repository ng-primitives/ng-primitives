import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { activeDescendantManager } from 'ng-primitives/a11y';
import { afterEach, describe, expect, it, vi } from 'vitest';

function createManager(count = 3) {
  const scrollIntoView = vi.fn();
  const wrap = signal(false);
  const labels = ['Apple', 'Banana', 'Cherry'];

  const manager = TestBed.runInInjectionContext(() =>
    activeDescendantManager({
      count: computed(() => count),
      getItemId: index => `row-${index}`,
      isItemDisabled: () => false,
      getItemLabel: index => labels[index],
      scrollIntoView,
      wrap,
    }),
  );

  return { manager, scrollIntoView, wrap };
}

describe('activeDescendantManager activation', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('should scroll the activated item into view unless scroll is false', () => {
    const { manager, scrollIntoView } = createManager();

    manager.next();
    expect(scrollIntoView).toHaveBeenLastCalledWith(1);

    scrollIntoView.mockClear();
    manager.activateByIndex(2, { scroll: false, origin: 'pointer' });

    expect(manager.index()).toBe(2);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('should activate an item by its id', () => {
    const { manager } = createManager();

    manager.activateById('row-2');

    expect(manager.index()).toBe(2);
    expect(manager.id()).toBe('row-2');
  });

  it('should follow a wrap signal that changes at runtime', () => {
    const { manager, wrap } = createManager();

    manager.last();
    manager.next();
    expect(manager.index()).toBe(2);

    wrap.set(true);
    manager.next();
    expect(manager.index()).toBe(0);
  });

  it('should ignore pointer activation briefly after keyboard activation', () => {
    vi.useFakeTimers();
    const { manager } = createManager();

    // Keyboard navigation scrolls the list, which can move rows under a resting pointer.
    manager.typeahead('c');
    expect(manager.index()).toBe(2);

    manager.activateByIndex(0, { origin: 'pointer' });
    expect(manager.index()).toBe(2);

    vi.advanceTimersByTime(500);
    manager.activateByIndex(0, { origin: 'pointer' });
    expect(manager.index()).toBe(0);
  });

  it('should not ignore pointer activation after a keyboard activation that does not scroll', () => {
    vi.useFakeTimers();
    const { manager } = createManager();

    manager.activateByIndex(2, { origin: 'keyboard', scroll: false });
    expect(manager.index()).toBe(2);

    manager.activateByIndex(0, { origin: 'pointer' });
    expect(manager.index()).toBe(0);
  });

  describe('reindex', () => {
    function createListManager(initial: string[]) {
      const ids = signal(initial);
      const scrollIntoView = vi.fn();
      const manager = TestBed.runInInjectionContext(() =>
        activeDescendantManager({
          count: computed(() => ids().length),
          getItemId: index => ids()[index],
          isItemDisabled: () => false,
          scrollIntoView,
        }),
      );
      return { manager, ids, scrollIntoView };
    }

    it('should keep the recorded origin when the old index no longer names the item', () => {
      const { manager, ids } = createListManager(['a', 'b', 'c', 'd']);
      manager.activateByIndex(3, { origin: 'keyboard' });

      ids.set(['d']);
      expect(manager.origin()).toBe('program');

      manager.reindex(0);

      expect(manager.index()).toBe(0);
      expect(manager.id()).toBe('d');
      expect(manager.origin()).toBe('keyboard');
    });

    it('should renew the pointer grace for an item the keyboard made active', () => {
      vi.useFakeTimers();
      const { manager, ids } = createListManager(['a', 'b', 'c', 'd']);
      manager.activateByIndex(3, { origin: 'keyboard' });
      vi.advanceTimersByTime(500);

      ids.set(['x', 'a', 'b', 'c', 'd']);
      manager.reindex(4);
      manager.activateByIndex(0, { origin: 'pointer' });
      expect(manager.index()).toBe(4);

      vi.advanceTimersByTime(500);
      manager.activateByIndex(0, { origin: 'pointer' });
      expect(manager.index()).toBe(0);
    });

    it('should keep a pointer origin without ignoring the pointer', () => {
      const { manager, ids } = createListManager(['a', 'b', 'c']);
      manager.activateByIndex(1, { scroll: false, origin: 'pointer' });

      ids.set(['x', 'a', 'b', 'c']);
      manager.reindex(2);
      expect(manager.origin()).toBe('pointer');

      manager.activateByIndex(0, { origin: 'pointer' });
      expect(manager.index()).toBe(0);
    });

    it('should record a reset after a reindex as programmatic', () => {
      const { manager, ids } = createListManager(['a', 'b', 'c']);
      manager.activateByIndex(1, { origin: 'keyboard' });

      ids.set(['x', 'a', 'b', 'c']);
      manager.reindex(2);
      manager.reset();

      expect(manager.origin()).toBe('program');
    });

    it('should keep the id of an item it follows once its new index reports it', () => {
      const { manager, ids } = createListManager(['a', 'b', 'c', 'd']);
      manager.activateByIndex(2, { origin: 'keyboard' });

      ids.set(['b', 'c', 'd']);
      manager.reindex(1, { id: 'c' });
      expect(manager.origin()).toBe('keyboard');

      // the followed item is removed and another one takes its index
      ids.set(['b', 'd']);
      expect(manager.id()).toBe('d');
      expect(manager.origin()).toBe('program');
    });

    it('should not carry an origin recorded for an item that was removed before', () => {
      const { manager, ids } = createListManager(['a', 'b', 'c']);
      manager.activateByIndex(1, { origin: 'keyboard' });

      // b is removed, so c takes its index without a reindex
      ids.set(['a', 'c']);
      expect(manager.origin()).toBe('program');

      ids.set(['x', 'a', 'c']);
      manager.reindex(2, { id: 'c' });

      expect(manager.id()).toBe('c');
      expect(manager.origin()).toBe('program');
    });

    it('should keep the origin with no id while the new index does not report the item', () => {
      const { manager, ids } = createListManager(['a', 'b']);
      manager.activateByIndex(1, { origin: 'keyboard' });

      // a virtual list that has not rendered the item at its new index yet
      ids.set(['x', 'stale', 'y']);
      manager.reindex(2, { id: 'b' });

      expect(manager.origin()).toBe('keyboard');

      ids.set(['x', 'stale', 'b-rerendered']);
      expect(manager.origin()).toBe('keyboard');
    });

    it('should scroll to the new index unless scroll is false', () => {
      const { manager, ids, scrollIntoView } = createListManager(['a', 'b']);
      manager.activateByIndex(1, { scroll: false });

      ids.set(['x', 'a', 'b']);
      manager.reindex(2, { scroll: false });
      expect(scrollIntoView).not.toHaveBeenCalled();

      manager.reindex(2);
      expect(scrollIntoView).toHaveBeenCalledWith(2);
    });
  });

  describe('origin', () => {
    it('should be null before the first activation', () => {
      const { manager } = createManager();

      expect(manager.origin()).toBeNull();
    });

    it('should record the origin of each activation', () => {
      vi.useFakeTimers();
      const { manager } = createManager();

      manager.next({ origin: 'keyboard' });
      expect(manager.origin()).toBe('keyboard');

      vi.advanceTimersByTime(500);
      manager.activateByIndex(2, { origin: 'pointer' });
      expect(manager.origin()).toBe('pointer');

      manager.previous({ origin: 'keyboard' });
      expect(manager.origin()).toBe('keyboard');
    });

    it('should record typeahead as keyboard', () => {
      const { manager } = createManager();

      manager.typeahead('b');

      expect(manager.origin()).toBe('keyboard');
    });

    it('should record an activation of another item without an origin as program', () => {
      const { manager } = createManager();

      manager.next({ origin: 'keyboard' });
      manager.activateByIndex(2);

      expect(manager.origin()).toBe('program');
    });

    it('should record a reset without an origin as program', () => {
      const { manager } = createManager();

      manager.next({ origin: 'keyboard' });
      manager.reset();

      expect(manager.origin()).toBe('program');
    });

    it('should keep the origin when the active item is activated again without one', () => {
      const { manager } = createManager();

      manager.next({ origin: 'keyboard' });
      manager.activateByIndex(1);

      expect(manager.origin()).toBe('keyboard');
    });

    it('should keep the origin of an item activated again at a new index', () => {
      const ids = signal(['b', 'c']);
      const manager = TestBed.runInInjectionContext(() =>
        activeDescendantManager({
          count: computed(() => ids().length),
          getItemId: index => ids()[index],
          isItemDisabled: () => false,
          scrollIntoView: vi.fn(),
        }),
      );

      manager.activateByIndex(1, { origin: 'keyboard' });
      ids.set(['a', 'b', 'c']);
      manager.activateByIndex(2, { scroll: false });

      expect(manager.id()).toBe('c');
      expect(manager.origin()).toBe('keyboard');
    });

    it('should read as program once another item takes the active index', () => {
      const ids = signal(['a', 'b', 'c']);
      const manager = TestBed.runInInjectionContext(() =>
        activeDescendantManager({
          count: computed(() => ids().length),
          getItemId: index => ids()[index],
          isItemDisabled: () => false,
          scrollIntoView: vi.fn(),
        }),
      );

      manager.activateByIndex(1, { origin: 'keyboard' });
      ids.set(['x', 'y']);

      expect(manager.id()).toBe('y');
      expect(manager.origin()).toBe('program');
    });

    it('should keep the origin when a pointer activation is ignored', () => {
      vi.useFakeTimers();
      const { manager } = createManager();

      manager.next({ origin: 'keyboard' });
      manager.activateByIndex(0, { origin: 'pointer' });

      expect(manager.index()).toBe(1);
      expect(manager.origin()).toBe('keyboard');
    });
  });
});
