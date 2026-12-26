import { Component, Directive, signal, viewChild } from '@angular/core';
import { render, screen, waitFor } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NgpSelectDropdown } from '../../select-dropdown/select-dropdown';
import { NgpSelectOption } from '../../select-option/select-option';
import { NgpSelectPortal } from '../../select-portal/select-portal';
import { NgpSelect } from '../select';
import { injectSelectState } from '../select-state';

const imports = [NgpSelect, NgpSelectDropdown, NgpSelectOption, NgpSelectPortal];

const content = `
  <div *ngpSelectPortal ngpSelectDropdown>
    <div ngpSelectOption ngpSelectOptionValue="Apple" data-testid="option-Apple">Apple</div>
    <div ngpSelectOption ngpSelectOptionValue="Banana" data-testid="option-Banana">Banana</div>
  </div>
`;

async function open(): Promise<void> {
  if (!screen.queryByRole('listbox')) {
    await userEvent.click(screen.getByTestId('select'));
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
      expect(element).not.toHaveAttribute('aria-selected');
    }
  }
}

@Component({
  imports,
  template: `
    <div [(ngpSelectValue)]="value" ngpSelect data-testid="select">
      <div *ngpSelectPortal ngpSelectDropdown>
        <div ngpSelectOptionValue="Apple" ngpSelectOption data-testid="option-Apple">Apple</div>
        <div ngpSelectOptionValue="Banana" ngpSelectOption data-testid="option-Banana">Banana</div>
      </div>
    </div>
  `,
})
class TwoWaySelect {
  readonly value = signal<string | undefined>(undefined);
}

@Directive({ selector: '[captureSelectState]' })
class CaptureSelectState {
  readonly state = injectSelectState<string>();
}

@Component({
  imports: [NgpSelect, CaptureSelectState],
  template: `
    <div ngpSelect captureSelectState></div>
  `,
})
class ProgrammaticSelect {
  readonly capture = viewChild.required(CaptureSelectState);
  readonly select = viewChild.required(NgpSelect);
}

describe('NgpSelect controlled and uncontrolled values', () => {
  afterEach(() => screen.queryByRole('listbox')?.remove());

  describe('controlled', () => {
    it('should emit but keep the selection when the parent does not update the value', async () => {
      const valueChange = vi.fn();
      await render(
        `<div ngpSelect [ngpSelectValue]="value" (ngpSelectValueChange)="valueChange($event)" data-testid="select">${content}</div>`,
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
        `<div ngpSelect ngpSelectMultiple [ngpSelectValue]="value" (ngpSelectValueChange)="valueChange($event)" data-testid="select">${content}</div>`,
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
      const { fixture } = await render(TwoWaySelect);

      await pick('Apple');
      await waitForClose();
      expect(fixture.componentInstance.value()).toBe('Apple');

      await pick('Banana');
      await waitForClose();
      expect(fixture.componentInstance.value()).toBe('Banana');
      await expectSelected('Banana');
    });

    it('should clear the selection when the parent sets the value back to undefined', async () => {
      const { fixture } = await render(TwoWaySelect);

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
        `<div ngpSelect ngpSelectValue="Apple" ngpSelectDefaultValue="Banana" data-testid="select">${content}</div>`,
        { imports },
      );

      await expectSelected('Apple');
    });
  });

  describe('uncontrolled', () => {
    it('should start from the default value and let the user change it', async () => {
      const valueChange = vi.fn();
      await render(
        `<div ngpSelect ngpSelectDefaultValue="Apple" (ngpSelectValueChange)="valueChange($event)" data-testid="select">${content}</div>`,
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
        `<div ngpSelect ngpSelectMultiple [ngpSelectDefaultValue]="['Apple']" data-testid="select">${content}</div>`,
        { imports },
      );

      await pick('Banana');
      await expectSelected('Apple', 'Banana');
    });

    it('should emit when the selected option is picked again', async () => {
      const valueChange = vi.fn();
      await render(
        `<div ngpSelect ngpSelectDefaultValue="Apple" (ngpSelectValueChange)="valueChange($event)" data-testid="select">${content}</div>`,
        { imports, componentProperties: { valueChange } },
      );

      await pick('Apple');
      expect(valueChange).toHaveBeenCalledTimes(1);
      expect(valueChange).toHaveBeenCalledWith('Apple');
    });

    it('should stay uncontrolled when the value is bound to undefined', async () => {
      await render(
        `<div ngpSelect [ngpSelectValue]="undefined" ngpSelectDefaultValue="Apple" data-testid="select">${content}</div>`,
        { imports },
      );

      await expectSelected('Apple');
      await pick('Banana');
      await waitForClose();
      await expectSelected('Banana');
    });

    it('should keep a pick of the default option when the default value changes', async () => {
      const { rerender } = await render(
        `<div ngpSelect [ngpSelectDefaultValue]="defaultValue" data-testid="select">${content}</div>`,
        { imports, componentProperties: { defaultValue: 'Apple' } },
      );

      await pick('Apple');
      await waitForClose();
      await rerender({ componentProperties: { defaultValue: 'Banana' } });
      await expectSelected('Apple');
    });

    it('should update the default value until a value is set', async () => {
      const { fixture } = await render(ProgrammaticSelect);
      const state = fixture.componentInstance.capture().state();
      const select = fixture.componentInstance.select();

      select.setDefaultValue('Apple');
      expect(state.value()).toBe('Apple');

      select.setValue('Banana');
      select.setDefaultValue('Apple');
      expect(state.value()).toBe('Banana');
    });
  });
});
