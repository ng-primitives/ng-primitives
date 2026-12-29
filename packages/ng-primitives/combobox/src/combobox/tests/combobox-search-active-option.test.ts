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

  // matches that start with the query rank first, as a relevance filter does
  readonly filtered = computed(() => {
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
    expect(search.value()).toBe('apple');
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
    expect(search.value()).toBe('apple');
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
    expect(search.value()).toBe('alpha');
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

    expect(search.value()).toBe('banana');
  });

  it('follows the active option again once the search was answered', async () => {
    const search = await renderSearch(component);
    await openWithArrowDown('banana');
    await userEvent.keyboard('a');
    await waitFor(() => expect(active()).toBe('apple'));

    search.options.set(['acerola', 'banana', 'apple']);
    fixture.detectChanges();

    await waitFor(() => expect(listed()).toEqual(['acerola', 'apple', 'banana']));
    expect(active()).toBe('apple');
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
});
