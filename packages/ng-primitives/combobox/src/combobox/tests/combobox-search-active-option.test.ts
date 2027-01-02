import { Component, computed, signal, Type } from '@angular/core';
import { ComponentFixture } from '@angular/core/testing';
import { render, screen, waitFor } from '@testing-library/angular';
import {
  NgpCombobox,
  NgpComboboxDropdown,
  NgpComboboxInput,
  NgpComboboxOption,
  NgpComboboxPortal,
} from 'ng-primitives/combobox';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';

const imports = [
  NgpCombobox,
  NgpComboboxDropdown,
  NgpComboboxInput,
  NgpComboboxOption,
  NgpComboboxPortal,
];

class Search {
  readonly options = signal(['banana', 'apple', 'cherry']);
  readonly query = signal('');
  readonly value = signal<string | undefined>(undefined);
  readonly resetOnOpen = signal(false);
  readonly filters = signal(true);

  // matches that start with the query rank first, as a relevance filter does
  readonly filtered = computed(() => {
    if (!this.filters()) {
      return this.options();
    }

    const matches = this.options().filter(option => option.includes(this.query()));
    return [
      ...matches.filter(option => option.startsWith(this.query())),
      ...matches.filter(option => !option.startsWith(this.query())),
    ];
  });

  choose(value: string | undefined): void {
    this.value.set(value);
    this.query.set(value ?? '');
  }

  onOpenChange(open: boolean): void {
    if (open && this.resetOnOpen()) {
      this.query.set('');
    }
  }
}

@Component({
  template: `
    <div
      [ngpComboboxValue]="value()"
      (ngpComboboxValueChange)="choose($any($event))"
      (ngpComboboxOpenChange)="onOpenChange($event)"
      ngpCombobox
    >
      <input [value]="query()" (input)="query.set($any($event.target).value)" ngpComboboxInput />
      <div *ngpComboboxPortal ngpComboboxDropdown>
        @for (option of filtered(); track option) {
          <div [ngpComboboxOptionValue]="option" ngpComboboxOption>{{ option }}</div>
        }
      </div>
    </div>
  `,
  imports,
})
class RenderedSearch extends Search {}

@Component({
  template: `
    <div
      [ngpComboboxValue]="value()"
      [ngpComboboxOptions]="filtered()"
      (ngpComboboxValueChange)="choose($any($event))"
      (ngpComboboxOpenChange)="onOpenChange($event)"
      ngpCombobox
    >
      <input [value]="query()" (input)="query.set($any($event.target).value)" ngpComboboxInput />
      <div *ngpComboboxPortal ngpComboboxDropdown>
        @for (option of filtered(); track option) {
          <div
            [ngpComboboxOptionValue]="option"
            [ngpComboboxOptionIndex]="$index"
            ngpComboboxOption
          >
            {{ option }}
          </div>
        }
      </div>
    </div>
  `,
  imports,
})
class VirtualSearch extends Search {}

@Component({
  template: `
    <div
      [ngpComboboxValue]="value()"
      (ngpComboboxValueChange)="choose($any($event))"
      (ngpComboboxOpenChange)="onOpenChange($event)"
      ngpCombobox
    >
      <input [value]="query()" (input)="query.set($any($event.target).value)" ngpComboboxInput />
      <div *ngpComboboxPortal ngpComboboxDropdown>
        @for (option of filtered(); track option) {
          <div
            [ngpComboboxOptionValue]="option"
            [ngpComboboxOptionIndex]="$index"
            ngpComboboxOption
          >
            {{ option }}
          </div>
        }
      </div>
    </div>
  `,
  imports,
})
class IndexedSearch extends Search {}

const input = () => screen.getByRole<HTMLInputElement>('combobox');
const listed = () => screen.queryAllByRole('option').map(option => option.textContent?.trim());
const active = () =>
  document.querySelector('[ngpComboboxOption][data-active]')?.textContent?.trim();

let fixture: ComponentFixture<Search>;

async function renderSearch(component: Type<Search>, setup?: (search: Search) => void) {
  ({ fixture } = await render(component));
  setup?.(fixture.componentInstance);
  fixture.detectChanges();
  return fixture.componentInstance;
}

async function openWithArrowDown(expected: string): Promise<void> {
  input().focus();
  await userEvent.keyboard('{ArrowDown}');
  await waitFor(() => expect(active()).toBe(expected));
}

describe.each([
  ['rendered', RenderedSearch],
  ['virtual', VirtualSearch],
])('NgpCombobox active option after a search, %s options', (_, component) => {
  afterEach(async () => {
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(listed()).toEqual([]));
  });

  it('activates the first match when typing re-ranks the options', async () => {
    const search = await renderSearch(component);
    await openWithArrowDown('banana');

    await userEvent.keyboard('a');

    await waitFor(() => expect(listed()).toEqual(['apple', 'banana']));
    await waitFor(() => expect(active()).toBe('apple'));
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(search.value()).toBe('apple'));
  });

  it('activates the first match when typing keeps the option that was navigated to', async () => {
    const search = await renderSearch(component, s =>
      s.options.set(['apple', 'cherry', 'apricot', 'avocado', 'almond']),
    );
    await openWithArrowDown('apple');
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    await waitFor(() => expect(active()).toBe('apricot'));

    await userEvent.keyboard('a');

    await waitFor(() => expect(listed()).toEqual(['apple', 'apricot', 'avocado', 'almond']));
    await waitFor(() => expect(active()).toBe('apple'));
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(search.value()).toBe('apple'));
  });

  it('activates the first option when clearing the input widens the options around the value', async () => {
    const search = await renderSearch(component, s => {
      s.options.set(['alpha', 'alphabet', 'beta', 'gamma']);
      s.choose('beta');
    });
    await openWithArrowDown('beta');

    input().select();
    await userEvent.keyboard('{Backspace}');
    await waitFor(() => expect(active()).toBe('alpha'));
    await userEvent.keyboard('a');

    await waitFor(() => expect(active()).toBe('alpha'));
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(search.value()).toBe('alpha'));
  });

  it('activates the first option when the key that clears the input also opens the dropdown', async () => {
    await renderSearch(component, s => s.choose('cherry'));
    input().focus();
    input().select();

    await userEvent.keyboard('{Backspace}');

    await waitFor(() => expect(listed()).toEqual(['banana', 'apple', 'cherry']));
    await waitFor(() => expect(active()).toBe('banana'));
  });

  it('activates the first option when it reopens after the value was cleared', async () => {
    const search = await renderSearch(component, s => {
      s.resetOnOpen.set(true);
      s.query.set('cherry');
    });

    await openWithArrowDown('banana');
    await userEvent.keyboard('{Enter}');

    await waitFor(() => expect(search.value()).toBe('banana'));
  });

  it('keeps the first option active when a later batch of results ranks another one first', async () => {
    const search = await renderSearch(component, s => s.filters.set(false));
    await openWithArrowDown('banana');
    await userEvent.keyboard('c');
    search.options.set(['cherry']);
    fixture.detectChanges();
    await waitFor(() => expect(active()).toBe('cherry'));

    search.options.set(['cat', 'cherry']);
    fixture.detectChanges();

    await waitFor(() => expect(listed()).toEqual(['cat', 'cherry']));
    await waitFor(() => expect(active()).toBe('cat'));
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(search.value()).toBe('cat'));
  });

  it('keeps the first option active when typing leaves the options unchanged', async () => {
    const search = await renderSearch(component, s => s.filters.set(false));
    await openWithArrowDown('banana');
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    await waitFor(() => expect(active()).toBe('cherry'));

    await userEvent.keyboard('c');
    await waitFor(() => expect(active()).toBe('banana'));
    search.options.set(['cat', 'banana', 'apple', 'cherry']);
    fixture.detectChanges();

    await waitFor(() => expect(listed()).toEqual(['cat', 'banana', 'apple', 'cherry']));
    await waitFor(() => expect(active()).toBe('cat'));
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(search.value()).toBe('cat'));
  });

  it('activates the first option when the value is cleared while the dropdown is open', async () => {
    const search = await renderSearch(component, s => {
      s.options.set(['alpha', 'alphabet', 'beta', 'gamma']);
      s.choose('beta');
    });
    await openWithArrowDown('beta');

    search.value.set(undefined);
    search.query.set('');
    fixture.detectChanges();

    await waitFor(() => expect(listed()).toEqual(['alpha', 'alphabet', 'beta', 'gamma']));
    await waitFor(() => expect(active()).toBe('alpha'));
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(search.value()).toBe('alpha'));
  });

  it('follows the option navigated to while the results of a search are on their way', async () => {
    const search = await renderSearch(component, s => s.options.set(['apple', 'banana']));
    await openWithArrowDown('apple');
    await userEvent.keyboard('a{ArrowDown}');
    await waitFor(() => expect(active()).toBe('banana'));

    search.options.set(['acerola', 'apple', 'banana']);
    fixture.detectChanges();

    await waitFor(() => expect(listed()).toEqual(['acerola', 'apple', 'banana']));
    expect(active()).toBe('banana');
  });

  it('activates the first result when the key that opens the dropdown gets its results later', async () => {
    const search = await renderSearch(component, s => {
      s.options.set(['bar', 'abc', 'cab']);
      s.filters.set(false);
    });
    input().focus();
    await userEvent.keyboard('a');
    await waitFor(() => expect(active()).toBe('bar'));

    search.options.set(['abc', 'bar']);
    fixture.detectChanges();

    await waitFor(() => expect(listed()).toEqual(['abc', 'bar']));
    await waitFor(() => expect(active()).toBe('abc'));
  });

  it('follows the active option when the user moved away and back after typing', async () => {
    const search = await renderSearch(component, s => s.options.set(['apple', 'banana']));
    await openWithArrowDown('apple');
    await userEvent.keyboard('a');
    await userEvent.keyboard('{ArrowDown}');
    await waitFor(() => expect(active()).toBe('banana'));
    await userEvent.keyboard('{ArrowUp}');
    await waitFor(() => expect(active()).toBe('apple'));

    search.options.set(['acerola', 'apple', 'banana']);
    fixture.detectChanges();

    await waitFor(() => expect(listed()).toEqual(['acerola', 'apple', 'banana']));
    expect(active()).toBe('apple');
  });
});

describe('NgpCombobox active option when options with an index only change order', () => {
  afterEach(async () => {
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(listed()).toEqual([]));
  });

  it('keeps the first option active after typing', async () => {
    const search = await renderSearch(IndexedSearch, s => s.filters.set(false));
    await openWithArrowDown('banana');
    await userEvent.keyboard('a');

    search.options.set(['apple', 'banana', 'cherry']);
    fixture.detectChanges();

    await waitFor(() => expect(listed()).toEqual(['apple', 'banana', 'cherry']));
    await waitFor(() => expect(active()).toBe('apple'));
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(search.value()).toBe('apple'));
  });

  it('follows the option the user moved to', async () => {
    const search = await renderSearch(IndexedSearch, s => s.filters.set(false));
    await openWithArrowDown('banana');
    await userEvent.keyboard('{ArrowDown}');
    await waitFor(() => expect(active()).toBe('apple'));

    search.options.set(['apple', 'banana', 'cherry']);
    fixture.detectChanges();

    await waitFor(() => expect(listed()).toEqual(['apple', 'banana', 'cherry']));
    await waitFor(() => expect(active()).toBe('apple'));
  });
});

@Component({
  template: `
    <div
      [ngpComboboxValue]="value()"
      [ngpComboboxDisabled]="disabled()"
      (ngpComboboxValueChange)="onValueChange($any($event))"
      ngpCombobox
      ngpComboboxMultiple
    >
      <input ngpComboboxInput />
      <div *ngpComboboxPortal ngpComboboxDropdown>
        @for (option of options; track option) {
          <div [ngpComboboxOptionValue]="option" ngpComboboxOption>{{ option }}</div>
        }
      </div>
    </div>
  `,
  imports,
})
class MultipleValues {
  readonly options = ['apple', 'banana', 'cherry'];
  readonly value = signal<string[]>(['banana']);
  readonly disabled = signal(false);
  apply: (value: string[]) => void = value => this.value.set(value);

  onValueChange(value: string[]): void {
    this.apply(value);
  }
}

describe('NgpCombobox active option when a multiple value becomes empty', () => {
  afterEach(async () => {
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(listed()).toEqual([]));
  });

  it('keeps the active option when the user unticks the last one', async () => {
    const { fixture } = await render(MultipleValues);
    await openWithArrowDown('banana');

    await userEvent.keyboard('{Enter}');

    await waitFor(() => expect(fixture.componentInstance.value()).toEqual([]));
    await fixture.whenStable();
    expect(active()).toBe('banana');
  });

  it('keeps the active option when the parent applies the untick later', async () => {
    const { fixture } = await render(MultipleValues);
    const host = fixture.componentInstance;
    const pending: string[][] = [];
    host.apply = value => pending.push(value);
    await openWithArrowDown('banana');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(pending).toEqual([[]]));
    await fixture.whenStable();

    host.value.set(pending[0]);
    fixture.detectChanges();

    await fixture.whenStable();
    expect(active()).toBe('banana');
  });

  it('starts over when the value is cleared after an untick', async () => {
    const { fixture } = await render(MultipleValues);
    const host = fixture.componentInstance;
    await openWithArrowDown('banana');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(host.value()).toEqual([]));
    await fixture.whenStable();
    host.value.set(['banana']);
    fixture.detectChanges();
    await fixture.whenStable();

    host.value.set([]);
    fixture.detectChanges();

    await waitFor(() => expect(active()).toBe('apple'));
  });

  it('activates the first option when the value is cleared from outside', async () => {
    const { fixture } = await render(MultipleValues);
    await openWithArrowDown('banana');
    await waitFor(() => expect(fixture.componentInstance.value()).toEqual(['banana']));

    fixture.componentInstance.value.set([]);
    fixture.detectChanges();

    await waitFor(() => expect(active()).toBe('apple'));
  });
});

interface Item {
  id: string;
  disabled?: boolean;
}

@Component({
  template: `
    <div
      [ngpComboboxOptions]="items()"
      [ngpComboboxValue]="value()"
      [ngpComboboxCompareWith]="sameId"
      [ngpComboboxScrollToOption]="scrollTo"
      ngpCombobox
    >
      <input ngpComboboxInput />
      <div *ngpComboboxPortal ngpComboboxDropdown>
        @for (item of items().slice(from(), from() + 4); track item.id) {
          <div
            [ngpComboboxOptionValue]="item"
            [ngpComboboxOptionIndex]="from() + $index"
            [ngpComboboxOptionDisabled]="!!item.disabled"
            ngpComboboxOption
          >
            {{ item.id }}
          </div>
        }
      </div>
    </div>
  `,
  imports,
})
class WindowedItems {
  readonly items = signal<Item[]>([]);
  readonly value = signal<Item | undefined>(undefined);
  readonly from = signal(0);
  readonly scrolledTo: number[] = [];
  readonly scrollTo = (index: number) => void this.scrolledTo.push(index);
  // reads its arguments without a guard, as most consumers do
  readonly sameId = (a: Item, b: Item) => a.id === b.id;
}

describe('NgpCombobox active option in a virtual list', () => {
  afterEach(async () => {
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(listed()).toEqual([]));
  });

  async function setup(items: Item[]) {
    const { fixture } = await render(WindowedItems);
    fixture.componentInstance.items.set(items);
    fixture.detectChanges();
    await openWithArrowDown(items.find(item => !item.disabled)!.id);
    return {
      host: fixture.componentInstance,
      detectChanges: () => fixture.detectChanges(),
    };
  }

  const items = (...ids: string[]): Item[] => ids.map(id => ({ id }));

  it('keeps the active option when the list scrolls after typing', async () => {
    const { host, detectChanges } = await setup(items('a', 'b', 'c', 'd', 'e', 'f'));
    await userEvent.keyboard('x{ArrowDown}{ArrowDown}');
    await waitFor(() => expect(active()).toBe('c'));

    host.from.set(2);
    detectChanges();

    await waitFor(() => expect(listed()).toEqual(['c', 'd', 'e', 'f']));
    expect(active()).toBe('c');
  });

  it('scrolls back to the first option when the user types after scrolling away', async () => {
    const { host, detectChanges } = await setup(items('a', 'b', 'c', 'd', 'e', 'f'));
    host.from.set(2);
    detectChanges();
    await waitFor(() => expect(listed()).toEqual(['c', 'd', 'e', 'f']));
    host.scrolledTo.length = 0;

    await userEvent.keyboard('x');

    await waitFor(() => expect(host.scrolledTo).toEqual([0]));
  });

  it('scrolls back to the first option when the first row in view is disabled', async () => {
    const { host, detectChanges } = await setup([
      ...items('a', 'b'),
      { id: 'c', disabled: true },
      ...items('d', 'e', 'f'),
    ]);
    host.from.set(2);
    detectChanges();
    await waitFor(() => expect(listed()).toEqual(['c', 'd', 'e', 'f']));
    host.scrolledTo.length = 0;

    await userEvent.keyboard('x');

    await waitFor(() => expect(host.scrolledTo).toEqual([0]));
  });

  it('scrolls back to the first option when its value is cleared after scrolling away', async () => {
    const { host, detectChanges } = await setup(items('a', 'b', 'c', 'd', 'e', 'f'));
    host.value.set({ id: 'a' });
    host.from.set(2);
    detectChanges();
    await waitFor(() => expect(listed()).toEqual(['c', 'd', 'e', 'f']));
    host.scrolledTo.length = 0;

    host.value.set(undefined);
    detectChanges();

    await waitFor(() => expect(host.scrolledTo).toEqual([0]));
  });

  it('scrolls to the first result only when it is another option', async () => {
    const { host, detectChanges } = await setup(items('a', 'b'));
    await userEvent.keyboard('x');
    await waitFor(() => expect(host.scrolledTo).toContain(0));
    host.scrolledTo.length = 0;

    host.items.set(items('a', 'b', 'c'));
    detectChanges();
    await waitFor(() => expect(listed()).toEqual(['a', 'b', 'c']));
    // the scroll is deferred to after a render
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    expect(host.scrolledTo).toEqual([]);

    host.items.set(items('new', 'a', 'b', 'c'));
    detectChanges();
    await waitFor(() => expect(host.scrolledTo).toEqual([0]));
    expect(active()).toBe('new');
  });

  it('recovers when a search has no results', async () => {
    const { host, detectChanges } = await setup(items('a', 'b'));
    await userEvent.keyboard('x');
    host.scrolledTo.length = 0;

    host.items.set([]);
    detectChanges();
    await waitFor(() => expect(listed()).toEqual([]));
    // the scroll is deferred to after a render
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    expect(host.scrolledTo).toEqual([]);

    host.items.set(items('c', 'd'));
    detectChanges();
    await waitFor(() => expect(active()).toBe('c'));
  });

  it('does not scroll when the value is cleared as the options run out', async () => {
    const { host, detectChanges } = await setup(items('a', 'b'));
    host.value.set({ id: 'a' });
    detectChanges();
    // the scroll is deferred to after a render
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    host.scrolledTo.length = 0;

    host.value.set(undefined);
    host.items.set([]);
    detectChanges();

    await waitFor(() => expect(listed()).toEqual([]));
    // the scroll is deferred to after a render
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    expect(host.scrolledTo).toEqual([]);
  });

  it('keeps starting from the first option when the first results were disabled', async () => {
    const { host, detectChanges } = await setup(items('x', 'y'));
    await userEvent.keyboard('a');
    host.items.set([{ id: 'a', disabled: true }, { id: 'ab' }]);
    detectChanges();
    await waitFor(() => expect(active()).toBe('ab'));

    host.items.set(items('abc', 'ab'));
    detectChanges();

    await waitFor(() => expect(active()).toBe('abc'));
  });

  it('follows the active option to an index where a disabled option was', async () => {
    const { host, detectChanges } = await setup([{ id: 'a' }, { id: 'b', disabled: true }]);

    host.items.set([{ id: 'new' }, { id: 'a' }, { id: 'b', disabled: true }]);
    detectChanges();

    await waitFor(() => expect(listed()).toEqual(['new', 'a', 'b']));
    expect(active()).toBe('a');
  });

  it('activates the first result when the first option was disabled before the search', async () => {
    const { host, detectChanges } = await setup([{ id: 'x', disabled: true }, { id: 'b' }]);
    await userEvent.keyboard('a');

    host.items.set(items('a', 'ab', 'ac'));
    detectChanges();

    await waitFor(() => expect(listed()).toEqual(['a', 'ab', 'ac']));
    expect(active()).toBe('a');
  });

  it('skips a first result that turns out to be disabled', async () => {
    const { host, detectChanges } = await setup(items('x', 'y'));
    await userEvent.keyboard('a');

    host.items.set([{ id: 'a', disabled: true }, { id: 'ab' }]);
    detectChanges();

    await waitFor(() => expect(listed()).toEqual(['a', 'ab']));
    await waitFor(() => expect(active()).toBe('ab'));
  });

  it('follows the active option when the list becomes shorter than its index', async () => {
    const { host, detectChanges } = await setup(items('a', 'b', 'c', 'd'));
    await userEvent.keyboard('{End}');
    await waitFor(() => expect(active()).toBe('d'));

    host.items.set(items('a', 'd'));
    detectChanges();

    await waitFor(() => expect(listed()).toEqual(['a', 'd']));
    expect(active()).toBe('d');
  });
});
