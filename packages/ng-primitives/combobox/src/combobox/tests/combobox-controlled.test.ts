import { Component, Directive, signal, viewChild } from '@angular/core';
import { render, screen, waitFor } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NgpComboboxButton } from '../../combobox-button/combobox-button';
import { NgpComboboxDropdown } from '../../combobox-dropdown/combobox-dropdown';
import { NgpComboboxOption } from '../../combobox-option/combobox-option';
import { NgpComboboxPortal } from '../../combobox-portal/combobox-portal';
import { NgpCombobox } from '../combobox';
import { injectComboboxState } from '../combobox-state';

const imports = [
  NgpCombobox,
  NgpComboboxButton,
  NgpComboboxDropdown,
  NgpComboboxOption,
  NgpComboboxPortal,
];

const content = `
  <button ngpComboboxButton data-testid="button">Toggle</button>
  <div *ngpComboboxPortal ngpComboboxDropdown>
    <div ngpComboboxOption ngpComboboxOptionValue="Apple" data-testid="option-Apple">Apple</div>
    <div ngpComboboxOption ngpComboboxOptionValue="Banana" data-testid="option-Banana">Banana</div>
  </div>
`;

async function open(): Promise<void> {
  if (!screen.queryByRole('listbox')) {
    await userEvent.click(screen.getByTestId('button'));
  }
  await screen.findByRole('listbox');
}

async function pick(option: string): Promise<void> {
  await open();
  await userEvent.click(screen.getByTestId(`option-${option}`));
}

async function waitForClose(): Promise<void> {
  await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
}

/** Open the dropdown and check which options are selected. */
async function expectSelected(...selected: string[]): Promise<void> {
  await open();
  for (const option of ['Apple', 'Banana']) {
    const element = screen.getByTestId(`option-${option}`);
    if (selected.includes(option)) {
      expect(element).toHaveAttribute('data-selected');
      expect(element).toHaveAttribute('aria-selected', 'true');
    } else {
      expect(element).not.toHaveAttribute('data-selected');
      expect(element).not.toHaveAttribute('aria-selected', 'true');
    }
  }
}

@Component({
  imports,
  template: `
    <div [(ngpComboboxValue)]="value" ngpCombobox>
      <button ngpComboboxButton data-testid="button">Toggle</button>
      <div *ngpComboboxPortal ngpComboboxDropdown>
        <div ngpComboboxOptionValue="Apple" ngpComboboxOption data-testid="option-Apple">Apple</div>
        <div ngpComboboxOptionValue="Banana" ngpComboboxOption data-testid="option-Banana">
          Banana
        </div>
      </div>
    </div>
  `,
})
class TwoWayCombobox {
  readonly value = signal<string | undefined>(undefined);
}

@Directive({ selector: '[captureComboboxState]' })
class CaptureComboboxState {
  readonly state = injectComboboxState<string>();
}

@Component({
  imports: [NgpCombobox, CaptureComboboxState],
  template: `
    <div ngpCombobox captureComboboxState></div>
  `,
})
class ProgrammaticCombobox {
  readonly capture = viewChild.required(CaptureComboboxState);
}

describe('NgpCombobox controlled and uncontrolled values', () => {
  afterEach(() => screen.queryByRole('listbox')?.remove());

  describe('controlled', () => {
    it('should emit but keep the selection when the parent does not update the value', async () => {
      const valueChange = vi.fn();
      await render(
        `<div ngpCombobox [ngpComboboxValue]="value" (ngpComboboxValueChange)="valueChange($event)">${content}</div>`,
        { imports, componentProperties: { value: 'Apple', valueChange } },
      );

      await pick('Banana');
      await waitForClose();

      expect(valueChange).toHaveBeenCalledTimes(1);
      expect(valueChange).toHaveBeenCalledWith('Banana');
      await expectSelected('Apple');
    });

    it('should emit but keep the selection in multiple mode', async () => {
      const valueChange = vi.fn();
      await render(
        `<div ngpCombobox ngpComboboxMultiple [ngpComboboxValue]="value" (ngpComboboxValueChange)="valueChange($event)">${content}</div>`,
        { imports, componentProperties: { value: ['Apple'], valueChange } },
      );

      await pick('Banana');
      expect(valueChange).toHaveBeenLastCalledWith(['Apple', 'Banana']);
      await expectSelected('Apple');

      await pick('Apple');
      expect(valueChange).toHaveBeenLastCalledWith([]);
      await expectSelected('Apple');
    });

    it('should follow a two-way binding', async () => {
      const { fixture } = await render(TwoWayCombobox);

      await pick('Apple');
      await waitForClose();
      expect(fixture.componentInstance.value()).toBe('Apple');

      await pick('Banana');
      await waitForClose();
      expect(fixture.componentInstance.value()).toBe('Banana');
      await expectSelected('Banana');
    });

    it('should clear the selection when the parent sets the value back to undefined', async () => {
      const { fixture } = await render(TwoWayCombobox);

      await pick('Apple');
      await waitForClose();
      fixture.componentInstance.value.set(undefined);
      fixture.detectChanges();
      await expectSelected();

      // the option selected before the clear can be selected again
      await pick('Apple');
      await waitForClose();
      expect(fixture.componentInstance.value()).toBe('Apple');
      await expectSelected('Apple');
    });

    it('should prefer the value over the default value', async () => {
      await render(
        `<div ngpCombobox ngpComboboxValue="Apple" ngpComboboxDefaultValue="Banana">${content}</div>`,
        { imports },
      );

      await expectSelected('Apple');
    });
  });

  describe('uncontrolled', () => {
    it('should start from the default value and let the user change it', async () => {
      const valueChange = vi.fn();
      await render(
        `<div ngpCombobox ngpComboboxDefaultValue="Apple" (ngpComboboxValueChange)="valueChange($event)">${content}</div>`,
        { imports, componentProperties: { valueChange } },
      );

      await expectSelected('Apple');
      expect(valueChange).not.toHaveBeenCalled();

      await pick('Banana');
      await waitForClose();
      expect(valueChange).toHaveBeenCalledWith('Banana');
      await expectSelected('Banana');
    });

    it('should support a default value in multiple mode', async () => {
      await render(
        `<div ngpCombobox ngpComboboxMultiple [ngpComboboxDefaultValue]="['Apple']">${content}</div>`,
        { imports },
      );

      await pick('Banana');
      await expectSelected('Apple', 'Banana');
    });

    it('should select options in multiple mode without any value', async () => {
      await render(`<div ngpCombobox ngpComboboxMultiple>${content}</div>`, {
        imports,
      });

      await pick('Banana');
      await expectSelected('Banana');
    });

    it('should not bring back the default value after a deselect', async () => {
      const valueChange = vi.fn();
      await render(
        `<div ngpCombobox ngpComboboxAllowDeselect ngpComboboxDefaultValue="Apple" (ngpComboboxValueChange)="valueChange($event)">${content}</div>`,
        { imports, componentProperties: { valueChange } },
      );

      await pick('Apple');
      expect(valueChange).toHaveBeenLastCalledWith(undefined);
      await expectSelected();
    });

    it('should emit when the selected option is picked again', async () => {
      const valueChange = vi.fn();
      await render(
        `<div ngpCombobox ngpComboboxDefaultValue="Apple" (ngpComboboxValueChange)="valueChange($event)">${content}</div>`,
        { imports, componentProperties: { valueChange } },
      );

      await pick('Apple');
      expect(valueChange).toHaveBeenCalledTimes(1);
      expect(valueChange).toHaveBeenCalledWith('Apple');
    });

    it('should stay uncontrolled when the value is bound to undefined', async () => {
      await render(
        `<div ngpCombobox [ngpComboboxValue]="undefined" ngpComboboxDefaultValue="Apple">${content}</div>`,
        { imports },
      );

      await expectSelected('Apple');
      await pick('Banana');
      await waitForClose();
      await expectSelected('Banana');
    });

    it('should update the default value until a value is set', async () => {
      const { fixture } = await render(ProgrammaticCombobox);
      const state = fixture.componentInstance.capture().state();

      state.setDefaultValue('Apple');
      expect(state.value()).toBe('Apple');

      state.setValue('Banana');
      state.setDefaultValue('Apple');
      expect(state.value()).toBe('Banana');
    });
  });
});
