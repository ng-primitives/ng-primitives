import { Component, computed, signal } from '@angular/core';
import { render, screen, waitFor } from '@testing-library/angular';
import {
  NgpSelect,
  NgpSelectDropdown,
  NgpSelectInput,
  NgpSelectList,
  NgpSelectOption,
  NgpSelectPortal,
} from 'ng-primitives/select';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';

@Component({
  template: `
    <div
      [ngpSelectValue]="value()"
      (ngpSelectValueChange)="value.set($any($event))"
      (ngpSelectOpenChange)="onOpenChange($event)"
      ngpSelect
      aria-haspopup="dialog"
      data-testid="select"
    >
      {{ value() }}
      <div *ngpSelectPortal ngpSelectDropdown>
        <input
          [value]="query()"
          (input)="query.set($any($event.target).value)"
          ngpSelectInput
          data-testid="search"
        />
        <div ngpSelectList>
          @for (option of filtered(); track option) {
            <div [ngpSelectOptionValue]="option" ngpSelectOption>{{ option }}</div>
          }
        </div>
      </div>
    </div>
  `,
  imports: [
    NgpSelect,
    NgpSelectDropdown,
    NgpSelectInput,
    NgpSelectList,
    NgpSelectOption,
    NgpSelectPortal,
  ],
})
class SearchableSelect {
  readonly options = signal(['banana', 'apple', 'cherry']);
  readonly query = signal('');
  readonly value = signal<string | undefined>(undefined);

  // matches that start with the query rank first, as a relevance filter does
  readonly filtered = computed(() => {
    const matches = this.options().filter(option => option.includes(this.query()));
    return [
      ...matches.filter(option => option.startsWith(this.query())),
      ...matches.filter(option => !option.startsWith(this.query())),
    ];
  });

  onOpenChange(open: boolean): void {
    if (open) {
      this.query.set('');
    }
  }
}

const listed = () => screen.queryAllByRole('option').map(option => option.textContent?.trim());
const active = () => document.querySelector('[ngpSelectOption][data-active]')?.textContent?.trim();

async function openSelect(expected: string): Promise<void> {
  screen.getByTestId('select').focus();
  await userEvent.keyboard('{Enter}');
  await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId('search')));
  await waitFor(() => expect(active()).toBe(expected));
}

describe('NgpSelect active option after a search', () => {
  afterEach(async () => {
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(listed()).toEqual([]));
  });

  it('activates the first match when typing re-ranks the options', async () => {
    const { fixture } = await render(SearchableSelect);
    await openSelect('banana');

    await userEvent.keyboard('a');

    await waitFor(() => expect(listed()).toEqual(['apple', 'banana']));
    await waitFor(() => expect(active()).toBe('apple'));
    await userEvent.keyboard('{Enter}');
    expect(fixture.componentInstance.value()).toBe('apple');
  });

  it('activates the first option when clearing the search widens the options around the value', async () => {
    const { fixture } = await render(SearchableSelect);
    fixture.componentInstance.value.set('cherry');
    fixture.detectChanges();
    await openSelect('cherry');
    await userEvent.keyboard('ch');
    await waitFor(() => expect(listed()).toEqual(['cherry']));

    await userEvent.keyboard('{Backspace}{Backspace}');

    await waitFor(() => expect(listed()).toEqual(['banana', 'apple', 'cherry']));
    await waitFor(() => expect(active()).toBe('banana'));
  });

  it('activates the first option when it reopens with a search left from before', async () => {
    const { fixture } = await render(SearchableSelect);
    fixture.componentInstance.query.set('cherry');
    fixture.detectChanges();

    await openSelect('banana');
  });

  it('follows the active option again once the search was answered', async () => {
    const { fixture } = await render(SearchableSelect);
    await openSelect('banana');
    await userEvent.keyboard('a');
    await waitFor(() => expect(active()).toBe('apple'));

    fixture.componentInstance.options.set(['acerola', 'banana', 'apple']);
    fixture.detectChanges();

    await waitFor(() => expect(listed()).toEqual(['acerola', 'apple', 'banana']));
    expect(active()).toBe('apple');
  });

  it('follows the active option when the user moved away and back after typing', async () => {
    const { fixture } = await render(SearchableSelect);
    fixture.componentInstance.options.set(['apple', 'banana']);
    fixture.detectChanges();
    await openSelect('apple');
    await userEvent.keyboard('a');
    await userEvent.keyboard('{ArrowDown}');
    await waitFor(() => expect(active()).toBe('banana'));
    await userEvent.keyboard('{ArrowUp}');
    await waitFor(() => expect(active()).toBe('apple'));

    fixture.componentInstance.options.set(['acerola', 'apple', 'banana']);
    fixture.detectChanges();

    await waitFor(() => expect(listed()).toEqual(['acerola', 'apple', 'banana']));
    expect(active()).toBe('apple');
  });
});

interface Item {
  id: string;
  disabled?: boolean;
}

@Component({
  template: `
    <div
      [ngpSelectOptions]="items()"
      [ngpSelectCompareWith]="sameId"
      ngpSelect
      data-testid="select"
    >
      <div *ngpSelectPortal ngpSelectDropdown>
        <input ngpSelectInput data-testid="search" />
        <div ngpSelectList>
          @for (item of items().slice(from(), from() + 4); track item.id) {
            <div
              [ngpSelectOptionValue]="item"
              [ngpSelectOptionIndex]="from() + $index"
              [ngpSelectOptionDisabled]="!!item.disabled"
              ngpSelectOption
            >
              {{ item.id }}
            </div>
          }
        </div>
      </div>
    </div>
  `,
  imports: [
    NgpSelect,
    NgpSelectDropdown,
    NgpSelectInput,
    NgpSelectList,
    NgpSelectOption,
    NgpSelectPortal,
  ],
})
class WindowedItems {
  readonly items = signal<Item[]>([]);
  readonly from = signal(0);
  // reads its arguments without a guard, as most consumers do
  readonly sameId = (a: Item, b: Item) => a.id === b.id;
}

describe('NgpSelect active option in a virtual list', () => {
  afterEach(async () => {
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(listed()).toEqual([]));
  });

  async function setup(items: Item[]) {
    const { fixture } = await render(WindowedItems);
    fixture.componentInstance.items.set(items);
    fixture.detectChanges();
    await openSelect(items.find(item => !item.disabled)!.id);
    return {
      host: fixture.componentInstance,
      detectChanges: () => fixture.detectChanges(),
    };
  }

  const items = (...ids: string[]): Item[] => ids.map(id => ({ id }));

  it('keeps the active option when the list scrolls after typing', async () => {
    const { host, detectChanges } = await setup(items('a', 'b', 'c', 'd', 'e', 'f'));
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    await waitFor(() => expect(active()).toBe('c'));
    await userEvent.keyboard('x');

    host.from.set(2);
    detectChanges();

    await waitFor(() => expect(listed()).toEqual(['c', 'd', 'e', 'f']));
    expect(active()).toBe('c');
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
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
    await waitFor(() => expect(active()).toBe('d'));

    host.items.set(items('a', 'd'));
    detectChanges();

    await waitFor(() => expect(listed()).toEqual(['a', 'd']));
    expect(active()).toBe('d');
  });
});
