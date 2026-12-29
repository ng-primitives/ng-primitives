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
});
