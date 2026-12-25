import { Dir } from '@angular/cdk/bidi';
import { Component, Directive, signal, ViewEncapsulation } from '@angular/core';
import { By } from '@angular/platform-browser';
import { fireEvent, render, screen } from '@testing-library/angular';
import { userEvent } from '@testing-library/user-event';
import { NgpFormField, NgpLabel } from 'ng-primitives/form-field';
import { describe, expect, it, vi } from 'vitest';
import { provideTagInputConfig } from '../../config/tag-input-config';
import { NgpTagInputField } from '../../tag-input-field/tag-input-field';
import { NgpTagInputItemCell } from '../../tag-input-item-cell/tag-input-item-cell';
import { NgpTagInputItemRemove } from '../../tag-input-item-remove/tag-input-item-remove';
import { NgpTagInputItem } from '../../tag-input-item/tag-input-item';
import { NgpTagInputList } from '../../tag-input-list/tag-input-list';
import { NgpTagInput } from '../tag-input';
import { ngpTagInput, NgpTagInputStateToken, provideTagInputState } from '../tag-input-state';

const imports = [
  NgpTagInput,
  NgpTagInputList,
  NgpTagInputItem,
  NgpTagInputItemCell,
  NgpTagInputItemRemove,
  NgpTagInputField,
  Dir,
];

interface RenderOptions {
  /** The tags the host starts with. */
  tags?: string[];
  /** How the host tracks its loop: `$index` reuses elements by position, `tag` moves them. */
  track?: '$index' | 'tag';
  /** Extra attributes for the root. */
  root?: string;
  /** Extra attributes for each remove button. */
  remove?: string;
  /** Whether the host writes a change back to its value. */
  writeBack?: boolean;
  /** Whether the host binds the value. Without it the tag input keeps the tags itself. */
  bound?: boolean;
  /** Runs at the end of the host's value-change handler. */
  afterChange?: (value: string[], tagInput: NgpTagInput) => void;
  dir?: 'ltr' | 'rtl';
  properties?: Record<string, unknown>;
  providers?: unknown[];
}

async function renderTagInput({
  tags: initial = [],
  track = '$index',
  root = '',
  remove = '',
  writeBack = true,
  bound = true,
  afterChange,
  dir = 'ltr',
  properties = {},
  providers = [],
}: RenderOptions = {}) {
  const tags = signal(initial);
  const changes: string[][] = [];
  const rejected: string[] = [];

  const view = await render(
    `
    <div dir="${dir}">
      <div
        ngpTagInput
        #tagInput="ngpTagInput"
        data-testid="root"
        ${bound ? '[ngpTagInputValue]="tags()"' : '[ngpTagInputDefaultValue]="initial"'}
        (ngpTagInputValueChange)="onChange($event, tagInput)"
        (ngpTagInputRejected)="onRejected($event)"
        ${root}>
        <div ngpTagInputList data-testid="list">
          @for (tag of ${bound ? 'tags()' : 'tagInput.tags()'}; track ${track}) {
            <span ngpTagInputItem [ngpTagInputItemValue]="tag" [attr.data-tag]="tag">
              <span ngpTagInputItemCell>
                {{ tag }}
                <button ngpTagInputItemRemove ${remove}>×</button>
              </span>
            </span>
          }
        </div>
        <input ngpTagInputField aria-label="Tags" />
      </div>
    </div>
    `,
    {
      imports,
      providers,
      componentProperties: {
        tags,
        initial,
        onRejected: (tag: string) => rejected.push(tag),
        onChange: (value: string[], tagInput: NgpTagInput) => {
          changes.push(value);
          if (writeBack) {
            tags.set(value);
          }
          afterChange?.(value, tagInput);
        },
        ...properties,
      },
    },
  );

  const settle = async () => {
    view.fixture.detectChanges();
    await view.fixture.whenStable();
  };

  await settle();

  return {
    ...view,
    tags,
    changes,
    rejected,
    settle,
    user: userEvent.setup(),
    tagInput: view.fixture.debugElement.query(By.directive(NgpTagInput)).injector.get(NgpTagInput),
    field: screen.getByRole('textbox') as HTMLInputElement,
    items: () => Array.from(view.container.querySelectorAll<HTMLElement>('[ngpTagInputItem]')),
    item: (tag: string) => view.container.querySelector<HTMLElement>(`[data-tag="${tag}"]`)!,
    removeButton: (tag: string) =>
      view.container.querySelector<HTMLElement>(`[data-tag="${tag}"] [ngpTagInputItemRemove]`)!,
  };
}

function keydown(element: HTMLElement, init: KeyboardEventInit & { keyCode?: number }) {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
  element.dispatchEvent(event);
  return event;
}

function paste(element: HTMLElement, text: string): ClipboardEvent {
  const clipboardData = new DataTransfer();
  clipboardData.setData('text/plain', text);
  // fireEvent.paste drops clipboardData, so the event is built by hand
  const event = new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true });
  element.dispatchEvent(event);
  return event;
}

describe('NgpTagInput', () => {
  describe('roles and attributes', () => {
    it('should expose the tags as the rows of a grid', async () => {
      const { items } = await renderTagInput({ tags: ['a', 'b'] });

      expect(screen.getByTestId('list')).toHaveAttribute('role', 'grid');
      expect(items()).toHaveLength(2);
      items().forEach(item => {
        expect(item).toHaveAttribute('role', 'row');
        expect(item.firstElementChild).toHaveAttribute('role', 'gridcell');
      });
    });

    it('should expose a list without tags as a group, since a grid needs a row', async () => {
      const { field, user } = await renderTagInput();
      expect(screen.getByTestId('list')).toHaveAttribute('role', 'group');

      await user.type(field, 'a{Enter}');

      expect(screen.getByTestId('list')).toHaveAttribute('role', 'grid');
    });

    it('should describe a tag by the keys that remove it', async () => {
      const { item } = await renderTagInput({ tags: ['a'] });
      expect(item('a')).toHaveAccessibleDescription('Press Delete or Backspace to remove.');
    });

    it('should use the description from the global configuration', async () => {
      const { item } = await renderTagInput({
        tags: ['a'],
        providers: [provideTagInputConfig({ removeDescription: 'Entf entfernt das Tag.' })],
      });
      expect(item('a')).toHaveAccessibleDescription('Entf entfernt das Tag.');
    });

    it.each(['ngpTagInputDisabled', 'ngpTagInputReadonly'])(
      'should not describe a tag that cannot be removed, with %s',
      async root => {
        const { item } = await renderTagInput({ tags: ['a'], root });
        expect(item('a')).not.toHaveAttribute('aria-describedby');
      },
    );

    it('should take the description away when the tag input becomes read-only', async () => {
      const readonly = signal(false);
      const { item, settle } = await renderTagInput({
        tags: ['a'],
        root: `[ngpTagInputReadonly]="readonly()"`,
        properties: { readonly },
      });
      expect(item('a')).toHaveAttribute('aria-describedby');

      readonly.set(true);
      await settle();

      expect(item('a')).not.toHaveAttribute('aria-describedby');
    });

    it('should leave the description out when the configured text is empty', async () => {
      const { item } = await renderTagInput({
        tags: ['a'],
        providers: [provideTagInputConfig({ removeDescription: '' })],
      });
      expect(item('a')).not.toHaveAttribute('aria-describedby');
    });

    it('should take the text of the description out of the page with its last tag', async () => {
      const { removeButton, settle } = await renderTagInput({
        tags: ['a', 'b'],
        providers: [provideTagInputConfig({ removeDescription: 'Only while a tag is here.' })],
      });

      fireEvent.click(removeButton('a'));
      await settle();
      expect(document.body).toHaveTextContent('Only while a tag is here.');

      fireEvent.click(removeButton('b'));
      await settle();
      expect(document.body).not.toHaveTextContent('Only while a tag is here.');
    });

    it('should keep one tab stop in the list', async () => {
      const { items } = await renderTagInput({ tags: ['a', 'b', 'c'] });

      expect(items().map(item => item.getAttribute('tabindex'))).toEqual(['0', '-1', '-1']);
    });

    it('should keep the remove button out of the tab order and out of form submission', async () => {
      const { removeButton } = await renderTagInput({ tags: ['a'] });

      expect(removeButton('a')).toHaveAttribute('type', 'button');
      expect(removeButton('a')).toHaveAttribute('tabindex', '-1');
    });

    it('should turn off autocomplete on the field', async () => {
      const { field } = await renderTagInput();
      expect(field).toHaveAttribute('autocomplete', 'off');
    });

    it('should name the field by the label of a form field around it', async () => {
      await render(
        `<div ngpFormField>
          <label ngpLabel>Topics</label>
          <div ngpTagInput>
            <input ngpTagInputField />
          </div>
        </div>`,
        { imports: [...imports, NgpFormField, NgpLabel] },
      );

      expect(screen.getByRole('textbox')).toHaveAccessibleName('Topics');
    });
  });

  describe('value', () => {
    it('should add the typed text on Enter and emit the new value once', async () => {
      const { field, user, changes, settle, items } = await renderTagInput({ tags: ['a'] });

      await user.type(field, 'b{Enter}');
      await settle();

      expect(changes).toEqual([['a', 'b']]);
      expect(items()).toHaveLength(2);
      expect(field.value).toBe('');
    });

    it('should keep a one-way bound value until the host writes it back', async () => {
      const { field, user, changes, settle, items } = await renderTagInput({
        tags: ['a'],
        writeBack: false,
      });

      await user.type(field, 'b{Enter}');
      await user.type(field, 'c{Enter}');
      await settle();

      // each change builds on the bound value, not on a value the host never accepted
      expect(changes).toEqual([
        ['a', 'b'],
        ['a', 'c'],
      ]);
      expect(items()).toHaveLength(1);
    });

    it('should keep both changes when the second comes before the host has rendered the first', async () => {
      const { field, removeButton, changes, settle, items } = await renderTagInput({
        tags: ['a', 'b'],
      });

      // no render in between, as when keys arrive faster than a frame
      field.value = 'c';
      keydown(field, { key: 'Enter' });
      field.value = 'd';
      keydown(field, { key: 'Enter' });
      fireEvent.click(removeButton('a'));
      await settle();

      expect(changes).toEqual([
        ['a', 'b', 'c'],
        ['a', 'b', 'c', 'd'],
        ['b', 'c', 'd'],
      ]);
      expect(items()).toHaveLength(3);
    });

    it('should start from the default value and keep its own value when uncontrolled', async () => {
      const changes: string[][] = [];
      await render(
        `<div ngpTagInput [ngpTagInputDefaultValue]="['a']" (ngpTagInputValueChange)="changes.push($event)">
          <input ngpTagInputField aria-label="Tags" />
        </div>`,
        { imports, componentProperties: { changes } },
      );
      const user = userEvent.setup();

      await user.type(screen.getByRole('textbox'), 'b{Enter}c{Enter}');

      expect(changes).toEqual([
        ['a', 'b'],
        ['a', 'b', 'c'],
      ]);
    });

    it('should let the template render the tags when the value is not bound', async () => {
      const { container, fixture } = await render(
        `<div ngpTagInput #tagInput="ngpTagInput" [ngpTagInputDefaultValue]="['a']">
          <div ngpTagInputList>
            @for (tag of tagInput.tags(); track $index) {
              <span ngpTagInputItem [ngpTagInputItemValue]="tag">{{ tag }}</span>
            }
          </div>
          <input ngpTagInputField aria-label="Tags" />
        </div>`,
        { imports },
      );
      const shown = () =>
        Array.from(container.querySelectorAll('[ngpTagInputItem]')).map(item =>
          item.textContent?.trim(),
        );

      expect(shown()).toEqual(['a']);

      await userEvent.setup().type(screen.getByRole('textbox'), 'b{Enter}');
      fixture.detectChanges();
      await fixture.whenStable();

      expect(shown()).toEqual(['a', 'b']);
    });

    it('should set the value through the directive without emitting when asked not to', async () => {
      const changes: string[][] = [];
      const { fixture } = await render(
        `<div ngpTagInput #tagInput="ngpTagInput" (ngpTagInputValueChange)="changes.push($event)">
          <button (click)="tagInput.setDefaultValue(['z'])">default</button>
          <button (click)="tagInput.setValue(['x'], { emit: false })">silent</button>
          <button (click)="tagInput.setValue(['x', 'y'])">loud</button>
          <output>{{ tagInput.tags().join(' ') }}</output>
          <input ngpTagInputField aria-label="Tags" />
        </div>`,
        { imports, componentProperties: { changes } },
      );
      const shown = async () => {
        fixture.detectChanges();
        await fixture.whenStable();
        return screen.getByRole('status').textContent;
      };

      fireEvent.click(screen.getByText('default'));
      expect(await shown()).toBe('z');
      expect(changes).toEqual([]);

      fireEvent.click(screen.getByText('silent'));
      expect(await shown()).toBe('x');
      expect(changes).toEqual([]);

      fireEvent.click(screen.getByText('loud'));
      expect(await shown()).toBe('x y');
      expect(changes).toEqual([['x', 'y']]);
    });

    it('should follow a default value set after the current value is set again', async () => {
      const changes: string[][] = [];
      const { fixture } = await render(
        `<div ngpTagInput #tagInput="ngpTagInput" [ngpTagInputDefaultValue]="initial" (ngpTagInputValueChange)="changes.push($event)">
          <button (click)="tagInput.setValue(tagInput.tags())">same</button>
          <button (click)="tagInput.setDefaultValue(['z'])">default</button>
          <output>{{ tagInput.tags().join(' ') }}</output>
          <input ngpTagInputField aria-label="Tags" />
        </div>`,
        { imports, componentProperties: { changes, initial: ['a'] } },
      );
      const shown = async () => {
        fixture.detectChanges();
        await fixture.whenStable();
        return screen.getByRole('status').textContent;
      };

      fireEvent.click(screen.getByText('same'));
      expect(await shown()).toBe('a');

      fireEvent.click(screen.getByText('default'));
      expect(await shown()).toBe('z');
      expect(changes).toEqual([]);
    });

    it('should add to a default value set after the current value is set again', async () => {
      const changes: string[][] = [];
      const { fixture } = await render(
        `<div ngpTagInput [ngpTagInputDefaultValue]="initial" (ngpTagInputValueChange)="changes.push($event)">
          <input ngpTagInputField aria-label="Tags" />
        </div>`,
        { imports, componentProperties: { changes, initial: ['a'] } },
      );
      const tagInput = fixture.debugElement
        .query(By.directive(NgpTagInput))
        .injector.get(NgpTagInput);

      // all three before the host renders
      tagInput.setValue(tagInput.tags());
      tagInput.setDefaultValue(['z']);
      tagInput.add('c');

      expect(changes).toEqual([['z', 'c']]);
    });
  });

  describe('adding', () => {
    it('should trim the text', async () => {
      const { field, user, changes } = await renderTagInput();

      await user.type(field, '  spaced  {Enter}');

      expect(changes).toEqual([['spaced']]);
    });

    it('should clear an input of spaces on Enter and add nothing', async () => {
      const { field, user, changes } = await renderTagInput();

      await user.type(field, '   ');
      const enter = keydown(field, { key: 'Enter' });

      expect(enter.defaultPrevented).toBe(true);
      expect(field.value).toBe('');
      expect(changes).toEqual([]);
    });

    it('should leave Enter on an empty input alone', async () => {
      const { field, changes } = await renderTagInput();

      const enter = keydown(field, { key: 'Enter' });

      expect(enter.defaultPrevented).toBe(false);
      expect(changes).toEqual([]);
    });

    it('should tell an input listener on the field that Enter emptied it', async () => {
      const { field, user } = await renderTagInput();
      const seen: string[] = [];
      field.addEventListener('input', () => seen.push(field.value));

      await user.type(field, 'ab{Enter}');

      expect(seen).toEqual(['a', 'ab', '']);
    });

    it('should fire no input event when a refused text stays as it was typed', async () => {
      const { field, user, rejected } = await renderTagInput({
        root: `[ngpTagInputValidate]="validate"`,
        properties: { validate: () => false },
      });
      const seen: string[] = [];
      field.addEventListener('input', () => seen.push(field.value));

      await user.type(field, 'ab{Enter}');

      expect(rejected).toEqual(['ab']);
      expect(field.value).toBe('ab');
      expect(seen).toEqual(['a', 'ab']);
    });

    it('should keep the repeats of a held Enter from the form once the press added a tag', async () => {
      const { field, user, changes } = await renderTagInput();

      await user.type(field, 'a');
      expect(keydown(field, { key: 'Enter' }).defaultPrevented).toBe(true);
      expect(keydown(field, { key: 'Enter', repeat: true }).defaultPrevented).toBe(true);
      expect(keydown(field, { key: 'Enter', repeat: true }).defaultPrevented).toBe(true);
      expect(changes).toEqual([['a']]);

      // a new press on the now empty input belongs to the form again, and so do its repeats
      expect(keydown(field, { key: 'Enter' }).defaultPrevented).toBe(false);
      expect(keydown(field, { key: 'Enter', repeat: true }).defaultPrevented).toBe(false);
    });

    it('should add the typed text when a delimiter is typed, without inserting it', async () => {
      const { field, user, changes } = await renderTagInput();

      await user.type(field, 'a,b,');

      expect(changes).toEqual([['a'], ['a', 'b']]);
      expect(field.value).toBe('');
    });

    it('should swallow a delimiter typed into an empty input', async () => {
      const { field, user, changes } = await renderTagInput();

      await user.type(field, ',');

      expect(field.value).toBe('');
      expect(changes).toEqual([]);
    });

    it('should use the given delimiters', async () => {
      const { field, user, changes } = await renderTagInput({
        root: `[ngpTagInputDelimiters]="[';', ' ']"`,
      });

      await user.type(field, 'a,b;c ');

      expect(changes).toEqual([['a,b'], ['a,b', 'c']]);
    });

    it('should ignore a delimiter that is not one character', async () => {
      const { field, user, changes } = await renderTagInput({
        root: `[ngpTagInputDelimiters]="['', 'Tab']"`,
      });

      await user.type(field, 'abc');
      expect(field.value).toBe('abc');
      expect(keydown(field, { key: 'Tab' }).defaultPrevented).toBe(false);
      expect(changes).toEqual([]);

      // a paste is not split between every character either
      expect(paste(field, 'def').defaultPrevented).toBe(false);
    });

    it('should allow the same tag twice by default', async () => {
      const { field, user, changes } = await renderTagInput();

      await user.type(field, 'a{Enter}a{Enter}');

      expect(changes.at(-1)).toEqual(['a', 'a']);
    });
  });

  describe('transform and validate', () => {
    it('should add the transformed text', async () => {
      const { field, user, changes } = await renderTagInput({
        root: `[ngpTagInputTransform]="transform"`,
        properties: { transform: (text: string) => text.toLowerCase() },
      });

      await user.type(field, 'Angular{Enter}');

      expect(changes).toEqual([['angular']]);
    });

    it('should skip a text the transform empties without rejecting it', async () => {
      const { field, user, changes, rejected } = await renderTagInput({
        root: `[ngpTagInputTransform]="transform"`,
        properties: { transform: (text: string) => text.replace(/#/g, '') },
      });

      await user.type(field, '##{Enter}');

      expect(changes).toEqual([]);
      expect(rejected).toEqual([]);
      expect(field.value).toBe('');
    });

    it('should refuse a tag the validator rejects, keep the text and emit it', async () => {
      const validate = vi.fn((tag: string, tags: readonly string[]) => !tags.includes(tag));
      const { field, user, changes, rejected } = await renderTagInput({
        tags: ['a'],
        root: `[ngpTagInputValidate]="validate"`,
        properties: { validate },
      });

      await user.type(field, 'a{Enter}');

      expect(validate).toHaveBeenCalledWith('a', ['a']);
      expect(changes).toEqual([]);
      expect(rejected).toEqual(['a']);
      expect(field.value).toBe('a');
    });

    it('should validate the transformed text and emit it when refused', async () => {
      const { field, user, rejected } = await renderTagInput({
        tags: ['a'],
        root: `[ngpTagInputTransform]="transform" [ngpTagInputValidate]="validate"`,
        properties: {
          transform: (text: string) => text.toLowerCase(),
          validate: (tag: string, tags: readonly string[]) => !tags.includes(tag),
        },
      });

      await user.type(field, 'A{Enter}');

      expect(rejected).toEqual(['a']);
      // the text stays as it was typed, for the user to change
      expect(field.value).toBe('A');
    });

    describe('a transform that empties a text that is already a tag', () => {
      const root = `[ngpTagInputTransform]="transform"`;
      const properties = {
        transform: (text: string, tags: readonly string[]) => (tags.includes(text) ? '' : text),
      };

      it('should drop an existing tag without rejecting it', async () => {
        const { field, user, changes, rejected } = await renderTagInput({
          tags: ['a'],
          root,
          properties,
        });

        await user.type(field, 'a{Enter}');

        expect(changes).toEqual([]);
        expect(rejected).toEqual([]);
        expect(field.value).toBe('');
      });

      it('should drop the second of two equal pieces of one paste', async () => {
        const { field, changes, rejected } = await renderTagInput({ root, properties });

        paste(field, 'b, b, c');

        expect(changes).toEqual([['b', 'c']]);
        expect(rejected).toEqual([]);
        expect(field.value).toBe('');
      });
    });
  });

  describe('adding from code', () => {
    it('should add a text as Enter does, as one change, and leave the field alone', async () => {
      const { tagInput, field, changes, settle, items } = await renderTagInput({
        tags: ['a'],
        root: `[ngpTagInputTransform]="transform"`,
        properties: { transform: (text: string) => text.toLowerCase() },
      });
      field.value = 'typed';

      expect(tagInput.add('  B ')).toBe(true);
      await settle();

      expect(changes).toEqual([['a', 'b']]);
      expect(items()).toHaveLength(2);
      expect(field.value).toBe('typed');
    });

    it('should emit a refused text and report that it did not become a tag', async () => {
      const { tagInput, changes, rejected } = await renderTagInput({
        tags: ['a'],
        root: `[ngpTagInputValidate]="validate"`,
        properties: { validate: (tag: string, tags: readonly string[]) => !tags.includes(tag) },
      });

      expect(tagInput.add('a')).toBe(false);

      expect(changes).toEqual([]);
      expect(rejected).toEqual(['a']);
    });

    it.each(['ngpTagInputDisabled', 'ngpTagInputReadonly'])(
      'should add nothing with %s',
      async attribute => {
        const { tagInput, changes, rejected } = await renderTagInput({ root: attribute });

        expect(tagInput.add('a')).toBe(false);

        expect(changes).toEqual([]);
        expect(rejected).toEqual([]);
      },
    );

    it('should add a text that holds a delimiter as one tag', async () => {
      const { tagInput, changes } = await renderTagInput();

      expect(tagInput.add('a,b')).toBe(true);

      expect(changes).toEqual([['a,b']]);
    });

    it('should add nothing and emit nothing for an empty text or one the transform empties', async () => {
      const { tagInput, changes, rejected } = await renderTagInput({
        root: `[ngpTagInputTransform]="transform"`,
        properties: { transform: (text: string) => text.replace(/#/g, '') },
      });

      expect(tagInput.add('  ')).toBe(false);
      expect(tagInput.add('##')).toBe(false);

      expect(changes).toEqual([]);
      expect(rejected).toEqual([]);
    });

    it('should focus the field', async () => {
      const { tagInput, field } = await renderTagInput({ tags: ['a'] });

      tagInput.focus();

      expect(field).toHaveFocus();
    });

    describe('before the host has rendered', () => {
      it.each([
        ['a bound value', true],
        ['its own value', false],
      ] as const)('should keep two texts added one after the other, with %s', async (_, bound) => {
        const { tagInput, changes } = await renderTagInput({ tags: ['a'], bound });

        tagInput.add('b');
        tagInput.add('c');

        expect(changes.at(-1)).toEqual(['a', 'b', 'c']);
      });

      it('should build on a bound value set from code', async () => {
        const { tagInput, tags, settle } = await renderTagInput({ tags: ['a'] });

        tagInput.setValue(['x', 'y']);
        tagInput.add('z');
        await settle();

        expect(tags()).toEqual(['x', 'y', 'z']);
      });

      it('should let a bound value set from code replace a text added before it', async () => {
        const { tagInput, tags, settle } = await renderTagInput({ tags: ['a'] });

        tagInput.add('b');
        tagInput.setValue(['x']);
        tagInput.add('z');
        await settle();

        expect(tags()).toEqual(['x', 'z']);
      });

      it('should not build on a bound value set without emitting, which the host never saw', async () => {
        const { tagInput, tags, changes, settle } = await renderTagInput({ tags: ['a'] });

        tagInput.setValue(['x'], { emit: false });
        tagInput.add('z');
        await settle();

        expect(changes).toEqual([['a', 'z']]);
        expect(tags()).toEqual(['a', 'z']);
      });

      it('should keep a text added before a bound value is set without emitting', async () => {
        const { tagInput, tags, settle } = await renderTagInput({ tags: ['a'] });

        tagInput.add('b');
        tagInput.setValue(['x'], { emit: false });
        tagInput.add('z');
        await settle();

        expect(tags()).toEqual(['a', 'b', 'z']);
      });

      it.each([
        ['a bound value', true],
        ['its own value', false],
      ] as const)('should take back a text added just before, with %s', async (_, bound) => {
        const { tagInput, changes, items, settle } = await renderTagInput({ tags: ['a'], bound });
        const before = tagInput.tags();

        tagInput.add('b');
        tagInput.setValue(before);
        await settle();

        expect(changes).toEqual([['a', 'b'], ['a']]);
        expect(items()).toHaveLength(1);
      });

      it('should keep a text added inside the value-change handler, with a bound value', async () => {
        const { tagInput, tags, items, settle } = await renderTagInput({
          tags: ['a'],
          afterChange: (value, tagInput) => value.at(-1) === 'b' && tagInput.add('x'),
        });

        tagInput.add('b');
        await settle();

        expect(tags()).toEqual(['a', 'b', 'x']);
        expect(items()).toHaveLength(3);
      });

      it('should build on a text added inside the value-change handler, with its own value', async () => {
        const { tagInput } = await renderTagInput({
          tags: ['a'],
          bound: false,
          afterChange: (value, tagInput) => value.at(-1) === 'b' && tagInput.add('x'),
        });

        tagInput.add('b');
        tagInput.add('y');

        expect(tagInput.tags()).toEqual(['a', 'b', 'x', 'y']);
      });

      it('should build on a value the value-change handler set without emitting', async () => {
        const { tagInput } = await renderTagInput({
          tags: ['b'],
          bound: false,
          afterChange: (value, tagInput) =>
            value.at(-1) === 'a' && tagInput.setValue([...value].sort(), { emit: false }),
        });

        tagInput.add('a');
        tagInput.add('c');

        expect(tagInput.tags()).toEqual(['a', 'b', 'c']);
      });

      it('should tell a subscriber of each change in order when the value-change handler adds a text', async () => {
        const { tagInput, fixture, changes } = await renderTagInput({
          tags: ['a'],
          afterChange: (value, tagInput) => value.at(-1) === 'b' && tagInput.add('x'),
        });
        const state = fixture.debugElement
          .query(By.directive(NgpTagInput))
          .injector.get(NgpTagInputStateToken)();
        const seen: string[][] = [];
        state.valueChange.subscribe(value => seen.push(value));

        tagInput.add('b');

        const inOrder = [
          ['a', 'b'],
          ['a', 'b', 'x'],
        ];
        expect(changes).toEqual(inOrder);
        expect(seen).toEqual(inOrder);
      });

      it('should show a text added inside the value-change handler at once, with its own value', async () => {
        const inside: string[][] = [];
        const { tagInput } = await renderTagInput({
          tags: ['a'],
          bound: false,
          afterChange: (value, tagInput) => {
            if (value.at(-1) === 'b') {
              tagInput.add('x');
              inside.push(tagInput.tags());
            }
          },
        });

        tagInput.add('b');

        expect(inside).toEqual([['a', 'b', 'x']]);
      });

      it('should tell a subscriber of a text added by a handler that then throws', async () => {
        @Directive({ selector: '[throwingTagInput]', providers: [provideTagInputState()] })
        class ThrowingTagInput {
          readonly state = ngpTagInput({
            onValueChange: (value: string[]) => {
              if (value.length === 1) {
                this.state.add('x');
                throw new Error('thrown by the handler');
              }
            },
          });
        }
        const { fixture } = await render(`<div throwingTagInput></div>`, {
          imports: [ThrowingTagInput],
        });
        const { state } = fixture.debugElement
          .query(By.directive(ThrowingTagInput))
          .injector.get(ThrowingTagInput);
        const received: string[][] = [];
        state.valueChange.subscribe(value => received.push(value));

        expect(() => state.add('a')).toThrow('thrown by the handler');
        expect(received).toEqual([['a', 'x']]);

        state.add('b');
        expect(received).toEqual([
          ['a', 'x'],
          ['a', 'x', 'b'],
        ]);
      });
    });
  });

  describe('paste', () => {
    it('should rewrite the field before it emits a refused piece', async () => {
      const order: string[] = [];
      const { field } = await renderTagInput({
        root: `[ngpTagInputValidate]="validate"`,
        properties: {
          validate: (tag: string) => tag !== 'bad',
          onRejected: (tag: string) => order.push(`rejected ${tag}`),
        },
      });
      field.addEventListener('input', () => order.push(`input ${field.value}`));

      paste(field, 'a, bad');

      expect(order).toEqual(['input bad', 'rejected bad']);
    });

    it('should split a pasted list on the delimiters and on line breaks as one change', async () => {
      const { field, changes } = await renderTagInput({ tags: ['x'] });

      const event = paste(field, 'a, b\nc\r\nd,');

      expect(event.defaultPrevented).toBe(true);
      expect(changes).toEqual([['x', 'a', 'b', 'c', 'd']]);
      expect(field.value).toBe('');
    });

    it('should leave a paste without a separator to the browser', async () => {
      const { field, changes } = await renderTagInput();

      expect(paste(field, 'plain text').defaultPrevented).toBe(false);
      expect(changes).toEqual([]);
    });

    it('should paste into the typed text at the selection', async () => {
      const { field, user, changes } = await renderTagInput();

      await user.type(field, 'ad');
      field.setSelectionRange(1, 1);
      paste(field, 'b,c');

      expect(changes).toEqual([['ab', 'cd']]);
    });

    it('should keep the refused pieces in the input and validate against the pieces before them', async () => {
      const { field, changes, rejected } = await renderTagInput({
        tags: ['a'],
        root: `[ngpTagInputValidate]="validate"`,
        properties: { validate: (tag: string, tags: readonly string[]) => !tags.includes(tag) },
      });

      paste(field, 'a,b,b,c');

      expect(changes).toEqual([['a', 'b', 'c']]);
      expect(rejected).toEqual(['a', 'b']);
      expect(field.value).toBe('a, b');
    });

    it('should keep refused pieces apart when the first delimiter is a line break', async () => {
      const { field, rejected } = await renderTagInput({
        root: `[ngpTagInputDelimiters]="['\n', ' ']" [ngpTagInputValidate]="validate"`,
        properties: { validate: () => false },
      });

      paste(field, 'a b');

      expect(rejected).toEqual(['a', 'b']);
      expect(field.value).toBe('a b');
    });

    it('should keep refused pieces apart when the delimiter is a tab', async () => {
      const allowed = signal(false);
      const { field, changes, settle } = await renderTagInput({
        root: `[ngpTagInputDelimiters]="['\t']" [ngpTagInputValidate]="validate"`,
        properties: { validate: () => allowed() },
      });

      paste(field, 'a\tb');
      expect(field.value).toBe('a\tb');

      allowed.set(true);
      await settle();
      keydown(field, { key: 'Enter' });

      expect(changes).toEqual([['a', 'b']]);
    });
  });

  describe('input methods', () => {
    it('should ignore Enter while composing', async () => {
      const { field, changes } = await renderTagInput();
      field.value = 'にほん';

      const enter = keydown(field, { key: 'Enter', isComposing: true });

      expect(enter.defaultPrevented).toBe(false);
      expect(changes).toEqual([]);
    });

    it('should ignore the Enter that only its key code marks as committing a composition', async () => {
      const { field, changes } = await renderTagInput();
      field.value = 'にほん';

      const enter = keydown(field, { key: 'Enter', keyCode: 229 });

      expect(enter.defaultPrevented).toBe(false);
      expect(changes).toEqual([]);
    });

    it('should still move to the last tag on a Backspace reported with key code 229', async () => {
      const { field, item } = await renderTagInput({ tags: ['a'] });
      field.focus();

      keydown(field, { key: 'Backspace', keyCode: 229 });

      expect(item('a')).toHaveFocus();
    });

    it('should not treat composed text as a typed delimiter', async () => {
      const { field, changes } = await renderTagInput();
      field.value = 'a';

      const event = new InputEvent('beforeinput', {
        inputType: 'insertCompositionText',
        data: ',',
        bubbles: true,
        cancelable: true,
      });
      field.dispatchEvent(event);

      expect(event.defaultPrevented).toBe(false);
      expect(changes).toEqual([]);
    });
  });

  describe('moving between the field and the tags', () => {
    it('should move focus to the last tag on Backspace in an empty input, and remove it on the next press', async () => {
      const { field, item, changes, settle } = await renderTagInput({ tags: ['a', 'b'] });
      field.focus();

      const first = keydown(field, { key: 'Backspace' });

      expect(first.defaultPrevented).toBe(true);
      expect(item('b')).toHaveFocus();
      expect(changes).toEqual([]);

      keydown(item('b'), { key: 'Backspace' });
      await settle();

      expect(changes).toEqual([['a']]);
      expect(item('a')).toHaveFocus();
    });

    it('should leave Backspace alone while the input has text or the key is held', async () => {
      const { field, user } = await renderTagInput({ tags: ['a'] });

      await user.type(field, 'x');
      expect(keydown(field, { key: 'Backspace' }).defaultPrevented).toBe(false);
      expect(field).toHaveFocus();

      field.value = '';
      expect(keydown(field, { key: 'Backspace', repeat: true }).defaultPrevented).toBe(false);
      expect(field).toHaveFocus();
    });

    it('should leave Backspace alone when there is no tag', async () => {
      const { field } = await renderTagInput();
      field.focus();

      expect(keydown(field, { key: 'Backspace' }).defaultPrevented).toBe(false);
      expect(field).toHaveFocus();
    });

    it('should cross between the empty input and the last tag with the arrow keys', async () => {
      const { field, item } = await renderTagInput({ tags: ['a', 'b'] });
      field.focus();

      keydown(field, { key: 'ArrowRight' });
      expect(field).toHaveFocus();

      keydown(field, { key: 'ArrowLeft' });
      expect(item('b')).toHaveFocus();

      keydown(item('b'), { key: 'ArrowRight' });
      expect(field).toHaveFocus();
    });

    it.each(['ltr', 'rtl'] as const)(
      'should move to the previous tag on Arrow Up and to the next on Arrow Down, in a %s layout',
      async dir => {
        const { item, settle } = await renderTagInput({ tags: ['a', 'b', 'c'], dir });
        item('b').focus();

        const down = keydown(item('b'), { key: 'ArrowDown' });
        await settle();

        expect(down.defaultPrevented).toBe(true);
        expect(item('c')).toHaveFocus();
        expect(item('c')).toHaveAttribute('tabindex', '0');

        keydown(item('c'), { key: 'ArrowUp' });
        keydown(item('b'), { key: 'ArrowUp' });
        await settle();

        expect(item('a')).toHaveFocus();
        expect(item('a')).toHaveAttribute('tabindex', '0');
      },
    );

    it('should stay on the first tag on Arrow Up and on the last tag on Arrow Down', async () => {
      const { field, item } = await renderTagInput({ tags: ['a', 'b'] });
      item('a').focus();

      keydown(item('a'), { key: 'ArrowUp' });
      expect(item('a')).toHaveFocus();

      item('b').focus();
      keydown(item('b'), { key: 'ArrowDown' });
      expect(item('b')).toHaveFocus();
      expect(field).not.toHaveFocus();
    });

    it('should leave Arrow Up and Arrow Down to a control inside the tag', async () => {
      const { removeButton } = await renderTagInput({ tags: ['a', 'b'] });
      removeButton('a').focus();

      expect(keydown(removeButton('a'), { key: 'ArrowDown' }).defaultPrevented).toBe(false);
      expect(removeButton('a')).toHaveFocus();
    });

    it('should mirror the arrow keys in a right-to-left layout', async () => {
      const { field, item } = await renderTagInput({ tags: ['a', 'b'], dir: 'rtl' });
      field.focus();

      keydown(field, { key: 'ArrowLeft' });
      expect(field).toHaveFocus();

      keydown(field, { key: 'ArrowRight' });
      expect(item('b')).toHaveFocus();

      // towards the first tag
      keydown(item('b'), { key: 'ArrowRight' });
      expect(item('a')).toHaveFocus();

      keydown(item('a'), { key: 'ArrowLeft' });
      expect(item('b')).toHaveFocus();

      keydown(item('b'), { key: 'ArrowLeft' });
      expect(field).toHaveFocus();
    });

    it('should keep the arrow key in the input while it has text', async () => {
      const { field, user } = await renderTagInput({ tags: ['a'] });

      await user.type(field, 'x');
      keydown(field, { key: 'ArrowLeft' });

      expect(field).toHaveFocus();
    });

    it('should move between the tags with the arrow keys, Home and End', async () => {
      const { item } = await renderTagInput({ tags: ['a', 'b', 'c'] });
      item('a').focus();

      keydown(item('a'), { key: 'ArrowRight' });
      expect(item('b')).toHaveFocus();

      keydown(item('b'), { key: 'End' });
      expect(item('c')).toHaveFocus();

      keydown(item('c'), { key: 'Home' });
      expect(item('a')).toHaveFocus();

      // the list does not wrap
      keydown(item('a'), { key: 'ArrowLeft' });
      expect(item('a')).toHaveFocus();
    });
  });

  describe.each(['$index', 'tag'] as const)('removing, tracked by %s', track => {
    it('should move focus to the next tag when a tag in the middle is removed', async () => {
      const { item, changes, settle } = await renderTagInput({ tags: ['a', 'b', 'c'], track });
      item('b').focus();

      keydown(item('b'), { key: 'Delete' });
      await settle();

      expect(changes).toEqual([['a', 'c']]);
      expect(item('c')).toHaveFocus();
    });

    it('should move focus to the next tag when a tag before it is removed in the same step', async () => {
      const { item, removeButton, tags, settle } = await renderTagInput({
        tags: ['a', 'b', 'c', 'd', 'e'],
        track,
      });
      item('c').focus();

      keydown(item('c'), { key: 'Delete' });
      fireEvent.click(removeButton('a'));
      await settle();

      expect(tags()).toEqual(['b', 'd', 'e']);
      expect(item('d')).toHaveFocus();
    });

    it('should move focus to the next tag when the change handler removes a tag before it', async () => {
      let removeFirst = () => {};
      const { item, removeButton, tags, settle } = await renderTagInput({
        tags: ['a', 'b', 'c', 'd', 'e'],
        track,
        afterChange: value => value.includes('a') && removeFirst(),
      });
      removeFirst = () => fireEvent.click(removeButton('a'));
      item('c').focus();

      keydown(item('c'), { key: 'Delete' });
      await settle();

      expect(tags()).toEqual(['b', 'd', 'e']);
      expect(item('d')).toHaveFocus();
    });

    it('should move focus to the previous tag when the last tag is removed', async () => {
      const { item, changes, settle } = await renderTagInput({ tags: ['a', 'b', 'c'], track });
      item('c').focus();

      keydown(item('c'), { key: 'Delete' });
      await settle();

      expect(changes).toEqual([['a', 'b']]);
      expect(item('b')).toHaveFocus();
    });

    it('should move focus to the input when the only tag is removed', async () => {
      const { item, field, changes, settle } = await renderTagInput({ tags: ['a'], track });
      item('a').focus();

      keydown(item('a'), { key: 'Backspace' });
      await settle();

      expect(changes).toEqual([[]]);
      expect(field).toHaveFocus();
    });

    it('should remove one tag for a held key', async () => {
      const { item, changes, settle } = await renderTagInput({ tags: ['a', 'b', 'c'], track });
      item('a').focus();

      keydown(item('a'), { key: 'Delete' });
      await settle();
      const held = keydown(document.activeElement as HTMLElement, { key: 'Delete', repeat: true });
      await settle();

      expect(held.defaultPrevented).toBe(true);
      expect(changes).toEqual([['b', 'c']]);
    });

    it('should leave focus where it is when a tag is removed with the mouse', async () => {
      const { field, removeButton, changes, settle, items } = await renderTagInput({
        tags: ['a', 'b'],
        track,
      });
      field.focus();

      const press = fireEvent.mouseDown(removeButton('a'));
      fireEvent.click(removeButton('a'));
      await settle();

      // a prevented mousedown is what keeps focus off the button
      expect(press).toBe(false);
      expect(changes).toEqual([['b']]);
      expect(field).toHaveFocus();
      expect(items()).toHaveLength(1);
    });

    it.each([
      { tags: ['a', 'b', 'c'], focused: 'c', tabindex: ['-1', '0'] },
      { tags: ['a', 'b', 'c'], focused: 'b', tabindex: ['0', '-1'] },
    ])(
      'should keep focus on $focused when an earlier tag is removed with the mouse',
      async ({ tags, focused, tabindex }) => {
        const { item, removeButton, changes, settle, items } = await renderTagInput({
          tags,
          track,
        });
        item(focused).focus();

        fireEvent.mouseDown(removeButton('a'));
        fireEvent.click(removeButton('a'));
        await settle();

        expect(changes).toEqual([tags.slice(1)]);
        expect(item(focused)).toHaveFocus();
        expect(items().map(tag => tag.getAttribute('tabindex'))).toEqual(tabindex);
      },
    );

    it('should keep the tab stop on its tag when an earlier tag is removed with the mouse', async () => {
      const { field, item, removeButton, settle } = await renderTagInput({
        tags: ['a', 'b', 'c'],
        track,
      });
      item('c').focus();
      field.focus();

      fireEvent.click(removeButton('a'));
      await settle();

      expect(field).toHaveFocus();
      expect(item('b')).toHaveAttribute('tabindex', '-1');
      expect(item('c')).toHaveAttribute('tabindex', '0');
    });

    it('should keep focus in its tag when it is on a control inside the tag and an earlier tag is removed with the mouse', async () => {
      const { item, removeButton, settle } = await renderTagInput({
        tags: ['a', 'b', 'c', 'd'],
        track,
      });
      item('c').focus();
      removeButton('c').focus();

      fireEvent.click(removeButton('a'));
      await settle();

      expect(item('c').contains(document.activeElement)).toBe(true);
      expect(item('c')).toHaveAttribute('tabindex', '0');
      expect(item('d')).toHaveAttribute('tabindex', '-1');
    });

    it('should keep focus in its tag when another tag holds the tab stop and an earlier tag is removed with the mouse', async () => {
      const { item, removeButton, settle } = await renderTagInput({
        tags: ['a', 'b', 'c', 'd'],
        track,
      });
      item('d').focus();
      removeButton('c').focus();

      fireEvent.click(removeButton('a'));
      await settle();

      expect(item('c').contains(document.activeElement)).toBe(true);
    });

    it('should keep focus on a later tag when two earlier tags are removed in one step', async () => {
      let removedOne = false;
      const { item, removeButton, tags, settle } = await renderTagInput({
        tags: ['a', 'b', 'c', 'd'],
        track,
        afterChange: () => {
          if (!removedOne) {
            removedOne = true;
            fireEvent.click(removeButton('b'));
          }
        },
      });
      item('d').focus();

      fireEvent.click(removeButton('a'));
      await settle();

      expect(tags()).toEqual(['c', 'd']);
      expect(item('d')).toHaveFocus();
      expect(item('d')).toHaveAttribute('tabindex', '0');
    });

    it('should leave focus on its tag when the host keeps the tag removed with the mouse', async () => {
      const { item, removeButton, tags, settle } = await renderTagInput({
        tags: ['a', 'b', 'c'],
        track,
        writeBack: false,
      });
      item('c').focus();

      fireEvent.click(removeButton('a'));
      await settle();

      expect(tags()).toEqual(['a', 'b', 'c']);
      expect(item('c')).toHaveFocus();
      expect(item('c')).toHaveAttribute('tabindex', '0');
    });

    it('should keep focus on a later tag when the change handler throws', async () => {
      @Directive({
        selector: '[throwingTagInput]',
        exportAs: 'throwingTagInput',
        providers: [provideTagInputState()],
      })
      class ThrowingTagInput {
        private thrown = false;
        readonly state = ngpTagInput({
          defaultValue: signal(['a', 'b', 'c', 'd']),
          onValueChange: () => {
            if (!this.thrown) {
              this.thrown = true;
              throw new Error('thrown by the handler');
            }
          },
        });
      }
      const { fixture, container } = await render(
        `
        <div throwingTagInput #host="throwingTagInput">
          <div ngpTagInputList>
            @for (tag of host.state.value(); track ${track}) {
              <span ngpTagInputItem [ngpTagInputItemValue]="tag" [attr.data-tag]="tag">{{ tag }}</span>
            }
          </div>
        </div>
        `,
        { imports: [ThrowingTagInput, NgpTagInputList, NgpTagInputItem] },
      );
      const item = (tag: string) => container.querySelector<HTMLElement>(`[data-tag="${tag}"]`)!;
      const remove = (tag: string) =>
        fixture.debugElement
          .queryAll(By.directive(NgpTagInputItem))
          .map(element => element.injector.get(NgpTagInputItem))
          .find(directive => directive.value() === tag)
          ?.remove();
      const settle = async () => {
        fixture.detectChanges();
        await fixture.whenStable();
      };
      await settle();
      item('d').focus();

      expect(() => remove('a')).toThrow('thrown by the handler');
      await settle();
      expect(item('d')).toHaveFocus();

      remove('b');
      await settle();

      expect(item('d')).toHaveFocus();
      expect(item('d')).toHaveAttribute('tabindex', '0');
    });

    it('should leave focus where the change handler moved it when an earlier tag is removed', async () => {
      const { field, item, removeButton, settle } = await renderTagInput({
        tags: ['a', 'b', 'c'],
        track,
        afterChange: () => field.focus(),
      });
      item('c').focus();

      fireEvent.click(removeButton('a'));
      await settle();

      expect(field).toHaveFocus();
      expect(item('c')).toHaveAttribute('tabindex', '0');
    });

    it('should leave focus on a control inside another tag when the change handler put it there', async () => {
      let moveFocus = () => {};
      const { fixture, item, removeButton, settle } = await renderTagInput({
        tags: ['a', 'b', 'c', 'd'],
        track,
        afterChange: () => moveFocus(),
      });
      moveFocus = () => {
        fixture.detectChanges();
        removeButton('d').focus();
      };
      item('c').focus();

      fireEvent.click(removeButton('a'));
      await settle();

      expect(removeButton('d')).toHaveFocus();
    });

    it('should leave focus where the change handler moved it', async () => {
      const elsewhere = document.createElement('button');
      document.body.append(elsewhere);

      try {
        const { item, settle } = await renderTagInput({
          tags: ['a', 'b', 'c'],
          track,
          afterChange: () => elsewhere.focus(),
        });
        item('b').focus();

        keydown(item('b'), { key: 'Delete' });
        await settle();

        expect(elsewhere).toHaveFocus();
        // Tab comes back to the tag that took its place
        expect(item('c')).toHaveAttribute('tabindex', '0');
      } finally {
        elsewhere.remove();
      }
    });

    it('should leave focus on the field when the change handler moved it there', async () => {
      const { item, field, settle } = await renderTagInput({
        tags: ['a', 'b', 'c'],
        track,
        afterChange: (_, tagInput) => tagInput.focus(),
      });
      item('b').focus();

      keydown(item('b'), { key: 'Delete' });
      await settle();

      expect(field).toHaveFocus();
      expect(item('c')).toHaveAttribute('tabindex', '0');
    });

    it('should leave focus and the tab stop on a tag the change handler focused', async () => {
      let focusFirst = () => {};
      const { item, items, settle } = await renderTagInput({
        tags: ['a', 'b', 'c'],
        track,
        afterChange: () => focusFirst(),
      });
      focusFirst = () => item('a').focus();
      item('b').focus();

      keydown(item('b'), { key: 'Delete' });
      await settle();

      expect(item('a')).toHaveFocus();
      expect(items().map(tag => tag.getAttribute('tabindex'))).toEqual(['0', '-1']);
    });

    it('should keep one tab stop, by position, after the tab stop is removed with the mouse', async () => {
      const { field, item, items, removeButton, settle } = await renderTagInput({
        tags: ['a', 'b', 'c'],
        track,
      });
      item('c').focus();
      field.focus();
      await settle();
      expect(item('c')).toHaveAttribute('tabindex', '0');

      fireEvent.click(removeButton('c'));
      await settle();

      expect(items().map(tag => tag.getAttribute('tabindex'))).toEqual(['-1', '0']);
    });
  });

  describe('removing', () => {
    it('should move focus to the previous tag when the last one is removed inside a shadow root', async () => {
      @Component({
        selector: 'app-shadow-tag-input',
        imports,
        encapsulation: ViewEncapsulation.ShadowDom,
        template: `
          <div [(ngpTagInputValue)]="tags" ngpTagInput>
            <div ngpTagInputList>
              @for (tag of tags(); track $index) {
                <span [ngpTagInputItemValue]="tag" [attr.data-tag]="tag" ngpTagInputItem>
                  {{ tag }}
                </span>
              }
            </div>
            <input ngpTagInputField aria-label="Tags" />
          </div>
        `,
      })
      class ShadowTagInput {
        readonly tags = signal(['a', 'b']);
      }

      const { fixture } = await render(ShadowTagInput);
      const shadowRoot = (fixture.nativeElement as HTMLElement).shadowRoot as ShadowRoot;
      const item = (tag: string) => shadowRoot.querySelector(`[data-tag="${tag}"]`) as HTMLElement;
      await fixture.whenStable();

      // document.activeElement is the shadow host here, not the focused tag
      item('b').focus();
      keydown(item('b'), { key: 'Delete' });
      fixture.detectChanges();
      await fixture.whenStable();

      expect(fixture.componentInstance.tags()).toEqual(['a']);
      expect(shadowRoot.activeElement).toBe(item('a'));
    });

    it('should leave focus where the change handler moved it, out of a shadow root', async () => {
      @Component({
        selector: 'app-shadow-tag-input',
        imports,
        encapsulation: ViewEncapsulation.ShadowDom,
        template: `
          <div [ngpTagInputValue]="tags()" (ngpTagInputValueChange)="onChange($event)" ngpTagInput>
            <div ngpTagInputList>
              @for (tag of tags(); track $index) {
                <span [ngpTagInputItemValue]="tag" [attr.data-tag]="tag" ngpTagInputItem>
                  {{ tag }}
                </span>
              }
            </div>
            <input ngpTagInputField aria-label="Tags" />
          </div>
        `,
      })
      class ShadowTagInput {
        readonly tags = signal(['a', 'b']);

        onChange(tags: string[]): void {
          this.tags.set(tags);
          elsewhere.focus();
        }
      }

      const elsewhere = document.createElement('button');
      document.body.append(elsewhere);

      try {
        const { fixture } = await render(ShadowTagInput);
        const shadowRoot = (fixture.nativeElement as HTMLElement).shadowRoot as ShadowRoot;
        const item = (tag: string) =>
          shadowRoot.querySelector(`[data-tag="${tag}"]`) as HTMLElement;
        await fixture.whenStable();

        item('b').focus();
        keydown(item('b'), { key: 'Delete' });
        fixture.detectChanges();
        await fixture.whenStable();

        expect(elsewhere).toHaveFocus();
      } finally {
        elsewhere.remove();
      }
    });

    it('should give the tab stop to the tag whose remove button the change handler focused', async () => {
      let focusLast = () => {};
      const { item, items, removeButton, settle } = await renderTagInput({
        tags: ['a', 'b', 'c'],
        track: 'tag',
        afterChange: () => focusLast(),
      });
      focusLast = () => removeButton('c').focus();
      item('b').focus();

      keydown(item('b'), { key: 'Delete' });
      await settle();

      expect(removeButton('c')).toHaveFocus();
      expect(items().map(tag => tag.getAttribute('tabindex'))).toEqual(['-1', '0']);
    });

    it('should let a click on the remove button reach the handlers around it', async () => {
      const clicked = vi.fn();
      const { removeButton, changes, settle } = await renderTagInput({
        tags: ['a', 'b'],
        root: `(click)="clicked()"`,
        properties: { clicked },
      });

      fireEvent.click(removeButton('a'));
      await settle();

      expect(changes).toEqual([['b']]);
      expect(clicked).toHaveBeenCalledTimes(1);
    });

    it('should not make the tag active again when its remove button is clicked', async () => {
      const { field, item, removeButton, tags, settle } = await renderTagInput({
        tags: ['a', 'b'],
        writeBack: false,
      });
      field.focus();

      fireEvent.click(removeButton('b'));
      await settle();

      // the host kept the tag, so the tag is still there to take focus if the click reached it
      expect(tags()).toEqual(['a', 'b']);
      expect(field).toHaveFocus();
      expect(item('b')).toHaveAttribute('tabindex', '-1');
    });

    it('should make the tag active on a press that follows a click on its remove button', async () => {
      const { field, item, removeButton, settle } = await renderTagInput({
        tags: ['a', 'b'],
        writeBack: false,
      });
      field.focus();
      fireEvent.click(removeButton('b'));
      await settle();

      fireEvent.click(item('b'));
      await settle();

      expect(item('b')).toHaveFocus();
      expect(item('b')).toHaveAttribute('tabindex', '0');
    });

    it('should remove nothing for a tag that is not in the value', async () => {
      const changes: string[][] = [];
      await render(
        `
        <div ngpTagInput [ngpTagInputValue]="['a']" (ngpTagInputValueChange)="changes.push($event)">
          <div ngpTagInputList>
            <span ngpTagInputItem ngpTagInputItemValue="stray" data-testid="stray">stray</span>
          </div>
          <input ngpTagInputField aria-label="Tags" />
        </div>
        `,
        { imports, componentProperties: { changes } },
      );
      screen.getByTestId('stray').focus();

      keydown(screen.getByTestId('stray'), { key: 'Delete' });

      expect(changes).toEqual([]);
    });

    it('should leave focus on the second of two equal tags when the host keeps the first', async () => {
      const { items, tags, settle } = await renderTagInput({
        tags: ['a', 'a'],
        writeBack: false,
      });
      items()[1].focus();

      fireEvent.click(items()[0].querySelector('button')!);
      await settle();

      expect(tags()).toEqual(['a', 'a']);
      expect(items()[1]).toHaveFocus();
    });

    it('should leave focus on the second of two equal tags when the host writes back a copy of both', async () => {
      let keep = () => {};
      const { items, tags, settle } = await renderTagInput({
        tags: ['a', 'a'],
        writeBack: false,
        afterChange: () => keep(),
      });
      keep = () => tags.set(['a', 'a']);
      items()[1].focus();

      fireEvent.click(items()[0].querySelector('button')!);
      await settle();

      expect(tags()).toEqual(['a', 'a']);
      expect(items()[1]).toHaveFocus();
    });

    it('should remove the tag at the position of the item when two tags are equal', async () => {
      const { items, changes, settle } = await renderTagInput({ tags: ['a', 'b', 'a'] });

      fireEvent.click(items()[2].querySelector('button')!);
      await settle();

      expect(changes).toEqual([['a', 'b']]);
    });

    it('should remove the tag an item shows when the host renders the tags in another order', async () => {
      const tags = signal(['a', 'b', 'c']);
      const changes: string[][] = [];
      const { container } = await render(
        `<div ngpTagInput [ngpTagInputValue]="tags()" (ngpTagInputValueChange)="changes.push($event)">
          <div ngpTagInputList>
            @for (tag of tags().slice().reverse(); track tag) {
              <span ngpTagInputItem [ngpTagInputItemValue]="tag" [attr.data-tag]="tag">
                <button ngpTagInputItemRemove>×</button>
              </span>
            }
          </div>
          <input ngpTagInputField aria-label="Tags" />
        </div>`,
        { imports, componentProperties: { tags, changes } },
      );

      fireEvent.click(container.querySelector('[data-tag="c"] button')!);

      expect(changes).toEqual([['a', 'b']]);
    });

    it('should hand the tab stop to the tag at the same position after the host reorders the tags', async () => {
      const { field, item, items, removeButton, tags, settle } = await renderTagInput({
        tags: ['a', 'b', 'c'],
        track: 'tag',
      });
      // the elements move, so their order on screen no longer matches the order they were made in
      tags.set(['b', 'c', 'a']);
      await settle();
      item('b').focus();
      field.focus();

      fireEvent.click(removeButton('b'));
      await settle();

      expect(items().map(tag => tag.dataset['tag'])).toEqual(['c', 'a']);
      expect(items().map(tag => tag.getAttribute('tabindex'))).toEqual(['0', '-1']);
    });

    describe('two removals before the host has rendered', () => {
      async function renderItems(tags: string[]) {
        const view = await renderTagInput({ tags });

        return {
          ...view,
          directives: view.fixture.debugElement
            .queryAll(By.directive(NgpTagInputItem))
            .map(item => item.injector.get(NgpTagInputItem)),
        };
      }

      it('should remove the tag each item shows when two of the tags are equal', async () => {
        const { directives, changes, settle } = await renderItems(['x', 'a', 'b', 'a']);

        directives[0].remove();
        directives[3].remove();
        await settle();

        expect(changes).toEqual([
          ['a', 'b', 'a'],
          ['a', 'b'],
        ]);
      });

      it('should remove a tag once when its item is removed twice', async () => {
        const { directives, changes, settle } = await renderItems(['a', 'a', 'b']);

        directives[0].remove();
        directives[0].remove();
        await settle();

        expect(changes).toEqual([['a', 'b']]);
      });

      it('should remove both tags when the first of two removed items comes later', async () => {
        const { directives, changes, settle } = await renderItems(['a', 'b', 'c', 'd']);

        directives[2].remove();
        directives[1].remove();
        await settle();

        expect(changes.at(-1)).toEqual(['a', 'd']);
      });
    });

    it.each(['$index', 'tag'] as const)(
      'should remove a second tag when the host renders inside its change handler, tracked by %s',
      async track => {
        let render = () => {};
        const { fixture, changes } = await renderTagInput({
          tags: ['a', 'b', 'c'],
          track,
          afterChange: () => render(),
        });
        // the host's own view, as a host that calls detectChanges() on its change detector
        render = () => fixture.changeDetectorRef.detectChanges();
        const first = () =>
          fixture.debugElement.query(By.directive(NgpTagInputItem)).injector.get(NgpTagInputItem);

        first().remove();
        first().remove();

        expect(changes).toEqual([['b', 'c'], ['c']]);
      },
    );

    describe.each(['$index', 'tag'] as const)('tracked by %s', track => {
      it.each([
        { removed: ['c', 'b', 'd'], left: ['a', 'e'], focused: 'e' },
        { removed: ['c', 'a', 'd'], left: ['b', 'e'], focused: 'e' },
        { removed: ['b', 'a', 'c'], left: ['d', 'e'], focused: 'd' },
      ])(
        'should move focus to the next tag left when the host renders inside its change handler, removing $removed',
        async ({ removed, left, focused }) => {
          let render = () => {};
          const { fixture, item, tags, settle } = await renderTagInput({
            tags: ['a', 'b', 'c', 'd', 'e'],
            track,
            afterChange: () => render(),
          });
          render = () => fixture.changeDetectorRef.detectChanges();
          const remove = (tag: string) =>
            fixture.debugElement
              .queryAll(By.directive(NgpTagInputItem))
              .map(element => element.injector.get(NgpTagInputItem))
              .find(directive => directive.value() === tag)
              ?.remove();
          item(removed[0]).focus();

          removed.forEach(remove);
          await settle();

          expect(tags()).toEqual(left);
          expect(item(focused)).toHaveFocus();
        },
      );

      it('should move focus to a tag left when the tag that kept focus is removed after the host rendered', async () => {
        let render = () => {};
        const { fixture, item, tags, settle } = await renderTagInput({
          tags: ['a', 'b', 'c', 'd'],
          track,
          afterChange: () => render(),
        });
        render = () => fixture.changeDetectorRef.detectChanges();
        const remove = (tag: string) =>
          fixture.debugElement
            .queryAll(By.directive(NgpTagInputItem))
            .map(element => element.injector.get(NgpTagInputItem))
            .find(directive => directive.value() === tag)
            ?.remove();
        item('d').focus();

        remove('a');
        remove('d');
        await settle();

        expect(tags()).toEqual(['b', 'c']);
        expect(item('c')).toHaveFocus();
      });
    });
  });

  describe('disabled', () => {
    it('should disable the field, the tags and the remove buttons', async () => {
      const { field, item, removeButton } = await renderTagInput({
        tags: ['a'],
        root: `ngpTagInputDisabled`,
      });

      expect(screen.getByTestId('root')).toHaveAttribute('data-disabled');
      expect(field).toBeDisabled();
      expect(item('a')).toHaveAttribute('aria-disabled', 'true');
      expect(item('a')).toHaveAttribute('data-disabled');
      expect(item('a')).toHaveAttribute('tabindex', '-1');
      expect(removeButton('a')).toBeDisabled();
    });

    it('should keep a disabled tag from taking focus on a mouse press', async () => {
      const { item } = await renderTagInput({ tags: ['a'], root: `ngpTagInputDisabled` });

      expect(fireEvent.mouseDown(item('a'))).toBe(false);
    });

    it('should not remove a tag while disabled', async () => {
      const { item, changes } = await renderTagInput({ tags: ['a'], root: `ngpTagInputDisabled` });

      keydown(item('a'), { key: 'Delete' });

      expect(changes).toEqual([]);
    });

    it('should follow setDisabled', async () => {
      const { fixture } = await render(
        `<div ngpTagInput #tagInput="ngpTagInput">
          <button (click)="tagInput.setDisabled(true)">disable</button>
          <input ngpTagInputField aria-label="Tags" />
        </div>`,
        { imports },
      );

      fireEvent.click(screen.getByText('disable'));
      fixture.detectChanges();
      await fixture.whenStable();

      expect(screen.getByRole('textbox')).toBeDisabled();
    });

    it('should give the list a tab stop when a tag input that started disabled is enabled', async () => {
      const disabled = signal(true);
      const { items, settle } = await renderTagInput({
        tags: ['a', 'b'],
        root: `[ngpTagInputDisabled]="disabled()"`,
        properties: { disabled },
      });
      expect(items().map(item => item.getAttribute('tabindex'))).toEqual(['-1', '-1']);

      disabled.set(false);
      await settle();

      expect(items().map(item => item.getAttribute('tabindex'))).toEqual(['0', '-1']);
    });
  });

  describe('read-only', () => {
    const root = `ngpTagInputReadonly`;

    it('should mark the root and the field', async () => {
      const { field } = await renderTagInput({ tags: ['a'], root });

      expect(screen.getByTestId('root')).toHaveAttribute('data-readonly');
      expect(field).toHaveAttribute('readonly');
      expect(field).toHaveAttribute('data-readonly');
    });

    it('should keep the tags focusable and leave Delete and Backspace on a tag without effect', async () => {
      const { item, changes, settle } = await renderTagInput({ tags: ['a', 'b'], root });
      item('b').focus();
      expect(item('b')).toHaveFocus();
      expect(item('b')).not.toHaveAttribute('aria-disabled');

      keydown(item('b'), { key: 'Delete' });
      keydown(item('b'), { key: 'Backspace' });
      await settle();

      expect(changes).toEqual([]);
      expect(item('b')).toHaveFocus();
    });

    it('should still let the keyboard reach the tags from the field', async () => {
      const { field, item } = await renderTagInput({ tags: ['a'], root });
      field.focus();

      keydown(field, { key: 'Backspace' });

      expect(item('a')).toHaveFocus();
    });

    it('should disable the remove button', async () => {
      const { removeButton, changes } = await renderTagInput({ tags: ['a'], root });

      expect(removeButton('a')).toBeDisabled();
      expect(removeButton('a')).toHaveAttribute('data-disabled');

      fireEvent.click(removeButton('a'));
      expect(changes).toEqual([]);
    });

    it('should add nothing on Enter, a delimiter or a paste, and keep the text', async () => {
      const { field, changes } = await renderTagInput({ root });
      field.value = 'a';

      expect(keydown(field, { key: 'Enter' }).defaultPrevented).toBe(false);

      const delimiter = new InputEvent('beforeinput', {
        inputType: 'insertText',
        data: ',',
        bubbles: true,
        cancelable: true,
      });
      field.dispatchEvent(delimiter);
      expect(delimiter.defaultPrevented).toBe(false);

      expect(paste(field, 'b,c').defaultPrevented).toBe(false);

      expect(changes).toEqual([]);
      expect(field.value).toBe('a');
    });

    it('should follow setReadonly on the directive and on the state', async () => {
      const { tagInput, fixture, field, settle } = await renderTagInput({ tags: ['a'] });
      const state = fixture.debugElement
        .query(By.directive(NgpTagInput))
        .injector.get(NgpTagInputStateToken)();

      tagInput.setReadonly(true);
      await settle();

      expect(state.readonly()).toBe(true);
      expect(screen.getByTestId('root')).toHaveAttribute('data-readonly');
      expect(field).toHaveAttribute('readonly');
      expect(tagInput.add('b')).toBe(false);

      state.setReadonly(false);
      await settle();

      expect(screen.getByTestId('root')).not.toHaveAttribute('data-readonly');
      expect(field).not.toHaveAttribute('readonly');
      expect(tagInput.add('b')).toBe(true);
    });
  });

  describe('remove button name', () => {
    it('should name the button after its tag by default', async () => {
      const { removeButton } = await renderTagInput({ tags: ['a'] });
      expect(removeButton('a')).toHaveAttribute('aria-label', 'Remove a');
    });

    it('should follow the tag when the element is reused for another tag', async () => {
      const { items, tags, settle } = await renderTagInput({ tags: ['a', 'b'] });

      tags.set(['b']);
      await settle();

      expect(items()[0].querySelector('button')).toHaveAttribute('aria-label', 'Remove b');
    });

    it('should use the label given on the button', async () => {
      const { removeButton } = await renderTagInput({
        tags: ['a'],
        remove: `[ngpTagInputItemRemoveLabel]="label"`,
        properties: { label: (tag: string) => `${tag} entfernen` },
      });
      expect(removeButton('a')).toHaveAttribute('aria-label', 'a entfernen');
    });

    it('should use the label from the global configuration', async () => {
      const { removeButton } = await renderTagInput({
        tags: ['a'],
        providers: [provideTagInputConfig({ removeLabel: tag => `Supprimer ${tag}` })],
      });
      expect(removeButton('a')).toHaveAttribute('aria-label', 'Supprimer a');
    });

    it('should take the name from the label when an aria-label is written on the button', async () => {
      const { removeButton } = await renderTagInput({
        tags: ['a'],
        remove: `aria-label="Delete tag"`,
      });
      expect(removeButton('a')).toHaveAttribute('aria-label', 'Remove a');
    });

    it('should leave an aria-labelledby on the button, which names it', async () => {
      const label = document.createElement('span');
      label.id = 'remove-label';
      label.textContent = 'Delete tag';
      document.body.append(label);

      try {
        const { removeButton } = await renderTagInput({
          tags: ['a'],
          remove: `aria-labelledby="remove-label"`,
        });

        expect(removeButton('a')).toHaveAttribute('aria-labelledby', 'remove-label');
        expect(removeButton('a')).toHaveAccessibleName('Delete tag');
      } finally {
        label.remove();
      }
    });
  });

  it('should raise no error while it mounts and unmounts', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    try {
      const { fixture, item, settle } = await renderTagInput({ tags: ['a', 'b'] });
      item('a').focus();
      keydown(item('a'), { key: 'Delete' });
      // destroyed before the focus move that follows a removal has run
      fixture.destroy();
      await settle();

      expect(consoleError).not.toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
    }
  });

  describe('one tag input inside another', () => {
    it('should add the text of each field to its own tag input', async () => {
      const { fixture } = await render(
        `<div ngpTagInput #outer="ngpTagInput" [ngpTagInputDefaultValue]="['a']">
          <output data-testid="outer">{{ outer.tags().join(' ') }}</output>
          <div ngpTagInput #inner="ngpTagInput" [ngpTagInputDefaultValue]="['b']">
            <output data-testid="inner">{{ inner.tags().join(' ') }}</output>
            <input ngpTagInputField aria-label="Inner" />
          </div>
          <input ngpTagInputField aria-label="Outer" />
        </div>`,
        { imports },
      );
      const user = userEvent.setup();

      await user.type(screen.getByLabelText('Outer'), 'x{Enter}');
      await user.type(screen.getByLabelText('Inner'), 'y{Enter}');
      fixture.detectChanges();

      expect(screen.getByTestId('outer')).toHaveTextContent('a x');
      expect(screen.getByTestId('inner')).toHaveTextContent('b y');
    });

    it('should keep the remove button of a tag on that tag when the tag holds a tag input', async () => {
      const { fixture } = await render(
        `<div ngpTagInput #outer="ngpTagInput" [ngpTagInputDefaultValue]="['a']">
          <output>{{ outer.tags().join(' ') }}</output>
          <div ngpTagInputList aria-label="Outer">
            @for (tag of outer.tags(); track $index) {
              <span ngpTagInputItem [ngpTagInputItemValue]="tag">
                <button ngpTagInputItemRemove data-testid="remove">×</button>
                <div ngpTagInput #inner="ngpTagInput" [ngpTagInputDefaultValue]="['b']">
                  <div ngpTagInputList aria-label="Inner">
                    @for (held of inner.tags(); track $index) {
                      <span ngpTagInputItem [ngpTagInputItemValue]="held">{{ held }}</span>
                    }
                  </div>
                </div>
              </span>
            }
          </div>
        </div>`,
        { imports },
      );
      await fixture.whenStable();

      expect(screen.getByTestId('remove')).toHaveAccessibleName('Remove a');

      fireEvent.click(screen.getByTestId('remove'));
      fixture.detectChanges();

      expect(screen.getByRole('status').textContent).toBe('');
    });

    it('should not make a tag active when the remove button of a tag inside it is clicked', async () => {
      const { fixture } = await render(
        `<div ngpTagInput #outer="ngpTagInput" [ngpTagInputDefaultValue]="['a']">
          <div ngpTagInputList aria-label="Outer">
            @for (tag of outer.tags(); track $index) {
              <span ngpTagInputItem [ngpTagInputItemValue]="tag">
                <div ngpTagInput #inner="ngpTagInput" [ngpTagInputDefaultValue]="['b', 'c']">
                  <output>{{ inner.tags().join(' ') }}</output>
                  <div ngpTagInputList aria-label="Inner">
                    @for (held of inner.tags(); track $index) {
                      <span ngpTagInputItem [ngpTagInputItemValue]="held">
                        {{ held }}
                        <button ngpTagInputItemRemove [attr.data-testid]="'remove-' + held">×</button>
                      </span>
                    }
                  </div>
                </div>
              </span>
            }
          </div>
          <input ngpTagInputField aria-label="Field" />
        </div>`,
        { imports },
      );
      await fixture.whenStable();
      const field = screen.getByLabelText('Field');
      field.focus();

      fireEvent.click(screen.getByTestId('remove-b'));
      fixture.detectChanges();
      await fixture.whenStable();

      expect(screen.getByRole('status')).toHaveTextContent('c');
      expect(field).toHaveFocus();
    });
  });
});
