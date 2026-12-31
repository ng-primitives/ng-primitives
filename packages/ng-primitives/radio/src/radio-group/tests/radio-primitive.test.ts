import { Dir } from '@angular/cdk/bidi';
import { Component, input, ViewEncapsulation } from '@angular/core';
import { By } from '@angular/platform-browser';
import { createEvent, fireEvent, render } from '@testing-library/angular';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { userEvent as browserEvent } from 'vitest/browser';
import { NgpRadioIndicator } from '../../radio-indicator/radio-indicator';
import { NgpRadioItem } from '../../radio-item/radio-item';
import { NgpRadioGroup } from '../radio-group';
import { NgpRadioGroupStateToken } from '../radio-group-state';

@Component({
  selector: 'app-shadow-radio',
  imports: [NgpRadioItem],
  template: `
    <div [ngpRadioItemValue]="value()" ngpRadioItem>{{ value() }}</div>
  `,
  encapsulation: ViewEncapsulation.ShadowDom,
})
class ShadowRadio {
  readonly value = input.required<string>();
}

@Component({
  selector: 'app-shadow-field',
  template: `
    <input />
  `,
  encapsulation: ViewEncapsulation.ShadowDom,
})
class ShadowField {}

describe('NgpRadioGroup', () => {
  describe('roles & attributes', () => {
    it('should set role="radiogroup" on the container', async () => {
      const { getByRole } = await render(
        `<div ngpRadioGroup>
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
        </div>`,
        { imports: [NgpRadioGroup, NgpRadioItem] },
      );
      expect(getByRole('radiogroup')).toBeTruthy();
    });

    it('should set role="radio" on each item', async () => {
      const { getAllByRole } = await render(
        `<div ngpRadioGroup>
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2">Two</div>
        </div>`,
        { imports: [NgpRadioGroup, NgpRadioItem] },
      );
      expect(getAllByRole('radio')).toHaveLength(2);
    });

    it('should set to horizontal orientation by default', async () => {
      const { getByRole } = await render(
        `<div ngpRadioGroup>
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
        </div>`,
        { imports: [NgpRadioGroup, NgpRadioItem] },
      );

      expect(getByRole('radiogroup')).toHaveAttribute('data-orientation', 'horizontal');
      expect(getByRole('radiogroup')).toHaveAttribute('aria-orientation', 'horizontal');
    });

    it('should set to vertical orientation', async () => {
      const { getByRole } = await render(
        `<div ngpRadioGroup ngpRadioGroupOrientation="vertical">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
        </div>`,
        { imports: [NgpRadioGroup, NgpRadioItem] },
      );

      expect(getByRole('radiogroup')).toHaveAttribute('data-orientation', 'vertical');
      expect(getByRole('radiogroup')).toHaveAttribute('aria-orientation', 'vertical');
    });

    it('should set data-disabled when the group is disabled', async () => {
      const { getByRole } = await render(
        `<div ngpRadioGroup ngpRadioGroupDisabled>
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
        </div>`,
        { imports: [NgpRadioGroup, NgpRadioItem] },
      );

      expect(getByRole('radiogroup')).toHaveAttribute('data-disabled', '');
    });

    it('should apply a generated id by default', async () => {
      const { getByRole } = await render(
        `<div ngpRadioGroup>
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
        </div>`,
        { imports: [NgpRadioGroup, NgpRadioItem] },
      );

      expect(getByRole('radiogroup').id).toMatch(/^ngp-radio-group-/);
    });

    it('should reflect a custom id', async () => {
      const { getByRole } = await render(
        `<div ngpRadioGroup id="my-radios">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
        </div>`,
        { imports: [NgpRadioGroup, NgpRadioItem] },
      );

      expect(getByRole('radiogroup')).toHaveAttribute('id', 'my-radios');
    });
  });

  describe('selection', () => {
    it('should not select any item by default', async () => {
      const { getByRole } = await render(
        `<div ngpRadioGroup>
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2">Two</div>
        </div>`,
        { imports: [NgpRadioGroup, NgpRadioItem] },
      );

      expect(getByRole('radio', { name: 'One' })).toHaveAttribute('aria-checked', 'false');
      expect(getByRole('radio', { name: 'One' })).not.toHaveAttribute('data-checked');
      expect(getByRole('radio', { name: 'Two' })).toHaveAttribute('aria-checked', 'false');
      expect(getByRole('radio', { name: 'Two' })).not.toHaveAttribute('data-checked');
    });

    it('should select an item when clicked', async () => {
      const valueChange = vi.fn();

      const { getByRole, detectChanges } = await render(
        `<div ngpRadioGroup (ngpRadioGroupValueChange)="valueChange($event)">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2">Two</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { valueChange },
        },
      );

      const radioOne = getByRole('radio', { name: 'One' });
      const radioTwo = getByRole('radio', { name: 'Two' });

      radioOne.click();
      detectChanges();

      expect(radioOne).toHaveAttribute('aria-checked', 'true');
      expect(radioOne).toHaveAttribute('data-checked', '');
      expect(radioTwo).not.toHaveAttribute('aria-checked', 'true');
      expect(radioTwo).not.toHaveAttribute('data-checked');

      expect(valueChange).toHaveBeenCalledWith('1');
      expect(valueChange).toHaveBeenCalledTimes(1);
      expect(radioOne).toHaveFocus();
      expect(radioTwo).not.toHaveFocus();
    });

    it('should move selection to another item when clicked', async () => {
      const valueChange = vi.fn();
      const { getByRole, detectChanges } = await render(
        `<div ngpRadioGroup (ngpRadioGroupValueChange)="valueChange($event)">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2">Two</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { valueChange },
        },
      );

      const radioOne = getByRole('radio', { name: 'One' });
      const radioTwo = getByRole('radio', { name: 'Two' });

      radioOne.click();
      detectChanges();
      radioTwo.click();
      detectChanges();

      expect(radioTwo).toHaveAttribute('data-checked', '');
      expect(radioOne).not.toHaveAttribute('data-checked');
      expect(valueChange).toHaveBeenLastCalledWith('2');
      expect(valueChange).toHaveBeenCalledTimes(2);
    });

    it('should not re-emit when the already-selected item is clicked', async () => {
      const valueChange = vi.fn();
      const { getByRole, detectChanges } = await render(
        `<div ngpRadioGroup (ngpRadioGroupValueChange)="valueChange($event)">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2">Two</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { valueChange },
        },
      );

      const radioOne = getByRole('radio', { name: 'One' });
      radioOne.click();
      detectChanges();
      radioOne.click();
      detectChanges();

      expect(valueChange).toHaveBeenCalledTimes(1);
    });

    it('should reflect the selected item when the value input is set', async () => {
      const { getByRole, detectChanges } = await render(
        `<div ngpRadioGroup [(ngpRadioGroupValue)]="value">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2">Two</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { value: '1' },
        },
      );

      detectChanges();

      expect(getByRole('radio', { name: 'One' })).toHaveAttribute('aria-checked', 'true');
      expect(getByRole('radio', { name: 'One' })).toHaveAttribute('data-checked', '');
      expect(getByRole('radio', { name: 'Two' })).not.toHaveAttribute('data-checked');
    });

    it('should start selected from defaultValue in uncontrolled mode', async () => {
      const valueChange = vi.fn();
      const { getByRole, detectChanges } = await render(
        `<div ngpRadioGroup ngpRadioGroupDefaultValue="2" (ngpRadioGroupValueChange)="valueChange($event)">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2">Two</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { valueChange },
        },
      );
      detectChanges();

      expect(getByRole('radio', { name: 'Two' })).toHaveAttribute('data-checked', '');

      // still uncontrolled — clicking updates the internal value
      getByRole('radio', { name: 'One' }).click();
      detectChanges();

      expect(getByRole('radio', { name: 'One' })).toHaveAttribute('data-checked', '');
      expect(getByRole('radio', { name: 'Two' })).not.toHaveAttribute('data-checked');
      expect(valueChange).toHaveBeenCalledWith('1');
    });

    it('should not drift a controlled value on interaction', async () => {
      const valueChange = vi.fn();
      const { getByRole, detectChanges } = await render(
        `<div ngpRadioGroup [ngpRadioGroupValue]="value" (ngpRadioGroupValueChange)="valueChange($event)">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2">Two</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { value: '1', valueChange },
        },
      );
      detectChanges();

      getByRole('radio', { name: 'Two' }).click();
      detectChanges();

      // the change is reported, but the controlled value stays put until the
      // parent updates the binding
      expect(valueChange).toHaveBeenCalledWith('2');
      expect(getByRole('radio', { name: 'One' })).toHaveAttribute('data-checked', '');
      expect(getByRole('radio', { name: 'Two' })).not.toHaveAttribute('data-checked');
    });

    it('should compare object values with a custom compareWith', async () => {
      const options = [
        { id: 1, name: 'One' },
        { id: 2, name: 'Two' },
      ];
      const { getByRole, detectChanges } = await render(
        `<div
          ngpRadioGroup
          [ngpRadioGroupValue]="value"
          [ngpRadioGroupCompareWith]="compareWith"
        >
          <div ngpRadioItem [ngpRadioItemValue]="options[0]">One</div>
          <div ngpRadioItem [ngpRadioItemValue]="options[1]">Two</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: {
            options,
            // a fresh object with the same id must still match
            value: { id: 2, name: 'Two' },
            compareWith: (a: { id: number } | null, b: { id: number } | null) => a?.id === b?.id,
          },
        },
      );

      detectChanges();

      expect(getByRole('radio', { name: 'Two' })).toHaveAttribute('data-checked', '');
      expect(getByRole('radio', { name: 'One' })).not.toHaveAttribute('data-checked');
    });
  });

  describe('focus behaviour', () => {
    const template = `
      <button>Before</button>
      <div ngpRadioGroup [ngpRadioGroupDefaultValue]="defaultValue" (ngpRadioGroupValueChange)="valueChange($event)">
        <div ngpRadioItem ngpRadioItemValue="1">One</div>
        <div ngpRadioItem ngpRadioItemValue="2" [ngpRadioItemDisabled]="twoDisabled">Two</div>
        <div ngpRadioItem ngpRadioItemValue="3">Three</div>
      </div>
      <button>After</button>
    `;

    async function renderGroup({ defaultValue = null as string | null, twoDisabled = false } = {}) {
      const valueChange = vi.fn();
      const { getByRole } = await render(template, {
        imports: [NgpRadioGroup, NgpRadioItem],
        componentProperties: { valueChange, defaultValue, twoDisabled },
      });
      const radio = (name: string) => getByRole('radio', { name });
      const button = (name: string) => getByRole('button', { name });
      return { valueChange, radio, button };
    }

    it.each([
      ['Tab', 'Before', '{Tab}'],
      ['Shift+Tab', 'After', '{Shift>}{Tab}{/Shift}'],
    ])('should not check an item when %s enters a group without a value', async (_, from, keys) => {
      const { valueChange, radio, button } = await renderGroup();

      button(from).focus();
      await userEvent.keyboard(keys);

      expect(radio('One')).toHaveFocus();
      expect(radio('One')).toHaveAttribute('aria-checked', 'false');
      expect(valueChange).not.toHaveBeenCalled();
    });

    it('should keep the value of a disabled checked item when Tab enters the group', async () => {
      const { valueChange, radio, button } = await renderGroup({
        defaultValue: '2',
        twoDisabled: true,
      });

      button('Before').focus();
      await userEvent.keyboard('{Tab}');

      expect(radio('One')).toHaveFocus();
      expect(radio('Two')).toHaveAttribute('aria-checked', 'true');
      expect(valueChange).not.toHaveBeenCalled();
    });

    it.each(['div', 'button'])(
      'should keep the value when Tab moves on from a disabled checked %s that was clicked',
      async tag => {
        const valueChange = vi.fn();
        const { getByRole } = await render(
          `<div ngpRadioGroup ngpRadioGroupDefaultValue="1" (ngpRadioGroupValueChange)="valueChange($event)">
            <${tag} ngpRadioItem ngpRadioItemValue="1" ngpRadioItemDisabled>One</${tag}>
            <${tag} ngpRadioItem ngpRadioItemValue="2">Two</${tag}>
          </div>`,
          { imports: [NgpRadioGroup, NgpRadioItem], componentProperties: { valueChange } },
        );

        await userEvent.click(getByRole('radio', { name: 'One' }));
        expect(getByRole('radio', { name: 'One' })).toHaveFocus();
        await userEvent.keyboard('{Tab}');

        expect(getByRole('radio', { name: 'Two' })).toHaveFocus();
        expect(getByRole('radio', { name: 'One' })).toHaveAttribute('aria-checked', 'true');
        expect(valueChange).not.toHaveBeenCalled();
      },
    );

    it('should not check an item when Shift+Tab returns to it from a field inside it', async () => {
      const valueChange = vi.fn();
      const { getByRole } = await render(
        `<div ngpRadioGroup (ngpRadioGroupValueChange)="valueChange($event)">
          <div ngpRadioItem ngpRadioItemValue="1" aria-label="Other"><input /></div>
        </div>`,
        { imports: [NgpRadioGroup, NgpRadioItem], componentProperties: { valueChange } },
      );

      getByRole('textbox').focus();
      await userEvent.keyboard('{Shift>}{Tab}{/Shift}');

      expect(getByRole('radio')).toHaveFocus();
      expect(valueChange).not.toHaveBeenCalled();
    });

    it.each([
      ['outside the group', 'Before'],
      ['another item', 'One'],
    ])('should not check an item a script focuses from %s', async (_, from) => {
      const { valueChange, radio, button } = await renderGroup();

      (from === 'Before' ? button(from) : radio(from)).focus();
      radio('Two').focus();

      expect(radio('Two')).toHaveFocus();
      expect(radio('Two')).toHaveAttribute('aria-checked', 'false');
      expect(valueChange).not.toHaveBeenCalled();
    });

    it('should not check an item a script focuses while another key is pressed', async () => {
      const { valueChange, radio } = await renderGroup();

      radio('One').focus();
      radio('One').addEventListener('keydown', () => radio('Two').focus());
      await userEvent.keyboard('{Enter}');

      expect(radio('Two')).toHaveFocus();
      expect(valueChange).not.toHaveBeenCalled();
    });

    it('should check the item an arrow key lands on when each item has its own shadow root', async () => {
      const valueChange = vi.fn();
      const { container } = await render(
        `<div ngpRadioGroup (ngpRadioGroupValueChange)="valueChange($event)">
          <app-shadow-radio value="1" />
          <app-shadow-radio value="2" />
        </div>`,
        { imports: [NgpRadioGroup, ShadowRadio], componentProperties: { valueChange } },
      );
      const [one, two] = Array.from(
        container.querySelectorAll('app-shadow-radio'),
        host => host.shadowRoot!.querySelector<HTMLElement>('[role="radio"]')!,
      );

      one.focus();
      fireEvent.keyDown(one, { key: 'ArrowRight', composed: true });

      expect(two.matches(':focus')).toBe(true);
      expect(valueChange).toHaveBeenCalledExactlyOnceWith('2');
    });

    it('should check the focused item with Space', async () => {
      const { valueChange, radio, button } = await renderGroup();

      button('Before').focus();
      await userEvent.keyboard('{Tab} ');

      expect(radio('One')).toHaveAttribute('aria-checked', 'true');
      expect(valueChange).toHaveBeenCalledExactlyOnceWith('1');
    });

    it('should check a controlled item once while Space is held', async () => {
      const valueChange = vi.fn();
      const { getByRole } = await render(
        `<div ngpRadioGroup [ngpRadioGroupValue]="null" (ngpRadioGroupValueChange)="valueChange($event)">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
        </div>`,
        { imports: [NgpRadioGroup, NgpRadioItem], componentProperties: { valueChange } },
      );
      const keydown = (repeat: boolean) =>
        createEvent.keyDown(getByRole('radio'), { key: ' ', repeat });
      const events = [keydown(false), keydown(true), keydown(true)];

      events.forEach(event => fireEvent(getByRole('radio'), event));

      expect(valueChange).toHaveBeenCalledExactlyOnceWith('1');
      // a repeated Space must not scroll the page either
      expect(events.every(event => event.defaultPrevented)).toBe(true);
    });

    it('should leave Space to a field in the shadow root of the item', async () => {
      const valueChange = vi.fn();
      const { getByRole } = await render(
        `<div ngpRadioGroup (ngpRadioGroupValueChange)="valueChange($event)">
          <app-shadow-field ngpRadioItem ngpRadioItemValue="1" />
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem, ShadowField],
          componentProperties: { valueChange },
        },
      );
      const field = getByRole('radio').shadowRoot!.querySelector('input')!;

      field.focus();
      await userEvent.keyboard('x y');

      expect(field).toHaveValue('x y');
      expect(valueChange).not.toHaveBeenCalled();
    });

    it('should check the item an arrow key lands on after entering without a value', async () => {
      const { valueChange, radio, button } = await renderGroup();

      button('Before').focus();
      await userEvent.keyboard('{Tab}{ArrowRight}');

      expect(radio('Two')).toHaveFocus();
      expect(radio('Two')).toHaveAttribute('aria-checked', 'true');
      expect(valueChange).toHaveBeenCalledExactlyOnceWith('2');
    });

    // Real keys run microtasks between two listeners, simulated ones don't.
    it('should check the item a real arrow key lands on', async () => {
      const { valueChange, radio } = await renderGroup();

      radio('One').focus();
      await browserEvent.keyboard('{ArrowRight}');

      expect(radio('Two')).toHaveFocus();
      expect(valueChange).toHaveBeenCalledExactlyOnceWith('2');
    });

    it('should not check an item when focus comes from another group', async () => {
      const valueChange = vi.fn();
      const { getByRole } = await render(
        `<div ngpRadioGroup>
          <div ngpRadioItem ngpRadioItemValue="a">A</div>
        </div>
        <div ngpRadioGroup (ngpRadioGroupValueChange)="valueChange($event)">
          <div ngpRadioItem ngpRadioItemValue="b">B</div>
        </div>`,
        { imports: [NgpRadioGroup, NgpRadioItem], componentProperties: { valueChange } },
      );

      getByRole('radio', { name: 'A' }).focus();
      await userEvent.keyboard('{Tab}');

      expect(getByRole('radio', { name: 'B' })).toHaveFocus();
      expect(valueChange).not.toHaveBeenCalled();
    });

    it('should not select a disabled item when it receives focus', async () => {
      const valueChange = vi.fn();
      const { getByRole, detectChanges } = await render(
        `<div ngpRadioGroup (ngpRadioGroupValueChange)="valueChange($event)">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2" ngpRadioItemDisabled>Two</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { valueChange },
        },
      );

      const radioTwo = getByRole('radio', { name: 'Two' });
      radioTwo.focus();
      detectChanges();

      expect(valueChange).not.toHaveBeenCalled();
      expect(radioTwo).not.toHaveAttribute('data-checked');
    });
  });

  describe('keyboard navigation', () => {
    it('should navigate with ArrowRight in horizontal orientation', async () => {
      const valueChange = vi.fn();
      const { getByRole, detectChanges } = await render(
        `<div ngpRadioGroup (ngpRadioGroupValueChange)="valueChange($event)">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2">Two</div>
          <div ngpRadioItem ngpRadioItemValue="3">Three</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { valueChange },
        },
      );

      const radioOne = getByRole('radio', { name: 'One' });
      radioOne.focus();
      detectChanges();

      fireEvent.keyDown(radioOne, { key: 'ArrowRight' });
      detectChanges();

      expect(valueChange).toHaveBeenCalledWith('2');
    });

    it('should navigate with ArrowLeft in horizontal orientation', async () => {
      const valueChange = vi.fn();
      const { getByRole, detectChanges } = await render(
        `<div ngpRadioGroup (ngpRadioGroupValueChange)="valueChange($event)">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2">Two</div>
          <div ngpRadioItem ngpRadioItemValue="3">Three</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { valueChange },
        },
      );

      const radioTwo = getByRole('radio', { name: 'Two' });
      radioTwo.click();
      detectChanges();
      valueChange.mockClear();

      fireEvent.keyDown(radioTwo, { key: 'ArrowLeft' });
      detectChanges();

      expect(valueChange).toHaveBeenCalledWith('1');
    });

    it('should navigate with ArrowDown in vertical orientation', async () => {
      const valueChange = vi.fn();
      const { getByRole, detectChanges } = await render(
        `<div ngpRadioGroup ngpRadioGroupOrientation="vertical" (ngpRadioGroupValueChange)="valueChange($event)">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2">Two</div>
          <div ngpRadioItem ngpRadioItemValue="3">Three</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { valueChange },
        },
      );

      const radioOne = getByRole('radio', { name: 'One' });
      radioOne.focus();
      detectChanges();

      fireEvent.keyDown(radioOne, { key: 'ArrowDown' });
      detectChanges();

      expect(valueChange).toHaveBeenCalledWith('2');
    });

    it('should navigate with ArrowUp in vertical orientation', async () => {
      const valueChange = vi.fn();
      const { getByRole, detectChanges } = await render(
        `<div ngpRadioGroup ngpRadioGroupOrientation="vertical" (ngpRadioGroupValueChange)="valueChange($event)">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2">Two</div>
          <div ngpRadioItem ngpRadioItemValue="3">Three</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { valueChange },
        },
      );

      const radioTwo = getByRole('radio', { name: 'Two' });
      radioTwo.click();
      detectChanges();
      valueChange.mockClear();

      fireEvent.keyDown(radioTwo, { key: 'ArrowUp' });
      detectChanges();

      expect(valueChange).toHaveBeenCalledWith('1');
    });

    it('should jump to the first and last items with Home and End', async () => {
      const valueChange = vi.fn();
      const { getByRole, detectChanges } = await render(
        `<div ngpRadioGroup (ngpRadioGroupValueChange)="valueChange($event)">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2">Two</div>
          <div ngpRadioItem ngpRadioItemValue="3">Three</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { valueChange },
        },
      );

      const radioOne = getByRole('radio', { name: 'One' });
      radioOne.focus();
      detectChanges();

      fireEvent.keyDown(radioOne, { key: 'End' });
      detectChanges();
      expect(valueChange).toHaveBeenLastCalledWith('3');

      fireEvent.keyDown(getByRole('radio', { name: 'Three' }), { key: 'Home' });
      detectChanges();
      expect(valueChange).toHaveBeenLastCalledWith('1');
    });

    it('should skip disabled items during navigation', async () => {
      const valueChange = vi.fn();
      const { getByRole, detectChanges } = await render(
        `<div ngpRadioGroup (ngpRadioGroupValueChange)="valueChange($event)">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2" ngpRadioItemDisabled>Two</div>
          <div ngpRadioItem ngpRadioItemValue="3">Three</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { valueChange },
        },
      );

      const radioOne = getByRole('radio', { name: 'One' });
      radioOne.focus();
      detectChanges();

      fireEvent.keyDown(radioOne, { key: 'ArrowRight' });
      detectChanges();

      expect(valueChange).toHaveBeenCalledWith('3');
      expect(valueChange).not.toHaveBeenCalledWith('2');
    });

    it('should not select via click when the group is disabled', async () => {
      const valueChange = vi.fn();
      const { getByRole } = await render(
        `<div ngpRadioGroup ngpRadioGroupDisabled (ngpRadioGroupValueChange)="valueChange($event)">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2">Two</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { valueChange },
        },
      );

      const radioOne = getByRole('radio', { name: 'One' });
      radioOne.click();

      expect(valueChange).not.toHaveBeenCalled();
      expect(radioOne).not.toHaveAttribute('data-checked');
    });

    it('should not navigate when the group is disabled', async () => {
      const valueChange = vi.fn();
      const { getByRole, detectChanges } = await render(
        `<div ngpRadioGroup ngpRadioGroupDisabled (ngpRadioGroupValueChange)="valueChange($event)">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2">Two</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { valueChange },
        },
      );

      const radioOne = getByRole('radio', { name: 'One' });
      fireEvent.keyDown(radioOne, { key: 'ArrowRight' });
      detectChanges();

      expect(valueChange).not.toHaveBeenCalled();
    });

    it('should wrap to the first item past the last (ArrowRight)', async () => {
      const valueChange = vi.fn();
      const { getByRole, detectChanges } = await render(
        `<div ngpRadioGroup (ngpRadioGroupValueChange)="valueChange($event)">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2">Two</div>
          <div ngpRadioItem ngpRadioItemValue="3">Three</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { valueChange },
        },
      );

      // click activates the last item in the roving focus group (a bare
      // programmatic focus() would not move the active item)
      const radioThree = getByRole('radio', { name: 'Three' });
      radioThree.click();
      detectChanges();
      valueChange.mockClear();

      // radio groups wrap per the ARIA radio pattern
      fireEvent.keyDown(radioThree, { key: 'ArrowRight' });
      detectChanges();

      expect(valueChange).toHaveBeenCalledWith('1');
      expect(getByRole('radio', { name: 'One' })).toHaveAttribute('data-checked', '');
    });

    it('should wrap to the last item before the first (ArrowLeft)', async () => {
      const valueChange = vi.fn();
      const { getByRole, detectChanges } = await render(
        `<div ngpRadioGroup (ngpRadioGroupValueChange)="valueChange($event)">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2">Two</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { valueChange },
        },
      );

      const radioOne = getByRole('radio', { name: 'One' });
      radioOne.focus();
      detectChanges();
      valueChange.mockClear();

      // radio groups wrap per the ARIA radio pattern
      fireEvent.keyDown(radioOne, { key: 'ArrowLeft' });
      detectChanges();

      expect(valueChange).toHaveBeenCalledWith('2');
      expect(getByRole('radio', { name: 'Two' })).toHaveAttribute('data-checked', '');
    });

    it('should ignore vertical keys in horizontal orientation', async () => {
      const valueChange = vi.fn();
      const { getByRole, detectChanges } = await render(
        `<div ngpRadioGroup (ngpRadioGroupValueChange)="valueChange($event)">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2">Two</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { valueChange },
        },
      );

      const radioOne = getByRole('radio', { name: 'One' });
      radioOne.focus();
      detectChanges();
      valueChange.mockClear();

      fireEvent.keyDown(radioOne, { key: 'ArrowDown' });
      fireEvent.keyDown(radioOne, { key: 'ArrowUp' });
      detectChanges();

      expect(valueChange).not.toHaveBeenCalled();
    });

    it('should ignore horizontal keys in vertical orientation', async () => {
      const valueChange = vi.fn();
      const { getByRole, detectChanges } = await render(
        `<div ngpRadioGroup ngpRadioGroupOrientation="vertical" (ngpRadioGroupValueChange)="valueChange($event)">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2">Two</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { valueChange },
        },
      );

      const radioOne = getByRole('radio', { name: 'One' });
      radioOne.focus();
      detectChanges();
      valueChange.mockClear();

      fireEvent.keyDown(radioOne, { key: 'ArrowLeft' });
      fireEvent.keyDown(radioOne, { key: 'ArrowRight' });
      detectChanges();

      expect(valueChange).not.toHaveBeenCalled();
    });
  });

  describe('direction (RTL)', () => {
    it('should move to the next item on ArrowLeft in horizontal RTL', async () => {
      const valueChange = vi.fn();
      const { getByRole, detectChanges } = await render(
        `<div dir="rtl">
          <div ngpRadioGroup (ngpRadioGroupValueChange)="valueChange($event)">
            <div ngpRadioItem ngpRadioItemValue="1">One</div>
            <div ngpRadioItem ngpRadioItemValue="2">Two</div>
            <div ngpRadioItem ngpRadioItemValue="3">Three</div>
          </div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem, Dir],
          componentProperties: { valueChange },
        },
      );

      const radioOne = getByRole('radio', { name: 'One' });
      radioOne.focus();
      detectChanges();
      valueChange.mockClear();

      fireEvent.keyDown(radioOne, { key: 'ArrowLeft' });
      detectChanges();

      expect(valueChange).toHaveBeenCalledWith('2');
    });

    it('should move to the previous item on ArrowRight in horizontal RTL', async () => {
      const valueChange = vi.fn();
      const { getByRole, detectChanges } = await render(
        `<div dir="rtl">
          <div ngpRadioGroup (ngpRadioGroupValueChange)="valueChange($event)">
            <div ngpRadioItem ngpRadioItemValue="1">One</div>
            <div ngpRadioItem ngpRadioItemValue="2">Two</div>
            <div ngpRadioItem ngpRadioItemValue="3">Three</div>
          </div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem, Dir],
          componentProperties: { valueChange },
        },
      );

      const radioTwo = getByRole('radio', { name: 'Two' });
      radioTwo.click();
      detectChanges();
      valueChange.mockClear();

      fireEvent.keyDown(radioTwo, { key: 'ArrowRight' });
      detectChanges();

      expect(valueChange).toHaveBeenCalledWith('1');
    });
  });

  describe('multiple groups', () => {
    it('should keep selection isolated between independent groups', async () => {
      const { getByRole, detectChanges } = await render(
        `<div ngpRadioGroup>
          <div ngpRadioItem ngpRadioItemValue="a1">Group1 One</div>
          <div ngpRadioItem ngpRadioItemValue="a2">Group1 Two</div>
        </div>
        <div ngpRadioGroup>
          <div ngpRadioItem ngpRadioItemValue="b1">Group2 One</div>
          <div ngpRadioItem ngpRadioItemValue="b2">Group2 Two</div>
        </div>`,
        { imports: [NgpRadioGroup, NgpRadioItem] },
      );

      getByRole('radio', { name: 'Group1 One' }).click();
      detectChanges();

      expect(getByRole('radio', { name: 'Group1 One' })).toHaveAttribute('data-checked', '');
      expect(getByRole('radio', { name: 'Group2 One' })).not.toHaveAttribute('data-checked');
      expect(getByRole('radio', { name: 'Group2 Two' })).not.toHaveAttribute('data-checked');
    });
  });

  describe('directive API', () => {
    it('should select and emit via the select() method', async () => {
      const valueChange = vi.fn();
      const { fixture, getByRole, detectChanges } = await render(
        `<div ngpRadioGroup (ngpRadioGroupValueChange)="valueChange($event)">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2">Two</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { valueChange },
        },
      );

      const radioGroup = fixture.debugElement
        .query(By.directive(NgpRadioGroup))
        .injector.get(NgpRadioGroup);

      radioGroup.select('2');
      detectChanges();

      expect(valueChange).toHaveBeenCalledWith('2');
      expect(getByRole('radio', { name: 'Two' })).toHaveAttribute('data-checked', '');
    });

    it('should dedupe repeated setValue calls but emit on change', async () => {
      const { fixture } = await render(
        `<div ngpRadioGroup>
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2">Two</div>
        </div>`,
        { imports: [NgpRadioGroup, NgpRadioItem] },
      );

      const state = fixture.debugElement
        .query(By.directive(NgpRadioGroup))
        .injector.get(NgpRadioGroupStateToken)();
      const spy = vi.fn();
      state.valueChange.subscribe(spy);

      state.setValue('1');
      state.setValue('1'); // repeat — must not emit again
      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy).toHaveBeenCalledWith('1');

      state.setValue('2');
      expect(spy).toHaveBeenCalledTimes(2);
      expect(spy).toHaveBeenLastCalledWith('2');
    });
  });

  describe('roving focus', () => {
    // the checked item is deliberately not the first one - the first item gets the tab stop
    // from the roving focus group's own seeding, so selecting it proves nothing
    it('should set tabindex="0" on the selected item and "-1" on others', async () => {
      const { getByRole, detectChanges } = await render(
        `<div ngpRadioGroup [(ngpRadioGroupValue)]="value">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2">Two</div>
          <div ngpRadioItem ngpRadioItemValue="3">Three</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { value: '2' },
        },
      );
      detectChanges();

      expect(getByRole('radio', { name: 'Two' })).toHaveAttribute('tabindex', '0');
      expect(getByRole('radio', { name: 'One' })).toHaveAttribute('tabindex', '-1');
      expect(getByRole('radio', { name: 'Three' })).toHaveAttribute('tabindex', '-1');
    });

    it('should not change the value when tabbing into a group with a checked item', async () => {
      const valueChange = vi.fn();
      const { getAllByRole, detectChanges } = await render(
        `<div ngpRadioGroup [ngpRadioGroupValue]="value" (ngpRadioGroupValueChange)="valueChange($event)">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2">Two</div>
          <div ngpRadioItem ngpRadioItemValue="3">Three</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { value: '2', valueChange },
        },
      );
      detectChanges();

      const tabStop = getAllByRole('radio').find(
        item => item.getAttribute('tabindex') === '0',
      ) as HTMLElement;
      tabStop.focus();
      detectChanges();

      expect(valueChange).not.toHaveBeenCalled();
    });

    it('should move the tab stop when the value changes programmatically', async () => {
      const { getByRole, detectChanges, rerender } = await render(
        `<div ngpRadioGroup [ngpRadioGroupValue]="value">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2">Two</div>
          <div ngpRadioItem ngpRadioItemValue="3">Three</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { value: '1' },
        },
      );
      detectChanges();

      expect(getByRole('radio', { name: 'One' })).toHaveAttribute('tabindex', '0');

      await rerender({ componentProperties: { value: '3' } });
      detectChanges();

      expect(getByRole('radio', { name: 'Three' })).toHaveAttribute('tabindex', '0');
      expect(getByRole('radio', { name: 'One' })).toHaveAttribute('tabindex', '-1');
    });

    it('should keep the tab stop off a checked item that is disabled', async () => {
      const { getByRole, detectChanges } = await render(
        `<div ngpRadioGroup [ngpRadioGroupValue]="value">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2" ngpRadioItemDisabled>Two</div>
          <div ngpRadioItem ngpRadioItemValue="3">Three</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { value: '2' },
        },
      );
      detectChanges();

      // a disabled radio is out of the tab order, so the tab stop falls back to the first enabled item
      expect(getByRole('radio', { name: 'Two' })).toHaveAttribute('tabindex', '-1');
      expect(getByRole('radio', { name: 'One' })).toHaveAttribute('tabindex', '0');
    });

    it('should move the tab stop off the checked item when it becomes disabled', async () => {
      const { getByRole, rerender, fixture } = await render(
        `<div ngpRadioGroup [ngpRadioGroupValue]="value">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2" [ngpRadioItemDisabled]="off">Two</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { value: '2', off: false },
        },
      );

      expect(getByRole('radio', { name: 'Two' })).toHaveAttribute('tabindex', '0');

      // disabling the checked option must not take the whole group out of the tab order
      await rerender({ componentProperties: { value: '2', off: true } });
      await fixture.whenStable();

      expect(getByRole('radio', { name: 'Two' })).toHaveAttribute('tabindex', '-1');
      expect(getByRole('radio', { name: 'One' })).toHaveAttribute('tabindex', '0');
    });

    it('should leave the tab stop on the first item when nothing is checked', async () => {
      const { getByRole } = await render(
        `<div ngpRadioGroup>
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2">Two</div>
        </div>`,
        { imports: [NgpRadioGroup, NgpRadioItem] },
      );

      expect(getByRole('radio', { name: 'One' })).toHaveAttribute('tabindex', '0');
      expect(getByRole('radio', { name: 'Two' })).toHaveAttribute('tabindex', '-1');
    });

    it('should keep the tab stop on the focused item while roving away from the checked item', async () => {
      const { getByRole, detectChanges } = await render(
        `<div ngpRadioGroup [ngpRadioGroupValue]="value">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2">Two</div>
          <div ngpRadioItem ngpRadioItemValue="3">Three</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { value: '2' },
        },
      );
      detectChanges();

      // the value input is one-way, so arrowing moves focus without the checked item changing
      const two = getByRole('radio', { name: 'Two' });
      two.focus();
      fireEvent.keyDown(two, { key: 'ArrowRight' });
      detectChanges();

      expect(getByRole('radio', { name: 'Three' })).toHaveAttribute('tabindex', '0');
      expect(two).toHaveAttribute('tabindex', '-1');
    });

    it('should give the tab stop to a checked item that renders after the group', async () => {
      const { getByRole, rerender, fixture } = await render(
        `<div ngpRadioGroup [ngpRadioGroupValue]="value">
          @for (option of options; track option) {
            <div ngpRadioItem [ngpRadioItemValue]="option">{{ option }}</div>
          }
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { value: '2', options: [] as string[] },
        },
      );

      // items arriving later (async options) must still hand the tab stop to the checked one
      await rerender({ componentProperties: { value: '2', options: ['1', '2', '3'] } });
      await fixture.whenStable();

      expect(getByRole('radio', { name: '2' })).toHaveAttribute('tabindex', '0');
      expect(getByRole('radio', { name: '1' })).toHaveAttribute('tabindex', '-1');
    });

    it('should keep the tab stop where it was when the value is cleared', async () => {
      const { getByRole, rerender, fixture } = await render(
        `<div ngpRadioGroup [ngpRadioGroupValue]="value">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2">Two</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { value: '2' as string | null },
        },
      );

      expect(getByRole('radio', { name: 'Two' })).toHaveAttribute('tabindex', '0');

      // resetting the form leaves nothing checked; the tab stop stays put rather than
      // jumping back to the first item, so Tab returns where the user last was
      await rerender({ componentProperties: { value: null } });
      await fixture.whenStable();

      expect(getByRole('radio', { name: 'Two' })).toHaveAttribute('tabindex', '0');
      expect(getByRole('radio', { name: 'One' })).toHaveAttribute('tabindex', '-1');
    });

    it('should give each sibling group its own tab stop', async () => {
      const { getByRole } = await render(
        `<div ngpRadioGroup ngpRadioGroupValue="a2">
          <div ngpRadioItem ngpRadioItemValue="a1">A One</div>
          <div ngpRadioItem ngpRadioItemValue="a2">A Two</div>
        </div>
        <div ngpRadioGroup ngpRadioGroupValue="b2">
          <div ngpRadioItem ngpRadioItemValue="b1">B One</div>
          <div ngpRadioItem ngpRadioItemValue="b2">B Two</div>
        </div>`,
        { imports: [NgpRadioGroup, NgpRadioItem] },
      );

      expect(getByRole('radio', { name: 'A Two' })).toHaveAttribute('tabindex', '0');
      expect(getByRole('radio', { name: 'B Two' })).toHaveAttribute('tabindex', '0');
      expect(getByRole('radio', { name: 'A One' })).toHaveAttribute('tabindex', '-1');
      expect(getByRole('radio', { name: 'B One' })).toHaveAttribute('tabindex', '-1');
    });

    it('should update orientation and sync roving focus when setOrientation is called', async () => {
      const valueChange = vi.fn();
      const { fixture, getByRole, detectChanges } = await render(
        `<div ngpRadioGroup (ngpRadioGroupValueChange)="valueChange($event)">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2">Two</div>
          <div ngpRadioItem ngpRadioItemValue="3">Three</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { valueChange },
        },
      );

      const group = getByRole('radiogroup');
      const radioGroup = fixture.debugElement
        .query(By.directive(NgpRadioGroup))
        .injector.get(NgpRadioGroup);

      radioGroup.setOrientation('vertical');
      detectChanges();

      expect(group).toHaveAttribute('aria-orientation', 'vertical');
      expect(group).toHaveAttribute('data-orientation', 'vertical');

      // the roving focus group should now navigate on the vertical axis
      const radioOne = getByRole('radio', { name: 'One' });
      radioOne.focus();
      detectChanges();

      fireEvent.keyDown(radioOne, { key: 'ArrowDown' });
      detectChanges();

      expect(valueChange).toHaveBeenCalledWith('2');
    });

    it('should stop roving focus navigation when setDisabled is called', async () => {
      const valueChange = vi.fn();
      const { fixture, getByRole, detectChanges } = await render(
        `<div ngpRadioGroup (ngpRadioGroupValueChange)="valueChange($event)">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2">Two</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { valueChange },
        },
      );

      const state = fixture.debugElement
        .query(By.directive(NgpRadioGroup))
        .injector.get(NgpRadioGroupStateToken)();

      const one = getByRole('radio', { name: 'One' });
      const two = getByRole('radio', { name: 'Two' });
      one.click();
      detectChanges();
      valueChange.mockClear();

      // disabling via the state must also disable the shared roving focus group
      state.setDisabled(true);
      detectChanges();

      fireEvent.keyDown(one, { key: 'ArrowRight' });
      detectChanges();

      expect(two).not.toHaveFocus();
      expect(valueChange).not.toHaveBeenCalled();
    });
  });

  describe('disabled items', () => {
    it('should expose data-disabled and block selection on a disabled item', async () => {
      const valueChange = vi.fn();
      const { getByRole } = await render(
        `<div ngpRadioGroup (ngpRadioGroupValueChange)="valueChange($event)">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2" ngpRadioItemDisabled>Two</div>
          <div ngpRadioItem ngpRadioItemValue="3">Three</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { valueChange },
        },
      );

      const radioTwo = getByRole('radio', { name: 'Two' });
      expect(radioTwo).toHaveAttribute('data-disabled', '');

      radioTwo.click();
      expect(valueChange).not.toHaveBeenCalled();
    });

    it('should expose aria-disabled reflecting the item disabled state', async () => {
      const { getByRole } = await render(
        `<div ngpRadioGroup>
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2" ngpRadioItemDisabled>Two</div>
        </div>`,
        { imports: [NgpRadioGroup, NgpRadioItem] },
      );

      expect(getByRole('radio', { name: 'One' })).toHaveAttribute('aria-disabled', 'false');
      expect(getByRole('radio', { name: 'Two' })).toHaveAttribute('aria-disabled', 'true');
    });

    it('should mark every item disabled when the group is disabled', async () => {
      const { getByRole } = await render(
        `<div ngpRadioGroup ngpRadioGroupDisabled>
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2">Two</div>
        </div>`,
        { imports: [NgpRadioGroup, NgpRadioItem] },
      );

      for (const name of ['One', 'Two']) {
        expect(getByRole('radio', { name })).toHaveAttribute('data-disabled', '');
        expect(getByRole('radio', { name })).toHaveAttribute('aria-disabled', 'true');
      }
    });

    it('should follow the group disabled state as it changes', async () => {
      const { getByRole, fixture, detectChanges } = await render(
        `<div ngpRadioGroup [ngpRadioGroupDisabled]="disabled">
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem],
          componentProperties: { disabled: false },
        },
      );

      const radio = getByRole('radio', { name: 'One' });
      expect(radio).not.toHaveAttribute('data-disabled');

      fixture.componentInstance.disabled = true;
      detectChanges();

      expect(radio).toHaveAttribute('data-disabled', '');
      expect(radio).toHaveAttribute('aria-disabled', 'true');
    });

    it('should keep an item disabled when only the item is disabled', async () => {
      const { getByRole } = await render(
        `<div ngpRadioGroup>
          <div ngpRadioItem ngpRadioItemValue="1">One</div>
          <div ngpRadioItem ngpRadioItemValue="2" ngpRadioItemDisabled>Two</div>
        </div>`,
        { imports: [NgpRadioGroup, NgpRadioItem] },
      );

      expect(getByRole('radio', { name: 'One' })).not.toHaveAttribute('data-disabled');
      expect(getByRole('radio', { name: 'Two' })).toHaveAttribute('data-disabled', '');
    });

    it('should throw when a radio item has no value', async () => {
      await expect(
        render(
          `<div ngpRadioGroup>
            <div ngpRadioItem>One</div>
          </div>`,
          { imports: [NgpRadioGroup, NgpRadioItem] },
        ),
      ).rejects.toThrow('The `ngpRadioItem` directive requires a `value` input.');
    });
  });

  describe('indicator', () => {
    it('should mirror the checked and disabled state of its item', async () => {
      const { getByTestId, detectChanges } = await render(
        `<div ngpRadioGroup [(ngpRadioGroupValue)]="value">
          <div ngpRadioItem ngpRadioItemValue="1">
            <span ngpRadioIndicator data-testid="indicator-1"></span>
            One
          </div>
          <div ngpRadioItem ngpRadioItemValue="2" ngpRadioItemDisabled>
            <span ngpRadioIndicator data-testid="indicator-2"></span>
            Two
          </div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem, NgpRadioIndicator],
          componentProperties: { value: '1' },
        },
      );
      detectChanges();

      expect(getByTestId('indicator-1')).toHaveAttribute('data-checked', '');
      expect(getByTestId('indicator-2')).not.toHaveAttribute('data-checked');
      expect(getByTestId('indicator-2')).toHaveAttribute('data-disabled', '');
    });

    it('should mirror the group disabled state', async () => {
      const { getByTestId } = await render(
        `<div ngpRadioGroup ngpRadioGroupDisabled>
          <div ngpRadioItem ngpRadioItemValue="1">
            <span ngpRadioIndicator data-testid="indicator-1"></span>
            One
          </div>
        </div>`,
        { imports: [NgpRadioGroup, NgpRadioItem, NgpRadioIndicator] },
      );

      expect(getByTestId('indicator-1')).toHaveAttribute('data-disabled', '');
    });

    it('should honour a custom compareWith when computing checked', async () => {
      const options = [
        { id: 1, name: 'One' },
        { id: 2, name: 'Two' },
      ];
      const { getByTestId, detectChanges } = await render(
        `<div
          ngpRadioGroup
          [ngpRadioGroupValue]="value"
          [ngpRadioGroupCompareWith]="compareWith"
        >
          <div ngpRadioItem [ngpRadioItemValue]="options[0]">
            <span ngpRadioIndicator data-testid="indicator-1"></span>
            One
          </div>
          <div ngpRadioItem [ngpRadioItemValue]="options[1]">
            <span ngpRadioIndicator data-testid="indicator-2"></span>
            Two
          </div>
        </div>`,
        {
          imports: [NgpRadioGroup, NgpRadioItem, NgpRadioIndicator],
          componentProperties: {
            options,
            // a fresh object with the same id must still match by compareWith
            value: { id: 2, name: 'Two' },
            compareWith: (a: { id: number } | null, b: { id: number } | null) => a?.id === b?.id,
          },
        },
      );
      detectChanges();

      expect(getByTestId('indicator-2')).toHaveAttribute('data-checked', '');
      expect(getByTestId('indicator-1')).not.toHaveAttribute('data-checked');
    });
  });
});
