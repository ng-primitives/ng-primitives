import { Component, computed, Directive, OnInit, signal, viewChild } from '@angular/core';
import { By } from '@angular/platform-browser';
import { fireEvent, render, screen, waitFor } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { NgpTemplatePortal } from 'ng-primitives/portal';
import { describe, expect, it, vi, afterEach } from 'vitest';
import { userEvent as browserUserEvent } from 'vitest/browser';
import {
  NgpSelect,
  NgpSelectDropdown,
  NgpSelectInput,
  NgpSelectList,
  NgpSelectOption,
  NgpSelectPortal,
} from '../../index';
import { injectSelectState } from '../select-state';

@Component({
  template: `
    <div
      [(ngpSelectValue)]="value"
      (ngpSelectOpenChange)="onOpenChange($event)"
      ngpSelect
      data-testid="select"
    >
      @if (value(); as value) {
        <span data-testid="selected-value">{{ value }}</span>
      } @else {
        <span data-testid="placeholder">Select an option</span>
      }

      <div *ngpSelectPortal ngpSelectDropdown data-testid="dropdown">
        @for (option of options; track option) {
          <div
            [ngpSelectOptionValue]="option"
            [attr.data-testid]="'option-' + option"
            ngpSelectOption
          >
            {{ option }}
          </div>
        }
      </div>
    </div>
  `,
  imports: [NgpSelect, NgpSelectDropdown, NgpSelectOption, NgpSelectPortal],
})
class TestSelectComponent {
  readonly options = ['Apple', 'Banana', 'Cherry'];
  readonly value = signal<string | undefined>(undefined);

  onOpenChange(_event: boolean) {}
}

@Component({
  template: `
    <div
      [(ngpSelectValue)]="value"
      (ngpSelectOpenChange)="onOpenChange($event)"
      ngpSelect
      ngpSelectMultiple
      data-testid="multi-select"
    >
      @if (value().length > 0) {
        <span data-testid="selected-values">{{ value().join(', ') }}</span>
      } @else {
        <span data-testid="placeholder">Select options</span>
      }

      <div *ngpSelectPortal ngpSelectDropdown data-testid="dropdown">
        @for (option of options; track option) {
          <div
            [ngpSelectOptionValue]="option"
            [attr.data-testid]="'option-' + option"
            ngpSelectOption
          >
            {{ option }}
          </div>
        }
      </div>
    </div>
  `,
  imports: [NgpSelect, NgpSelectDropdown, NgpSelectOption, NgpSelectPortal],
})
class TestMultiSelectComponent {
  readonly options = ['Apple', 'Banana', 'Cherry'];
  readonly value = signal<string[]>([]);

  onOpenChange(_event: boolean) {}
}

@Component({
  template: `
    <div [(ngpSelectValue)]="value" ngpSelect ngpSelectDisabled data-testid="disabled-select">
      <span>Disabled Select</span>
      <div *ngpSelectPortal ngpSelectDropdown>
        <div ngpSelectOptionValue="option1" ngpSelectOption>Option 1</div>
      </div>
    </div>
  `,
  imports: [NgpSelect, NgpSelectDropdown, NgpSelectOption, NgpSelectPortal],
})
class TestDisabledSelectComponent {
  readonly value = signal<string | undefined>(undefined);
}

@Component({
  template: `
    <div [ngpSelectDisabled]="disabled()" ngpSelect data-testid="select">
      <div *ngpSelectPortal ngpSelectDropdown>
        <div ngpSelectOptionValue="Apple" ngpSelectOption data-testid="option-Apple">Apple</div>
        <div
          [ngpSelectOptionDisabled]="leekDisabled()"
          ngpSelectOptionValue="Leek"
          ngpSelectOption
          data-testid="option-Leek"
        >
          Leek
        </div>
      </div>
    </div>
  `,
  imports: [NgpSelect, NgpSelectDropdown, NgpSelectOption, NgpSelectPortal],
})
class TestDisablableSelectAndOptionComponent {
  readonly disabled = signal(false);
  readonly leekDisabled = signal(true);
}

@Component({
  template: `
    <div [(ngpSelectValue)]="value" ngpSelect data-testid="activated-select">
      @if (value(); as value) {
        <span data-testid="selected-value">{{ value }}</span>
      } @else {
        <span data-testid="placeholder">Select an option</span>
      }

      <div *ngpSelectPortal ngpSelectDropdown data-testid="dropdown">
        <div
          (ngpSelectOptionActivated)="onClearActivated()"
          ngpSelectOption
          data-testid="clear-option"
        >
          Clear
        </div>
        @for (option of options; track option) {
          <div
            [ngpSelectOptionValue]="option"
            [attr.data-testid]="'option-' + option"
            (ngpSelectOptionActivated)="onOptionActivated(option)"
            ngpSelectOption
          >
            {{ option }}
          </div>
        }
      </div>
    </div>
  `,
  imports: [NgpSelect, NgpSelectDropdown, NgpSelectOption, NgpSelectPortal],
})
class TestActivatedOutputComponent {
  readonly options = ['Apple', 'Banana', 'Cherry'];
  readonly value = signal<string | undefined>(undefined);
  readonly activatedOptions: string[] = [];
  clearActivatedCount = 0;

  onOptionActivated(option: string): void {
    this.activatedOptions.push(option);
  }

  onClearActivated(): void {
    this.clearActivatedCount++;
    this.value.set(undefined);
  }
}

@Directive({
  selector: '[captureFilteredSelectState]',
})
class CaptureFilteredSelectStateDirective {
  readonly state = injectSelectState<string>();
}

@Component({
  template: `
    <div
      [(ngpSelectValue)]="value"
      captureFilteredSelectState
      ngpSelect
      data-testid="filtered-select"
    >
      <span>{{ value() || 'Select an option' }}</span>

      <div *ngpSelectPortal ngpSelectDropdown data-testid="filtered-dropdown">
        @for (option of filteredOptions(); track option) {
          <div
            [ngpSelectOptionValue]="option"
            [attr.data-testid]="'filtered-option-' + option"
            ngpSelectOption
          >
            {{ option }}
          </div>
        } @empty {
          <div data-testid="filtered-empty">No options found</div>
        }
      </div>
    </div>
  `,
  imports: [
    NgpSelect,
    NgpSelectDropdown,
    NgpSelectOption,
    NgpSelectPortal,
    CaptureFilteredSelectStateDirective,
  ],
})
class FilteredSelectComponent {
  readonly value = signal<string | undefined>(undefined);
  readonly selectState = viewChild.required(CaptureFilteredSelectStateDirective);
  filter = '';
  options = ['Apple', 'Banana', 'Cherry', 'Dragon Fruit'];

  filteredOptions() {
    return this.filter
      ? this.options.filter(option => option.toLowerCase().includes(this.filter.toLowerCase()))
      : this.options;
  }
}

@Component({
  template: `
    <div captureFilteredSelectState ngpSelect data-testid="closed-filtered-select">
      <div ngpSelectDropdown>
        @for (option of filteredOptions(); track option) {
          <div
            [ngpSelectOptionValue]="option"
            [attr.data-testid]="'closed-option-' + option"
            ngpSelectOption
          >
            {{ option }}
          </div>
        }
      </div>
    </div>
  `,
  imports: [NgpSelect, NgpSelectDropdown, NgpSelectOption, CaptureFilteredSelectStateDirective],
})
class ClosedOptionsSelectComponent {
  readonly selectState = viewChild.required(CaptureFilteredSelectStateDirective);
  filter = '';
  options = ['Apple', 'Banana', 'Cherry'];

  filteredOptions() {
    return this.filter
      ? this.options.filter(option => option.toLowerCase().includes(this.filter.toLowerCase()))
      : this.options;
  }
}

describe('NgpSelect', () => {
  describe('Basic functionality', () => {
    it('should render with placeholder when no value is selected', async () => {
      await render(TestSelectComponent);

      expect(screen.getByTestId('placeholder')).toBeInTheDocument();
      expect(screen.getByTestId('placeholder')).toHaveTextContent('Select an option');
    });

    it('should have correct ARIA attributes when closed', async () => {
      await render(TestSelectComponent);

      const select = screen.getByTestId('select');
      expect(select).toHaveAttribute('role', 'combobox');
      expect(select).toHaveAttribute('aria-expanded', 'false');
      expect(select).toHaveAttribute('tabindex', '0');
      expect(select).not.toHaveAttribute('aria-controls');
    });

    it('should open dropdown when clicked', async () => {
      const user = userEvent.setup();
      await render(TestSelectComponent);

      const select = screen.getByTestId('select');
      await user.click(select);

      await waitFor(() => {
        expect(select).toHaveAttribute('aria-expanded', 'true');
        expect(screen.getByTestId('dropdown')).toBeInTheDocument();
      });
    });

    it('should close dropdown when clicked again', async () => {
      const user = userEvent.setup();
      await render(TestSelectComponent);

      const select = screen.getByTestId('select');

      // Open dropdown
      await user.click(select);

      await waitFor(() => {
        expect(select).toHaveAttribute('aria-expanded', 'true');
      });

      // Close dropdown
      await user.click(select);

      await waitFor(() => {
        expect(select).toHaveAttribute('aria-expanded', 'false');
      });
    });

    it('should set aria-expanded="false" as soon as closing starts, before the exit animation ends', async () => {
      const user = userEvent.setup();
      await render(TestSelectComponent);

      const select = screen.getByTestId('select');
      await user.click(select);
      await waitFor(() => expect(select).toHaveAttribute('aria-expanded', 'true'));

      // hold detach() open the way a running exit animation would
      let release!: () => void;
      const gate = new Promise<void>(resolve => (release = resolve));
      const realDetach = NgpTemplatePortal.prototype.detach;
      const pending: Promise<void>[] = [];
      const spy = vi.spyOn(NgpTemplatePortal.prototype, 'detach').mockImplementation(function (
        this: NgpTemplatePortal<unknown>,
        options,
      ) {
        const detach = gate.then(() => realDetach.call(this, options));
        pending.push(detach);
        return detach;
      });

      try {
        await user.click(select);
        await waitFor(() => expect(select).toHaveAttribute('aria-expanded', 'false'));
        expect(screen.getByTestId('dropdown')).toBeInTheDocument();
      } finally {
        release();
        await Promise.allSettled(pending);
        spy.mockRestore();
      }

      await waitFor(() => expect(screen.queryByTestId('dropdown')).not.toBeInTheDocument());
    });

    it('should render all options when dropdown is open', async () => {
      const user = userEvent.setup();
      await render(TestSelectComponent);

      await user.click(screen.getByTestId('select'));

      await waitFor(() => {
        expect(screen.getByTestId('option-Apple')).toBeInTheDocument();
        expect(screen.getByTestId('option-Banana')).toBeInTheDocument();
        expect(screen.getByTestId('option-Cherry')).toBeInTheDocument();
      });
    });

    it('should select option and close dropdown when option is clicked', async () => {
      const user = userEvent.setup();
      const { fixture } = await render(TestSelectComponent);

      const select = screen.getByTestId('select');
      await user.click(select);

      const appleOption = screen.getByTestId('option-Apple');
      await user.click(appleOption);

      await waitFor(() => {
        expect(fixture.componentInstance.value()).toBe('Apple');
        expect(screen.getByTestId('selected-value')).toHaveTextContent('Apple');
        expect(select).toHaveAttribute('aria-expanded', 'false');
      });
    });

    it('should update selected value when value input changes', async () => {
      const { fixture } = await render(TestSelectComponent);

      // Programmatically set value
      fixture.componentInstance.value.set('Banana');
      fixture.detectChanges();

      expect(screen.getByTestId('selected-value')).toHaveTextContent('Banana');
    });
  });

  describe('Keyboard navigation', () => {
    it('should open dropdown when ArrowDown is pressed', async () => {
      await render(TestSelectComponent);

      const select = screen.getByTestId('select');
      select.focus();

      fireEvent.keyDown(select, { key: 'ArrowDown' });

      await waitFor(() => {
        expect(select).toHaveAttribute('aria-expanded', 'true');
      });
    });

    it('should open dropdown when ArrowUp is pressed', async () => {
      await render(TestSelectComponent);

      const select = screen.getByTestId('select');
      select.focus();

      fireEvent.keyDown(select, { key: 'ArrowUp' });

      await waitFor(() => {
        expect(select).toHaveAttribute('aria-expanded', 'true');
      });
    });

    it('should activate the last option when ArrowUp opens the dropdown', async () => {
      await render(TestSelectComponent);

      const select = screen.getByTestId('select');
      select.focus();

      fireEvent.keyDown(select, { key: 'ArrowUp' });

      await waitFor(() => {
        expect(screen.getByTestId('option-Cherry')).toHaveAttribute('data-active', '');
      });
    });

    it('should scroll the last option into view when ArrowUp opens the dropdown', async () => {
      @Component({
        template: `
          <div [(ngpSelectValue)]="value" ngpSelect data-testid="scrollable-select">
            <span data-testid="placeholder">Select an option</span>

            <div *ngpSelectPortal ngpSelectDropdown data-testid="dropdown">
              <div class="scrollable" data-testid="scrollable">
                @for (option of options; track option) {
                  <div
                    [ngpSelectOptionValue]="option"
                    [attr.data-testid]="'option-' + option"
                    ngpSelectOption
                  >
                    {{ option }}
                  </div>
                }
              </div>
            </div>
          </div>
        `,
        imports: [NgpSelect, NgpSelectDropdown, NgpSelectOption, NgpSelectPortal],
        styles: `
          /* the docs examples open the dropdown with an entrance animation that starts at
             scale(0.9). a static transform stands in for it so the assertion does not depend
             on where the animation happens to be when the scroll runs */
          [ngpSelectDropdown] {
            overflow: hidden;
            transform: scale(0.9);
          }

          .scrollable {
            max-height: 100px;
            overflow-y: auto;
          }

          [ngpSelectOption] {
            height: 30px;
          }
        `,
      })
      class TestScrollableSelectComponent {
        readonly options = Array.from({ length: 20 }, (_, index) => `Option${index}`);
        readonly value = signal<string | undefined>(undefined);
      }

      await render(TestScrollableSelectComponent);

      const select = screen.getByTestId('scrollable-select');
      select.focus();

      fireEvent.keyDown(select, { key: 'ArrowUp' });

      const scrollable = await screen.findByTestId('scrollable');

      await waitFor(() => {
        const lastOption = screen.getByTestId('option-Option19');
        expect(lastOption).toHaveAttribute('data-active', '');

        // compare both rects in the same coordinate space: the option sits inside the scroll
        // container, so the transform applies to both and cancels out
        const optionRect = lastOption.getBoundingClientRect();
        const scrollableRect = scrollable.getBoundingClientRect();

        expect(optionRect.bottom).toBeLessThanOrEqual(scrollableRect.bottom + 0.5);
        expect(optionRect.top).toBeGreaterThanOrEqual(scrollableRect.top - 0.5);
      });
    });

    it('should not scroll when ArrowUp opens a dropdown with no activatable option', async () => {
      const scrollToOption = vi.fn();

      @Component({
        template: `
          <div
            [(ngpSelectValue)]="value"
            [ngpSelectScrollToOption]="scrollToOption"
            ngpSelect
            data-testid="empty-select"
          >
            <span data-testid="placeholder">Select an option</span>

            <div *ngpSelectPortal ngpSelectDropdown data-testid="dropdown"></div>
          </div>
        `,
        imports: [NgpSelect, NgpSelectDropdown, NgpSelectPortal],
      })
      class TestEmptySelectComponent {
        readonly value = signal<string | undefined>(undefined);
        readonly scrollToOption = scrollToOption;
      }

      await render(TestEmptySelectComponent);

      const select = screen.getByTestId('empty-select');
      select.focus();

      fireEvent.keyDown(select, { key: 'ArrowUp' });

      await waitFor(() => {
        expect(select).toHaveAttribute('aria-expanded', 'true');
      });

      expect(scrollToOption).not.toHaveBeenCalled();
    });

    it('should keep the selected option active when ArrowUp opens the dropdown', async () => {
      const { fixture } = await render(TestSelectComponent);
      fixture.componentInstance.value.set('Banana');

      const select = screen.getByTestId('select');
      select.focus();

      fireEvent.keyDown(select, { key: 'ArrowUp' });

      await waitFor(() => {
        expect(screen.getByTestId('option-Banana')).toHaveAttribute('data-active', '');
      });
    });

    it('should open dropdown when Enter is pressed', async () => {
      await render(TestSelectComponent);

      const select = screen.getByTestId('select');
      select.focus();

      fireEvent.keyDown(select, { key: 'Enter' });

      await waitFor(() => {
        expect(select).toHaveAttribute('aria-expanded', 'true');
      });
    });

    it('should open dropdown when Space is pressed', async () => {
      await render(TestSelectComponent);

      const select = screen.getByTestId('select');
      select.focus();

      fireEvent.keyDown(select, { key: ' ' });

      await waitFor(() => {
        expect(select).toHaveAttribute('aria-expanded', 'true');
      });
    });

    it('should navigate through options with arrow keys when dropdown is open', async () => {
      const user = userEvent.setup();
      await render(TestSelectComponent);

      const select = screen.getByTestId('select');
      await user.click(select);

      // First option should be active initially
      await waitFor(() => {
        expect(screen.getByTestId('option-Apple')).toHaveAttribute('data-active', '');
      });

      // Navigate to next option
      fireEvent.keyDown(select, { key: 'ArrowDown' });
      await waitFor(() => {
        expect(screen.getByTestId('option-Banana')).toHaveAttribute('data-active', '');
      });

      // Navigate to previous option
      fireEvent.keyDown(select, { key: 'ArrowUp' });
      await waitFor(() => {
        expect(screen.getByTestId('option-Apple')).toHaveAttribute('data-active', '');
      });
    });

    it('should select active option when Enter is pressed', async () => {
      const user = userEvent.setup();
      const { fixture } = await render(TestSelectComponent);

      const select = screen.getByTestId('select');
      await user.click(select);

      // Navigate to Banana
      fireEvent.keyDown(select, { key: 'ArrowDown' });

      // Select it
      fireEvent.keyDown(select, { key: 'Enter' });

      await waitFor(() => {
        expect(fixture.componentInstance.value()).toBe('Banana');
        expect(select).toHaveAttribute('aria-expanded', 'false');
      });
    });

    it('should jump to first option when Home is pressed', async () => {
      const user = userEvent.setup();
      await render(TestSelectComponent);

      const select = screen.getByTestId('select');
      await user.click(select);

      // Navigate to last option first
      fireEvent.keyDown(select, { key: 'ArrowDown' });
      fireEvent.keyDown(select, { key: 'ArrowDown' });

      // Jump to first
      fireEvent.keyDown(select, { key: 'Home' });

      expect(screen.getByTestId('option-Apple')).toHaveAttribute('data-active', '');
    });

    it('should jump to last option when End is pressed', async () => {
      const user = userEvent.setup();
      await render(TestSelectComponent);

      const select = screen.getByTestId('select');
      await user.click(select);

      // Jump to last
      fireEvent.keyDown(select, { key: 'End' });
      expect(screen.getByTestId('option-Cherry')).toHaveAttribute('data-active', '');
    });
  });

  describe('Multiple selection', () => {
    it('should allow multiple selections', async () => {
      const user = userEvent.setup();
      const { fixture } = await render(TestMultiSelectComponent);

      const select = screen.getByTestId('multi-select');
      await user.click(select);

      // Select Apple
      await user.click(screen.getByTestId('option-Apple'));
      expect(fixture.componentInstance.value()).toEqual(['Apple']);
      expect(select).toHaveAttribute('aria-expanded', 'true'); // Should stay open

      // Select Banana
      await user.click(screen.getByTestId('option-Banana'));
      expect(fixture.componentInstance.value()).toEqual(['Apple', 'Banana']);
      expect(select).toHaveAttribute('aria-expanded', 'true'); // Should stay open
    });

    // it('should deselect already selected option in multiple mode', async () => {
    //   const user = userEvent.setup();
    //   const { fixture } = await render(TestMultiSelectComponent);

    //   const select = screen.getByTestId('multi-select');
    //   await user.click(select);

    //   // Select Apple
    //   await user.click(screen.getByTestId('option-Apple'));
    //   expect(fixture.componentInstance.value()).toEqual(['Apple']);

    //   // Try to select Apple again
    //   await user.click(select);
    //   await user.click(screen.getByTestId('option-Apple'));
    //   expect(fixture.componentInstance.value()).toEqual(['']);
    // });

    it('should show data-multiple attribute when multiple is enabled', async () => {
      await render(TestMultiSelectComponent);

      const select = screen.getByTestId('multi-select');
      expect(select).toHaveAttribute('data-multiple', '');
    });
  });

  describe('Disabled state', () => {
    afterEach(async () => {
      // The dropdown is portalled to the body, so destroying the fixture alone leaves it behind.
      if (screen.queryByRole('listbox')) {
        await userEvent.keyboard('{Escape}');
        await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
      }
    });

    it('should have correct attributes when disabled', async () => {
      await render(TestDisabledSelectComponent);

      const select = screen.getByTestId('disabled-select');
      expect(select).toHaveAttribute('data-disabled', '');
      expect(select).toHaveAttribute('aria-disabled', 'true');
      expect(select).toHaveAttribute('tabindex', '-1');
    });

    it('should update aria-disabled when the disabled state changes', async () => {
      const { fixture } = await render(TestDisablableSelectAndOptionComponent);

      const select = screen.getByTestId('select');
      expect(select).toHaveAttribute('aria-disabled', 'false');

      fixture.componentInstance.disabled.set(true);
      fixture.detectChanges();
      expect(select).toHaveAttribute('aria-disabled', 'true');

      fixture.componentInstance.disabled.set(false);
      fixture.detectChanges();
      expect(select).toHaveAttribute('aria-disabled', 'false');
    });

    it('should expose a read-only view of the disabled state on the injected state', async () => {
      const disabled = signal(true);
      const { fixture } = await render(
        `<div [ngpSelectDisabled]="disabled()" ngpSelect captureFilteredSelectState></div>`,
        {
          imports: [NgpSelect, CaptureFilteredSelectStateDirective],
          componentProperties: { disabled },
        },
      );
      const { state } = fixture.debugElement
        .query(By.directive(CaptureFilteredSelectStateDirective))
        .injector.get(CaptureFilteredSelectStateDirective);

      const readonlyDisabled = state().disabled.asReadonly();
      expect(readonlyDisabled()).toBe(true);

      disabled.set(false);
      fixture.detectChanges();
      expect(readonlyDisabled()).toBe(false);
    });

    it('should carry aria-disabled while closed and hand the disabled state over to ngpSelectInput while open', async () => {
      const user = userEvent.setup();
      const disabled = signal(true);
      const { fixture } = await render(
        `<div [ngpSelectDisabled]="disabled()" ngpSelect data-testid="select">
          <div *ngpSelectPortal ngpSelectDropdown>
            <input ngpSelectInput data-testid="select-input" />
            <div ngpSelectList>
              <div ngpSelectOptionValue="Apple" ngpSelectOption>Apple</div>
            </div>
          </div>
        </div>`,
        {
          imports: [
            NgpSelect,
            NgpSelectDropdown,
            NgpSelectInput,
            NgpSelectList,
            NgpSelectOption,
            NgpSelectPortal,
          ],
          componentProperties: { disabled },
        },
      );

      // Closed, the input is not rendered, so the host is still the combobox.
      const select = screen.getByTestId('select');
      expect(select).toHaveAttribute('role', 'combobox');
      expect(select).toHaveAttribute('aria-disabled', 'true');

      disabled.set(false);
      fixture.detectChanges();
      await user.click(select);
      const input = await screen.findByTestId('select-input');
      await waitFor(() => expect(select).not.toHaveAttribute('role'));

      disabled.set(true);
      fixture.detectChanges();
      expect(select).not.toHaveAttribute('aria-disabled');
      expect(input).toBeDisabled();
    });

    it('should set aria-disabled on a disabled option and follow its disabled input', async () => {
      const user = userEvent.setup();
      const { fixture } = await render(TestDisablableSelectAndOptionComponent);

      await user.click(screen.getByTestId('select'));
      const leek = await screen.findByTestId('option-Leek');
      expect(leek).toHaveAttribute('aria-disabled', 'true');
      expect(screen.getByTestId('option-Apple')).toHaveAttribute('aria-disabled', 'false');

      fixture.componentInstance.leekDisabled.set(false);
      fixture.detectChanges();
      expect(leek).toHaveAttribute('aria-disabled', 'false');

      fixture.componentInstance.leekDisabled.set(true);
      fixture.detectChanges();
      expect(leek).toHaveAttribute('aria-disabled', 'true');
    });

    it('should disable every option while the select is disabled', async () => {
      const user = userEvent.setup();
      const { fixture } = await render(TestDisablableSelectAndOptionComponent);

      await user.click(screen.getByTestId('select'));
      const apple = await screen.findByTestId('option-Apple');
      const leek = screen.getByTestId('option-Leek');

      fixture.componentInstance.disabled.set(true);
      fixture.detectChanges();
      expect(apple).toHaveAttribute('aria-disabled', 'true');
      expect(apple).toHaveAttribute('data-disabled');
      expect(leek).toHaveAttribute('aria-disabled', 'true');
      expect(leek).toHaveAttribute('data-disabled');

      fixture.componentInstance.disabled.set(false);
      fixture.detectChanges();
      expect(apple).toHaveAttribute('aria-disabled', 'false');
      expect(apple).not.toHaveAttribute('data-disabled');
      expect(leek).toHaveAttribute('aria-disabled', 'true');
      expect(leek).toHaveAttribute('data-disabled');
    });

    it('should not open dropdown when clicked and disabled', async () => {
      const user = userEvent.setup();
      await render(TestDisabledSelectComponent);

      const select = screen.getByTestId('disabled-select');
      await user.click(select);

      expect(select).toHaveAttribute('aria-expanded', 'false');
    });

    it('should not respond to keyboard events when disabled', async () => {
      await render(TestDisabledSelectComponent);

      const select = screen.getByTestId('disabled-select');

      fireEvent.keyDown(select, { key: 'ArrowDown' });
      expect(select).toHaveAttribute('aria-expanded', 'false');

      fireEvent.keyDown(select, { key: 'Enter' });
      expect(select).toHaveAttribute('aria-expanded', 'false');

      fireEvent.keyDown(select, { key: ' ' });
      expect(select).toHaveAttribute('aria-expanded', 'false');
    });
  });

  describe('Focus management', () => {
    it('should close dropdown when focus is lost', async () => {
      const user = userEvent.setup();
      await render(TestSelectComponent);

      const select = screen.getByTestId('select');
      await user.click(select);

      await waitFor(() => {
        expect(select).toHaveAttribute('aria-expanded', 'true');
      });

      // Blur the select
      fireEvent.blur(select);

      await waitFor(() => {
        expect(select).toHaveAttribute('aria-expanded', 'false');
      });
    });
  });

  describe('Mouse interactions', () => {
    it('should activate option on pointer enter', async () => {
      const user = userEvent.setup();
      await render(TestSelectComponent);

      const select = screen.getByTestId('select');
      await user.click(select);

      const bananaOption = screen.getByTestId('option-Banana');
      fireEvent.pointerEnter(bananaOption);

      await waitFor(() => {
        expect(bananaOption).toHaveAttribute('data-active', '');
      });
    });

    it('should deactivate option on pointer leave', async () => {
      const user = userEvent.setup();
      await render(TestSelectComponent);

      const select = screen.getByTestId('select');
      await user.click(select);

      const bananaOption = screen.getByTestId('option-Banana');
      fireEvent.pointerEnter(bananaOption);
      await waitFor(() => {
        expect(bananaOption).toHaveAttribute('data-active', '');
      });

      fireEvent.pointerLeave(bananaOption);

      await waitFor(() => {
        expect(bananaOption).not.toHaveAttribute('data-active');
      });
    });
  });

  describe('Keyboard focus ring', () => {
    // the manager ignores the pointer for 200ms after a keyboard move, as the move may scroll
    // an option under a resting cursor
    const pointerIgnoreToLapse = () => new Promise(resolve => setTimeout(resolve, 250));

    it('should set data-focus-visible on the option the keyboard makes active', async () => {
      const user = userEvent.setup();
      await render(TestSelectComponent);

      const select = screen.getByTestId('select');
      await user.click(select);
      await waitFor(() => {
        expect(screen.getByTestId('option-Apple')).toHaveAttribute('data-active', '');
      });
      expect(screen.getByTestId('option-Apple')).not.toHaveAttribute('data-focus-visible');

      fireEvent.keyDown(select, { key: 'ArrowDown' });

      await waitFor(() => {
        expect(screen.getByTestId('option-Banana')).toHaveAttribute('data-focus-visible', '');
      });
      expect(screen.getByTestId('option-Apple')).not.toHaveAttribute('data-focus-visible');
    });

    it('should clear data-focus-visible when the pointer makes another option active', async () => {
      const user = userEvent.setup();
      await render(TestSelectComponent);

      const select = screen.getByTestId('select');
      await user.click(select);
      fireEvent.keyDown(select, { key: 'ArrowDown' });
      await waitFor(() => {
        expect(screen.getByTestId('option-Banana')).toHaveAttribute('data-focus-visible', '');
      });
      await pointerIgnoreToLapse();

      fireEvent.pointerEnter(screen.getByTestId('option-Cherry'));

      await waitFor(() => {
        expect(screen.getByTestId('option-Cherry')).toHaveAttribute('data-active', '');
      });
      expect(screen.getByTestId('option-Cherry')).not.toHaveAttribute('data-focus-visible');
      expect(screen.getByTestId('option-Banana')).not.toHaveAttribute('data-focus-visible');
    });

    it('should set data-focus-visible again on a keyboard move after the pointer', async () => {
      const user = userEvent.setup();
      await render(TestSelectComponent);

      const select = screen.getByTestId('select');
      await user.click(select);
      fireEvent.pointerEnter(screen.getByTestId('option-Cherry'));
      await waitFor(() => {
        expect(screen.getByTestId('option-Cherry')).toHaveAttribute('data-active', '');
      });

      fireEvent.keyDown(select, { key: 'ArrowUp' });

      await waitFor(() => {
        expect(screen.getByTestId('option-Banana')).toHaveAttribute('data-focus-visible', '');
      });
    });
  });

  describe('Activated output', () => {
    it('should emit activated when option with value is clicked', async () => {
      const user = userEvent.setup();
      const { fixture } = await render(TestActivatedOutputComponent);
      const component = fixture.componentInstance;

      const select = screen.getByTestId('activated-select');
      await user.click(select);

      const appleOption = screen.getByTestId('option-Apple');
      await user.click(appleOption);

      expect(component.activatedOptions).toContain('Apple');
      expect(component.value()).toBe('Apple');
    });

    it('should emit activated when option without value is clicked', async () => {
      const user = userEvent.setup();
      const { fixture } = await render(TestActivatedOutputComponent);
      const component = fixture.componentInstance;

      // First select a value
      component.value.set('Banana');
      fixture.detectChanges();

      const select = screen.getByTestId('activated-select');
      await user.click(select);

      const clearOption = screen.getByTestId('clear-option');
      await user.click(clearOption);

      expect(component.clearActivatedCount).toBe(1);
      expect(component.value()).toBeUndefined();
    });

    it('should emit activated when Enter is pressed on option with value', async () => {
      const { fixture } = await render(TestActivatedOutputComponent);
      const component = fixture.componentInstance;

      const select = screen.getByTestId('activated-select');
      select.focus();

      // Open dropdown
      fireEvent.keyDown(select, { key: 'ArrowDown' });

      await waitFor(() => {
        expect(select).toHaveAttribute('aria-expanded', 'true');
      });

      // Navigate to Apple (skip the Clear option which has no value)
      fireEvent.keyDown(select, { key: 'ArrowDown' });

      // Select with Enter
      fireEvent.keyDown(select, { key: 'Enter' });

      await waitFor(() => {
        expect(component.activatedOptions).toContain('Apple');
        expect(component.value()).toBe('Apple');
      });
    });

    it('should emit activated when Enter is pressed on option without value', async () => {
      const { fixture } = await render(TestActivatedOutputComponent);
      const component = fixture.componentInstance;

      // First select a value
      component.value.set('Cherry');
      fixture.detectChanges();

      const select = screen.getByTestId('activated-select');
      select.focus();

      // Open dropdown
      fireEvent.keyDown(select, { key: 'ArrowDown' });

      await waitFor(() => {
        expect(select).toHaveAttribute('aria-expanded', 'true');
      });

      // The Clear option (no value) should be first
      // Navigate to it using Home key to ensure we're at the beginning
      fireEvent.keyDown(select, { key: 'Home' });

      // Select with Enter - this should trigger the activated output
      fireEvent.keyDown(select, { key: 'Enter' });

      await waitFor(() => {
        expect(component.clearActivatedCount).toBe(1);
        expect(component.value()).toBeUndefined();
      });
    });

    it('should emit activated for each click on the same option', async () => {
      const user = userEvent.setup();
      const { fixture } = await render(TestActivatedOutputComponent);
      const component = fixture.componentInstance;

      const select = screen.getByTestId('activated-select');

      // Click option multiple times
      await user.click(select);
      await user.click(screen.getByTestId('option-Apple'));

      await user.click(select);
      await user.click(screen.getByTestId('option-Apple'));

      await user.click(select);
      await user.click(screen.getByTestId('option-Apple'));

      expect(component.activatedOptions.filter(o => o === 'Apple').length).toBe(3);
    });
  });

  describe('ARIA attributes', () => {
    it('should carry its id on the host', async () => {
      await render(TestSelectComponent);

      expect(screen.getByTestId('select').id).toMatch(/^ngp-select/);
    });

    it('should have correct aria-controls when dropdown is open', async () => {
      const user = userEvent.setup();
      await render(TestSelectComponent);

      const select = screen.getByTestId('select');
      await user.click(select);

      const dropdown = screen.getByTestId('dropdown');

      await waitFor(() => {
        expect(dropdown.getAttribute('id')).toBeTruthy();
        expect(select).toHaveAttribute('aria-controls', dropdown.getAttribute('id'));
      });
    });

    it('should have correct aria-activedescendant when option is active', async () => {
      const user = userEvent.setup();
      await render(TestSelectComponent);

      const select = screen.getByTestId('select');
      await user.click(select);

      await waitFor(() => {
        expect(screen.getByTestId('option-Apple')).toHaveAttribute('data-active', '');
      });

      const appleOption = screen.getByTestId('option-Apple');
      const optionId = appleOption.getAttribute('id');
      expect(optionId).toBeTruthy();
      expect(select).toHaveAttribute('aria-activedescendant', optionId);
    });

    it('should validate aria-activedescendant when the active option is filtered out while open', async () => {
      const user = userEvent.setup();
      const { fixture } = await render(FilteredSelectComponent);
      const component = fixture.componentInstance;

      const select = screen.getByTestId('filtered-select');
      await user.click(select);

      await waitFor(() => {
        expect(screen.getByTestId('filtered-option-Apple')).toHaveAttribute('data-active', '');
      });

      fireEvent.keyDown(select, { key: 'ArrowDown' });
      fireEvent.keyDown(select, { key: 'ArrowDown' });

      await waitFor(() => {
        expect(screen.getByTestId('filtered-option-Cherry')).toHaveAttribute('data-active', '');
      });

      const staleId = screen.getByTestId('filtered-option-Cherry').id;

      component.filter = 'App';
      fixture.detectChanges();

      await waitFor(() => {
        expect(screen.queryByTestId('filtered-option-Cherry')).not.toBeInTheDocument();

        const appleOption = screen.getByTestId('filtered-option-Apple');
        const activeId = select.getAttribute('aria-activedescendant');
        expect(activeId).toBe(appleOption.id);
        expect(document.getElementById(activeId as string)).toBe(appleOption);
      });
      expect(document.getElementById(staleId)).toBeNull();
    });

    it('should clear aria-activedescendant when filtering to no options while open', async () => {
      const user = userEvent.setup();
      const { fixture } = await render(FilteredSelectComponent);
      const component = fixture.componentInstance;

      const select = screen.getByTestId('filtered-select');
      await user.click(select);

      fireEvent.keyDown(select, { key: 'ArrowDown' });
      await waitFor(() => {
        expect(screen.getByTestId('filtered-option-Banana')).toHaveAttribute('data-active', '');
      });

      const staleId = screen.getByTestId('filtered-option-Banana').id;

      component.filter = 'zzz';
      fixture.detectChanges();

      await waitFor(() => {
        expect(screen.getByTestId('filtered-empty')).toBeInTheDocument();
        expect(select).not.toHaveAttribute('aria-activedescendant');
      });
      expect(document.getElementById(staleId)).toBeNull();
    });

    it('should not validate changed options while closed', async () => {
      const { fixture } = await render(ClosedOptionsSelectComponent);
      const component = fixture.componentInstance;
      const state = component.selectState().state();

      expect(state.open()).toBe(false);
      state.activeDescendantManager.activateByIndex(2);
      expect(state.activeDescendantManager.index()).toBe(2);

      component.filter = 'App';
      fixture.detectChanges();
      await fixture.whenStable();

      expect(screen.queryByTestId('closed-option-Cherry')).not.toBeInTheDocument();
      expect(state.open()).toBe(false);
      expect(state.activeDescendantManager.index()).toBe(2);
    });

    it('should set aria-selected on selected options', async () => {
      const user = userEvent.setup();
      await render(TestSelectComponent);

      const select = screen.getByTestId('select');
      await user.click(select);

      const appleOption = screen.getByTestId('option-Apple');
      await user.click(appleOption);

      // Reopen to check aria-selected
      await user.click(select);
      expect(appleOption).toHaveAttribute('aria-selected', 'true');
    });

    it('should have listbox role on dropdown', async () => {
      const user = userEvent.setup();
      await render(TestSelectComponent);

      await user.click(screen.getByTestId('select'));
      const dropdown = screen.getByTestId('dropdown');
      await waitFor(() => {
        expect(dropdown).toHaveAttribute('role', 'listbox');
      });
    });

    it('should set aria-multiselectable="false" on the dropdown in single selection mode', async () => {
      const user = userEvent.setup();
      await render(TestSelectComponent);

      await user.click(screen.getByTestId('select'));
      await waitFor(() => {
        expect(screen.getByTestId('dropdown')).toHaveAttribute('aria-multiselectable', 'false');
      });
    });

    it('should set aria-multiselectable="true" on the dropdown in multiple selection mode', async () => {
      const user = userEvent.setup();
      await render(TestMultiSelectComponent);

      await user.click(screen.getByTestId('multi-select'));
      await waitFor(() => {
        expect(screen.getByTestId('dropdown')).toHaveAttribute('aria-multiselectable', 'true');
      });
    });

    it('should have option role on options', async () => {
      const user = userEvent.setup();
      await render(TestSelectComponent);

      await user.click(screen.getByTestId('select'));

      await waitFor(() => {
        expect(screen.getByTestId('option-Apple')).toHaveAttribute('role', 'option');
        expect(screen.getByTestId('option-Banana')).toHaveAttribute('role', 'option');
        expect(screen.getByTestId('option-Cherry')).toHaveAttribute('role', 'option');
      });
    });
  });

  describe('Virtual Scrolling', () => {
    @Component({
      template: `
        <div
          [(ngpSelectValue)]="value"
          [ngpSelectScrollToOption]="customScrollToOption"
          [ngpSelectOptions]="allOptions"
          (ngpSelectValueChange)="onValueChange($event)"
          (ngpSelectOpenChange)="onOpenChange($event)"
          ngpSelect
          data-testid="virtual-select"
        >
          @if (value(); as selectedValue) {
            <span data-testid="selected-value">{{ selectedValue }}</span>
          } @else {
            <span data-testid="placeholder">Select from many options</span>
          }

          <div *ngpSelectPortal ngpSelectDropdown data-testid="virtual-dropdown">
            @for (item of renderedItems; track item.index) {
              <div
                [ngpSelectOptionValue]="item.value"
                [ngpSelectOptionIndex]="item.index"
                [attr.data-testid]="'virtual-option-' + item.index"
                ngpSelectOption
              >
                {{ item.value }} ({{ item.index }})
              </div>
            }
          </div>
        </div>
      `,
      imports: [NgpSelect, NgpSelectDropdown, NgpSelectOption, NgpSelectPortal],
    })
    class VirtualScrollingTestComponent {
      value = signal<string | undefined>(undefined);
      open = false;
      scrollToOptionCalled = false;
      lastScrollIndex = -1;

      // All options for virtual scrolling (simulating a large dataset)
      allOptions = [
        'Option 0',
        'Option 1',
        'Option 2',
        'Option 3',
        'Option 4',
        'Option 5',
        'Option 6',
        'Option 7',
        'Option 8',
        'Option 9',
        'Option 10',
        'Option 11',
        'Option 12',
        'Option 13',
        'Option 14',
        'Option 15',
        'Option 16',
        'Option 17',
        'Option 18',
        'Option 19',
      ];

      // Simulated virtual scrolling - only render visible items
      startIndex = 0;
      endIndex = 5; // Only show 6 items at a time

      get renderedItems() {
        return this.allOptions
          .slice(this.startIndex, this.endIndex + 1)
          .map((value, displayIndex) => ({
            value,
            index: this.startIndex + displayIndex,
          }));
      }

      onValueChange(value: string) {
        this.value.set(value);
      }

      onOpenChange(event: boolean) {
        this.open = event;
      }

      customScrollToOption = (index: number) => {
        this.scrollToOptionCalled = true;
        this.lastScrollIndex = index;

        // Simulate virtual scrolling by updating the rendered range
        const itemsToShow = 6;
        this.startIndex = Math.max(0, index - Math.floor(itemsToShow / 2));
        this.endIndex = Math.min(this.allOptions.length - 1, this.startIndex + itemsToShow - 1);
      };
    }

    @Component({
      template: `
        <div
          [(ngpSelectValue)]="value"
          [ngpSelectOptions]="allOptions"
          [ngpSelectMultiple]="true"
          (ngpSelectValueChange)="onValueChange($event)"
          ngpSelect
          data-testid="virtual-multi-select"
        >
          @if (value().length > 0) {
            <span data-testid="selected-values">{{ value().join(', ') }}</span>
          } @else {
            <span data-testid="placeholder">Select multiple options</span>
          }

          <div *ngpSelectPortal ngpSelectDropdown data-testid="virtual-multi-dropdown">
            @for (item of renderedItems; track item.index) {
              <div
                [ngpSelectOptionValue]="item.value"
                [ngpSelectOptionIndex]="item.index"
                [attr.data-testid]="'virtual-multi-option-' + item.index"
                ngpSelectOption
              >
                {{ item.value }}
              </div>
            }
          </div>
        </div>
      `,
      imports: [NgpSelect, NgpSelectDropdown, NgpSelectOption, NgpSelectPortal],
    })
    class VirtualMultiSelectTestComponent {
      value = signal<string[]>([]);

      allOptions = [
        'Multi Option 0',
        'Multi Option 1',
        'Multi Option 2',
        'Multi Option 3',
        'Multi Option 4',
        'Multi Option 5',
      ];

      // Only render first 3 items to test virtual scrolling
      get renderedItems() {
        return this.allOptions.slice(0, 3).map((value, index) => ({ value, index }));
      }

      onValueChange(values: string[]) {
        this.value.set(values);
      }
    }

    afterEach(() => {
      const dropdown = screen.queryByRole('listbox');
      if (dropdown) {
        dropdown.remove();
      }
    });

    describe('Virtual Scrolling Integration', () => {
      it('should use allOptions for active descendant count instead of DOM options', async () => {
        const { fixture } = await render(VirtualScrollingTestComponent);
        const component = fixture.componentInstance;

        // Component has 20 allOptions but only renders 6 items
        expect(component.allOptions.length).toBe(20);
        expect(component.renderedItems.length).toBe(6);

        const user = userEvent.setup();
        const select = screen.getByTestId('virtual-select');
        await user.click(select);

        await waitFor(() => {
          // The select should know about all 20 options for keyboard navigation
          // even though only 6 are rendered in DOM
          expect(component.open).toBeTruthy();
        });
      });

      it('should call custom scroll function when opening dropdown with selected item', async () => {
        const { fixture } = await render(VirtualScrollingTestComponent);
        const component = fixture.componentInstance;

        // Set a value that's not in the initially rendered range
        component.value.set('Option 10');
        fixture.detectChanges();

        const user = userEvent.setup();
        const select = screen.getByTestId('virtual-select');
        await user.click(select);

        await waitFor(() => {
          // Custom scroll function should be called with the index of the selected option
          expect(component.scrollToOptionCalled).toBeTruthy();
          expect(component.lastScrollIndex).toBe(10);
        });
      });

      it('should handle keyboard navigation with virtual indices', async () => {
        const { fixture } = await render(VirtualScrollingTestComponent);
        const component = fixture.componentInstance;

        const select = screen.getByTestId('virtual-select');
        select.focus();

        // Open dropdown
        fireEvent.keyDown(select, { key: 'ArrowDown' });

        await waitFor(() => {
          expect(component.open).toBeTruthy();
          // Wait for the dropdown to be rendered
          expect(screen.getByTestId('virtual-dropdown')).toBeInTheDocument();
        });

        // First rendered option (index 0) should be active
        const firstOption = screen.getByTestId('virtual-option-0');
        await waitFor(() => {
          expect(firstOption).toHaveAttribute('data-active');
        });
        // Navigate down should go to index 1
        fireEvent.keyDown(select, { key: 'ArrowDown' });
        const secondOption = screen.getByTestId('virtual-option-1');
        await waitFor(() => {
          expect(secondOption).toHaveAttribute('data-active');
        });
      });

      it('should select options by index when virtual scrolling is used', async () => {
        const { fixture } = await render(VirtualScrollingTestComponent);
        const component = fixture.componentInstance;

        const user = userEvent.setup();
        const select = screen.getByTestId('virtual-select');
        await user.click(select);

        // Click on the option with index 2
        const option = screen.getByTestId('virtual-option-2');
        await user.click(option);

        await waitFor(() => {
          expect(component.value()).toBe('Option 2');
          // Dropdown should close after selection
          expect(component.open).toBeFalsy();
        });
      });

      it('should support option selection with Enter key using virtual indices', async () => {
        const { fixture } = await render(VirtualScrollingTestComponent);
        const component = fixture.componentInstance;

        const select = screen.getByTestId('virtual-select');
        select.focus();

        // Open dropdown
        fireEvent.keyDown(select, { key: 'ArrowDown' });

        await waitFor(() => {
          expect(component.open).toBeTruthy();
          expect(screen.getByTestId('virtual-dropdown')).toBeInTheDocument();
        });

        // Navigate to index 1
        fireEvent.keyDown(select, { key: 'ArrowDown' });

        // Wait for navigation to complete
        await waitFor(() => {
          const secondOption = screen.getByTestId('virtual-option-1');
          expect(secondOption).toHaveAttribute('data-active');
        });

        // Select with Enter
        fireEvent.keyDown(select, { key: 'Enter' });

        // Dropdown closes after selection in single-select mode
        await waitFor(() => {
          expect(component.value()).toBe('Option 1');
          expect(component.open).toBeFalsy();
        });
      });

      it('should handle pointer events correctly with virtual indices', async () => {
        const user = userEvent.setup();
        await render(VirtualScrollingTestComponent);

        const select = screen.getByTestId('virtual-select');
        await user.click(select);

        const option = screen.getByTestId('virtual-option-3');

        // Hover over option should activate it
        fireEvent.pointerEnter(option);
        await waitFor(() => {
          expect(option).toHaveAttribute('data-active');
        });

        // Unhover should deactivate
        fireEvent.pointerLeave(option);
        await waitFor(() => {
          expect(option).not.toHaveAttribute('data-active');
        });
      });

      it('should find selected option from allOptions when opening dropdown', async () => {
        @Component({
          template: `
            <div
              [(ngpSelectValue)]="value"
              [ngpSelectOptions]="allOptions"
              (ngpSelectValueChange)="onValueChange($event)"
              ngpSelect
              data-testid="preselected-select"
            >
              <span>{{ value() || 'Select an option' }}</span>

              <div *ngpSelectPortal ngpSelectDropdown>
                <!-- Only render a subset of all options -->
                @for (option of visibleOptions; track option; let i = $index) {
                  <div
                    [ngpSelectOptionValue]="option"
                    [ngpSelectOptionIndex]="allOptions.indexOf(option)"
                    [attr.data-testid]="'preselected-option-' + allOptions.indexOf(option)"
                    ngpSelectOption
                  >
                    {{ option }}
                  </div>
                }
              </div>
            </div>
          `,
          imports: [NgpSelect, NgpSelectDropdown, NgpSelectOption, NgpSelectPortal],
        })
        class PreselectedVirtualComponent {
          value = signal('Virtual Option 5'); // Pre-select an option
          allOptions = [
            'Virtual Option 0',
            'Virtual Option 1',
            'Virtual Option 2',
            'Virtual Option 3',
            'Virtual Option 4',
            'Virtual Option 5',
          ];

          // Only show options 3-5
          get visibleOptions() {
            return this.allOptions.slice(3);
          }

          onValueChange(value: string) {
            this.value.set(value);
          }
        }

        const { fixture } = await render(PreselectedVirtualComponent);
        const component = fixture.componentInstance;

        // Verify initial state
        expect(component.value()).toBe('Virtual Option 5');

        const user = userEvent.setup();
        const select = screen.getByTestId('preselected-select');
        await user.click(select);

        // The selected option should be active even though it comes from allOptions
        const selectedOption = screen.getByTestId('preselected-option-5');
        await waitFor(() => {
          expect(selectedOption).toHaveAttribute('data-active');
        });
      });

      it('should handle keyboard navigation across large virtual datasets', async () => {
        const { fixture } = await render(VirtualScrollingTestComponent);
        const component = fixture.componentInstance;

        const select = screen.getByTestId('virtual-select');
        select.focus();

        // Open dropdown
        fireEvent.keyDown(select, { key: 'ArrowDown' });

        await waitFor(() => {
          expect(component.open).toBeTruthy();
        });

        // Initially renders indices 0-5
        expect(component.renderedItems.length).toBe(6);
        expect(component.renderedItems[0].index).toBe(0);

        // Navigate multiple times - keyboard navigation should work even beyond rendered items
        for (let i = 0; i < 8; i++) {
          fireEvent.keyDown(select, { key: 'ArrowDown' });
        }

        // We should now be at index 8 (0 + 8 arrow downs)
        // Verify that activeDescendantManager navigated correctly and dropdown is still open
        await waitFor(() => {
          expect(select).toHaveAttribute('aria-expanded', 'true');
        });
      });

      it('should wrap navigation correctly with virtual scrolling', async () => {
        const { fixture } = await render(VirtualScrollingTestComponent);
        const component = fixture.componentInstance;

        const select = screen.getByTestId('virtual-select');
        select.focus();

        // Open dropdown
        fireEvent.keyDown(select, { key: 'ArrowDown' });

        await waitFor(() => {
          expect(component.open).toBeTruthy();
        });

        // Jump to end - should navigate to last option
        fireEvent.keyDown(select, { key: 'End' });

        // Verify navigation happened (activeDescendantManager still works)
        await waitFor(() => {
          // The dropdown is still open and navigation worked
          expect(select).toHaveAttribute('aria-expanded', 'true');
        });

        // Jump to beginning
        fireEvent.keyDown(select, { key: 'Home' });

        // Should navigate to first option
        const firstOption = screen.getByTestId('virtual-option-0');
        await waitFor(() => {
          expect(firstOption).toHaveAttribute('data-active');
        });
      });
    });

    describe('Virtual Scrolling with Multiple Selection', () => {
      it('should support multiple selection with virtual scrolling', async () => {
        const { fixture } = await render(VirtualMultiSelectTestComponent);
        const component = fixture.componentInstance;

        const user = userEvent.setup();
        const select = screen.getByTestId('virtual-multi-select');
        await user.click(select);

        // Select multiple options
        await user.click(screen.getByTestId('virtual-multi-option-0'));
        expect(component.value()).toEqual(['Multi Option 0']);

        await user.click(screen.getByTestId('virtual-multi-option-2'));
        expect(component.value()).toEqual(['Multi Option 0', 'Multi Option 2']);

        // Dropdown should stay open
        await waitFor(() => {
          expect(screen.getByTestId('virtual-multi-option-1')).toBeInTheDocument();
        });
      });

      it('should show selected state for virtual options in multi-select', async () => {
        const { fixture } = await render(VirtualMultiSelectTestComponent);
        const component = fixture.componentInstance;

        // Pre-select some options
        component.value.set(['Multi Option 1']);
        fixture.detectChanges();

        const user = userEvent.setup();
        const select = screen.getByTestId('virtual-multi-select');
        await user.click(select);

        // Check that selected option is marked
        const selectedOption = screen.getByTestId('virtual-multi-option-1');
        await waitFor(() => {
          expect(selectedOption).toHaveAttribute('data-selected');
        });

        // Non-selected option should not be marked
        const unselectedOption = screen.getByTestId('virtual-multi-option-0');
        expect(unselectedOption).not.toHaveAttribute('data-selected');
      });

      it('should handle keyboard selection in multi-select with virtual scrolling', async () => {
        const { fixture } = await render(VirtualMultiSelectTestComponent);
        const component = fixture.componentInstance;

        const select = screen.getByTestId('virtual-multi-select');
        select.focus();

        // Open dropdown
        fireEvent.keyDown(select, { key: 'ArrowDown' });

        await waitFor(() => {
          expect(select).toHaveAttribute('aria-expanded', 'true');
        });

        // Navigate and select
        fireEvent.keyDown(select, { key: 'ArrowDown' });
        fireEvent.keyDown(select, { key: 'Enter' });

        expect(component.value()).toContain('Multi Option 1');

        // Dropdown should remain open
        expect(select).toHaveAttribute('aria-expanded', 'true');

        // Select another option
        fireEvent.keyDown(select, { key: 'ArrowUp' });
        fireEvent.keyDown(select, { key: 'Enter' });

        expect(component.value()).toContain('Multi Option 0');
        expect(component.value()).toHaveLength(2);
      });
    });

    describe('Custom Scroll Function Integration', () => {
      it('should call custom scroll function when opening with preselected value', async () => {
        const { fixture } = await render(VirtualScrollingTestComponent);
        const component = fixture.componentInstance;

        // Select an option outside the initially rendered range
        component.value.set('Option 15');
        fixture.detectChanges();

        const select = screen.getByTestId('virtual-select');
        // Open dropdown - should call scrollToOption to show the selected option
        const user = userEvent.setup();
        await user.click(select);

        await waitFor(() => {
          expect(component.open).toBeTruthy();
          // Custom scroll function should be called with the index of the selected option
          expect(component.scrollToOptionCalled).toBeTruthy();
          expect(component.lastScrollIndex).toBe(15);
        });
      });

      it('should not call default scrollIntoView when custom scroll function is provided', async () => {
        const { fixture } = await render(VirtualScrollingTestComponent);
        const component = fixture.componentInstance;

        // Spy on scrollIntoView to ensure it's not called
        const scrollIntoViewSpy = vi
          .spyOn(Element.prototype, 'scrollIntoView')
          .mockImplementation(() => {});

        // Pre-select an option outside initially rendered range
        component.value.set('Option 10');
        fixture.detectChanges();

        const user = userEvent.setup();
        const select = screen.getByTestId('virtual-select');

        // Open dropdown - should call custom scroll, not default scrollIntoView
        await user.click(select);

        await waitFor(() => {
          expect(component.open).toBeTruthy();
          expect(component.scrollToOptionCalled).toBeTruthy();
        });

        // Default scrollIntoView should not be called when custom function is provided
        expect(scrollIntoViewSpy).not.toHaveBeenCalled();

        scrollIntoViewSpy.mockRestore();
      });

      it('should not jump back to the first option when rendered rows change after pointerleave', async () => {
        const { fixture } = await render(VirtualScrollingTestComponent);
        const component = fixture.componentInstance;

        const user = userEvent.setup();
        const select = screen.getByTestId('virtual-select');
        await user.click(select);

        await waitFor(() => {
          expect(component.open).toBeTruthy();
        });

        // Simulate scrolling to the middle of the virtual list
        component.startIndex = 8;
        component.endIndex = 13;
        fixture.detectChanges();

        const option10 = screen.getByTestId('virtual-option-10');
        fireEvent.pointerEnter(option10);
        await waitFor(() => {
          expect(option10).toHaveAttribute('data-active');
        });

        // Pointer leaves the option (clears active descendant to -1)
        fireEvent.pointerLeave(option10);
        await waitFor(() => {
          expect(option10).not.toHaveAttribute('data-active');
        });

        // Reset scroll spy and simulate further scrolling that updates rendered rows
        component.scrollToOptionCalled = false;
        component.lastScrollIndex = -1;
        component.startIndex = 10;
        component.endIndex = 15;
        fixture.detectChanges();
        await fixture.whenStable();

        // Must stay cleared and must not scroll back to index 0
        expect(component.scrollToOptionCalled).toBe(false);
        expect(component.lastScrollIndex).toBe(-1);
        expect(select).not.toHaveAttribute('aria-activedescendant');
      });

      it('should handle Home and End keys with virtual scrolling', async () => {
        const { fixture } = await render(VirtualScrollingTestComponent);
        const component = fixture.componentInstance;

        const select = screen.getByTestId('virtual-select');
        select.focus();

        // Open dropdown
        fireEvent.keyDown(select, { key: 'ArrowDown' });

        await waitFor(() => {
          expect(component.open).toBeTruthy();
        });

        // Navigate to middle
        fireEvent.keyDown(select, { key: 'ArrowDown' });
        fireEvent.keyDown(select, { key: 'ArrowDown' });

        // Press Home key - should navigate to first option
        fireEvent.keyDown(select, { key: 'Home' });

        await waitFor(() => {
          // Check the aria-activedescendant points to first option
          const firstOption = screen.getByTestId('virtual-option-0');
          expect(firstOption).toHaveAttribute('data-active');
        });

        // Press End key - should navigate to last option (keyboard navigation works with allOptions)
        fireEvent.keyDown(select, { key: 'End' });

        // The End key navigates to index 19 (last of allOptions), but it may not be rendered
        // That's OK - keyboard navigation still works with virtual scrolling
        await waitFor(() => {
          expect(select).toHaveAttribute('aria-expanded', 'true');
        });
      });
    });

    describe('Edge Cases and Error Handling', () => {
      it('should handle empty allOptions gracefully', async () => {
        @Component({
          template: `
            <div [ngpSelectOptions]="[]" ngpSelect data-testid="empty-virtual-select">
              <span>No options</span>
              <div *ngpSelectPortal ngpSelectDropdown>
                <div data-testid="no-options">No options available</div>
              </div>
            </div>
          `,
          imports: [NgpSelect, NgpSelectDropdown, NgpSelectOption, NgpSelectPortal],
        })
        class EmptyVirtualComponent {}

        const user = userEvent.setup();
        await render(EmptyVirtualComponent);

        const select = screen.getByTestId('empty-virtual-select');
        await user.click(select);

        // Should handle empty options without errors
        await waitFor(() => {
          expect(screen.getByTestId('no-options')).toBeInTheDocument();
        });
      });

      it('should fall back to DOM options when allOptions is not provided', async () => {
        @Component({
          template: `
            <div [(ngpSelectValue)]="value" ngpSelect data-testid="fallback-select">
              <span>{{ value() || 'Select an option' }}</span>
              <div *ngpSelectPortal ngpSelectDropdown>
                <div
                  ngpSelectOptionValue="Option 1"
                  ngpSelectOption
                  data-testid="fallback-option-1"
                >
                  Option 1
                </div>
                <div
                  ngpSelectOptionValue="Option 2"
                  ngpSelectOption
                  data-testid="fallback-option-2"
                >
                  Option 2
                </div>
              </div>
            </div>
          `,
          imports: [NgpSelect, NgpSelectDropdown, NgpSelectOption, NgpSelectPortal],
        })
        class FallbackComponent {
          value = signal<string | undefined>(undefined);
        }

        const { fixture } = await render(FallbackComponent);

        const user = userEvent.setup();
        const select = screen.getByTestId('fallback-select');
        await user.click(select);

        // Should work with DOM options when allOptions is not provided
        const option = screen.getByTestId('fallback-option-1');
        await user.click(option);

        // Should select successfully
        await waitFor(() => {
          expect(fixture.componentInstance.value()).toBe('Option 1');
        });
      });

      it('should handle mismatched allOptions and rendered options', async () => {
        @Component({
          template: `
            <div
              [(ngpSelectValue)]="value"
              [ngpSelectOptions]="allOptions"
              (ngpSelectValueChange)="onValueChange($event)"
              ngpSelect
              data-testid="mismatch-select"
            >
              <span>{{ value() || 'Select an option' }}</span>
              <div *ngpSelectPortal ngpSelectDropdown>
                <!-- Only render first 2 options, but allOptions has 5 -->
                @for (option of allOptions.slice(0, 2); track option; let i = $index) {
                  <div
                    [ngpSelectOptionValue]="option"
                    [ngpSelectOptionIndex]="i"
                    [attr.data-testid]="'mismatch-option-' + i"
                    ngpSelectOption
                  >
                    {{ option }}
                  </div>
                }
              </div>
            </div>
          `,
          imports: [NgpSelect, NgpSelectDropdown, NgpSelectOption, NgpSelectPortal],
        })
        class MismatchComponent {
          value = signal<string | undefined>('Option 3'); // Not in rendered options
          allOptions = ['Option 0', 'Option 1', 'Option 2', 'Option 3', 'Option 4'];

          onValueChange(value: string) {
            this.value.set(value);
          }
        }

        const { fixture } = await render(MismatchComponent);
        const component = fixture.componentInstance;

        const user = userEvent.setup();
        const select = screen.getByTestId('mismatch-select');
        await user.click(select);

        // Should handle the case where selected option is not in rendered options
        // but is in allOptions
        expect(component.value()).toBe('Option 3');

        // Should still be able to select rendered options
        await user.click(screen.getByTestId('mismatch-option-1'));

        await waitFor(() => {
          expect(component.value()).toBe('Option 1');
        });
      });

      it('should handle selection state correctly with virtual options', async () => {
        @Component({
          template: `
            <div
              [(ngpSelectValue)]="value"
              [ngpSelectOptions]="allOptions"
              (ngpSelectValueChange)="onValueChange($event)"
              ngpSelect
              data-testid="selection-state-select"
            >
              <span>{{ value() || 'Select an option' }}</span>
              <div *ngpSelectPortal ngpSelectDropdown>
                @for (option of allOptions; track option; let i = $index) {
                  <div
                    [ngpSelectOptionValue]="option"
                    [ngpSelectOptionIndex]="i"
                    [attr.data-testid]="'selection-option-' + i"
                    ngpSelectOption
                  >
                    {{ option }}
                  </div>
                }
              </div>
            </div>
          `,
          imports: [NgpSelect, NgpSelectDropdown, NgpSelectOption, NgpSelectPortal],
        })
        class SelectionStateComponent {
          value = signal<string | undefined>(undefined);
          allOptions = ['State Option A', 'State Option B', 'State Option C'];

          onValueChange(value: string) {
            this.value.set(value);
          }
        }

        const { fixture } = await render(SelectionStateComponent);
        const component = fixture.componentInstance;

        const user = userEvent.setup();
        const select = screen.getByTestId('selection-state-select');
        await user.click(select);

        // Select an option
        await user.click(screen.getByTestId('selection-option-1'));

        await waitFor(() => {
          expect(component.value()).toBe('State Option B');
        });

        // Re-open dropdown
        await user.click(select);

        // The selected option should be marked as selected
        const selectedOption = screen.getByTestId('selection-option-1');
        await waitFor(() => {
          expect(selectedOption).toHaveAttribute('data-selected');
          // Should also be active when opening
          expect(selectedOption).toHaveAttribute('data-active');
        });

        // Other options should not be selected
        expect(screen.getByTestId('selection-option-0')).not.toHaveAttribute('data-selected');
        expect(screen.getByTestId('selection-option-2')).not.toHaveAttribute('data-selected');
      });

      it('should handle rapid keyboard navigation without errors', async () => {
        const { fixture } = await render(VirtualScrollingTestComponent);
        const component = fixture.componentInstance;

        const select = screen.getByTestId('virtual-select');
        select.focus();

        // Open dropdown
        fireEvent.keyDown(select, { key: 'ArrowDown' });

        await waitFor(() => {
          expect(component.open).toBeTruthy();
        });

        // Rapidly navigate through options (will wrap with 20 options)
        for (let i = 0; i < 25; i++) {
          fireEvent.keyDown(select, { key: 'ArrowDown' });
        }

        // Should not throw errors and dropdown should still be open
        await waitFor(() => {
          expect(select).toHaveAttribute('aria-expanded', 'true');
          // After 25 downs from starting position 0, with 20 options, we wrap: 25 % 20 = 5 downs from 0 = index 5
          // But since first ArrowDown opens and moves to 0, we end up back at 0 after wrapping
          // The active element should exist and have data-active
          expect(screen.getByTestId('virtual-option-0')).toHaveAttribute('data-active');
        });
      });

      it('should preserve scroll position when dropdown reopens', async () => {
        const { fixture } = await render(VirtualScrollingTestComponent);
        const component = fixture.componentInstance;

        const user = userEvent.setup();
        const select = screen.getByTestId('virtual-select');

        // Select an option deep in the list
        component.value.set('Option 15');
        fixture.detectChanges();

        // Open dropdown - should scroll to selected option
        await user.click(select);

        await waitFor(() => {
          expect(component.scrollToOptionCalled).toBeTruthy();
          expect(component.lastScrollIndex).toBe(15);
        });

        // Close dropdown
        await user.click(select);

        await waitFor(() => {
          expect(component.open).toBeFalsy();
        });

        component.scrollToOptionCalled = false;
        await user.click(select);

        // Should scroll to the selected option again
        await waitFor(() => {
          expect(component.scrollToOptionCalled).toBeTruthy();
          expect(component.lastScrollIndex).toBe(15);
        });
      });

      it('should handle single item in allOptions', async () => {
        @Component({
          template: `
            <div
              [(ngpSelectValue)]="value"
              [ngpSelectOptions]="allOptions"
              ngpSelect
              data-testid="single-option-select"
            >
              <span>{{ value() || 'Select an option' }}</span>
              <div *ngpSelectPortal ngpSelectDropdown>
                @for (option of allOptions; track option; let i = $index) {
                  <div
                    [ngpSelectOptionValue]="option"
                    [ngpSelectOptionIndex]="i"
                    [attr.data-testid]="'single-option-' + i"
                    ngpSelectOption
                  >
                    {{ option }}
                  </div>
                }
              </div>
            </div>
          `,
          imports: [NgpSelect, NgpSelectDropdown, NgpSelectOption, NgpSelectPortal],
        })
        class SingleOptionComponent {
          value = signal<string | undefined>(undefined);
          allOptions = ['Only Option'];
        }

        const { fixture } = await render(SingleOptionComponent);

        const user = userEvent.setup();
        const select = screen.getByTestId('single-option-select');
        await user.click(select);

        const option = screen.getByTestId('single-option-0');
        await user.click(option);

        await waitFor(() => {
          expect(fixture.componentInstance.value()).toBe('Only Option');
        });
      });
    });
  });

  describe('openChange events', () => {
    it('should emit when clicking outside', async () => {
      const user = userEvent.setup();
      const { fixture } = await render(TestSelectComponent);
      const spy = vi.spyOn(fixture.componentInstance, 'onOpenChange');

      const select = screen.getByTestId('select');
      await user.click(select);
      expect(spy).toHaveBeenCalledWith(true);

      // Click outside to close
      await user.click(document.body);
      expect(spy).toHaveBeenCalledWith(false);
    });

    it('should emit when pressing Escape key', async () => {
      const user = userEvent.setup();
      const { fixture } = await render(TestSelectComponent);
      const spy = vi.spyOn(fixture.componentInstance, 'onOpenChange');

      const select = screen.getByTestId('select');
      await user.click(select);
      expect(spy).toHaveBeenCalledWith(true);

      // Press Escape to close
      await user.keyboard('{Escape}');
      expect(spy).toHaveBeenCalledWith(false);
    });

    it('should emit on outside click after selecting an option in multi-select', async () => {
      const user = userEvent.setup();
      const { fixture } = await render(TestMultiSelectComponent);
      const component = fixture.componentInstance;
      const spy = vi.spyOn(component, 'onOpenChange');

      const select = screen.getByTestId('multi-select');
      await user.click(select);
      expect(spy).toHaveBeenCalledWith(true);

      // Select an option (multi-select stays open)
      await user.click(screen.getByRole('option', { name: /apple/i }));
      expect(component.value()).toContain('Apple');

      // Click outside to close
      await user.click(document.body);
      expect(spy).toHaveBeenCalledWith(false);
    });

    it('should emit on Escape key after selecting an option in multi-select', async () => {
      const user = userEvent.setup();
      const { fixture } = await render(TestMultiSelectComponent);
      const component = fixture.componentInstance;
      const spy = vi.spyOn(component, 'onOpenChange');

      const select = screen.getByTestId('multi-select');
      await user.click(select);
      expect(spy).toHaveBeenCalledWith(true);

      // Select an option (multi-select stays open)
      await user.click(screen.getByRole('option', { name: /apple/i }));
      expect(component.value()).toContain('Apple');

      // Press Escape to close
      await user.keyboard('{Escape}');
      expect(spy).toHaveBeenCalledWith(false);
    });

    it('should emit openChange false when destroyed while open', async () => {
      const user = userEvent.setup();
      const { fixture } = await render(TestSelectComponent);
      const spy = vi.spyOn(fixture.componentInstance, 'onOpenChange');

      const select = screen.getByTestId('select');
      await user.click(select);
      expect(spy).toHaveBeenCalledWith(true);
      spy.mockClear();

      // Destroy while open — should emit false
      fixture.destroy();
      expect(spy).toHaveBeenCalledWith(false);
      expect(spy).toHaveBeenCalledTimes(1);
    });

    it('should not emit openChange on destroy when already closed', async () => {
      const user = userEvent.setup();
      const { fixture } = await render(TestSelectComponent);
      const spy = vi.spyOn(fixture.componentInstance, 'onOpenChange');

      const select = screen.getByTestId('select');
      await user.click(select);
      expect(spy).toHaveBeenCalledWith(true);

      // Close the select
      await user.click(document.body);
      expect(spy).toHaveBeenCalledWith(false);

      expect(spy).toHaveBeenCalledTimes(2);
      spy.mockClear();

      // Destroy the component — should NOT emit openChange
      fixture.destroy();
      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('NgpSelectInput', () => {
    @Component({
      template: `
        <div
          [(ngpSelectValue)]="value"
          (ngpSelectOpenChange)="onOpenChange($event)"
          ngpSelect
          aria-haspopup="dialog"
          data-testid="select-with-input"
        >
          @if (value(); as val) {
            <span data-testid="selected-value">{{ val }}</span>
          } @else {
            <span data-testid="placeholder">Select an option</span>
          }

          <div *ngpSelectPortal ngpSelectDropdown data-testid="dropdown">
            <input
              [value]="search()"
              (input)="onSearch($event)"
              ngpSelectInput
              placeholder="Search..."
              data-testid="select-input"
            />
            <div class="options-container" ngpSelectList data-testid="options-list">
              @for (option of filteredOptions(); track option) {
                <div
                  [ngpSelectOptionValue]="option"
                  [attr.data-testid]="'option-' + option"
                  ngpSelectOption
                >
                  {{ option }}
                </div>
              } @empty {
                <div data-testid="empty">No options found</div>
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
      styles: `
        .options-container {
          max-height: 200px;
          overflow-y: auto;
        }
      `,
    })
    class TestSelectInputComponent {
      readonly options = ['Apple', 'Banana', 'Cherry', 'Dragon Fruit'];
      readonly value = signal<string | undefined>(undefined);
      readonly search = signal<string>('');

      protected readonly filteredOptions = computed(() =>
        this.options.filter(option => option.toLowerCase().includes(this.search().toLowerCase())),
      );

      protected onSearch(event: Event): void {
        this.search.set((event.target as HTMLInputElement).value);
      }

      protected onOpenChange(open: boolean): void {
        if (!open) {
          this.search.set('');
        }
      }
    }

    @Component({
      template: `
        <button data-testid="before">Before</button>
        <div ngpSelect aria-haspopup="dialog" data-testid="select-with-input">
          <span>Select an option</span>

          <div *ngpSelectPortal ngpSelectDropdown data-testid="dropdown">
            <input ngpSelectInput data-testid="select-input" />
            <div ngpSelectList>
              <div (ngpSelectOptionActivated)="created = true" ngpSelectOption data-testid="create">
                Create
              </div>
              <div ngpSelectOptionValue="Apple" ngpSelectOption>Apple</div>
            </div>
          </div>
        </div>
        <button data-testid="after">After</button>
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
    class TestSelectInputSurroundedComponent {
      created = false;
    }

    it('should render input inside dropdown', async () => {
      await render(TestSelectInputComponent);
      const select = screen.getByTestId('select-with-input');

      fireEvent.click(select);

      await waitFor(() => {
        expect(screen.getByTestId('select-input')).toBeInTheDocument();
      });
    });

    it('should focus input on dropdown open', async () => {
      await render(TestSelectInputComponent);
      const select = screen.getByTestId('select-with-input');

      fireEvent.click(select);

      await waitFor(() => {
        expect(screen.getByTestId('select-input')).toHaveFocus();
      });
    });

    it('should click option to select', async () => {
      const { fixture } = await render(TestSelectInputComponent);
      const component = fixture.componentInstance;
      const select = screen.getByTestId('select-with-input');
      const user = userEvent.setup();

      fireEvent.click(select);

      const option = await screen.findByTestId('option-Banana');
      await user.click(option);

      await waitFor(() => {
        expect(component.value()).toBe('Banana');
      });
    });

    it('should return focus to the trigger when clicking an option in a single select', async () => {
      await render(TestSelectInputComponent);
      const select = screen.getByTestId('select-with-input');
      const user = userEvent.setup();

      fireEvent.click(select);

      const input = await screen.findByTestId('select-input');
      await waitFor(() => expect(input).toHaveFocus());

      await user.click(screen.getByTestId('option-Banana'));

      await waitFor(() => {
        expect(screen.queryByTestId('select-input')).not.toBeInTheDocument();
        expect(select).toHaveFocus();
      });
    });

    it('should keep focus in the input when clicking an option in a multiple select', async () => {
      @Component({
        template: `
          <div
            [(ngpSelectValue)]="value"
            ngpSelect
            ngpSelectMultiple
            aria-haspopup="dialog"
            data-testid="select"
          >
            <div *ngpSelectPortal ngpSelectDropdown>
              <input ngpSelectInput data-testid="select-input" />
              <div ngpSelectList>
                <div ngpSelectOption ngpSelectOptionValue="Apple" data-testid="option-Apple">
                  Apple
                </div>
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
      class TestMultipleSelectInputComponent {
        readonly value = signal<string[]>([]);
      }

      const { fixture } = await render(TestMultipleSelectInputComponent);
      const user = userEvent.setup();

      fireEvent.click(screen.getByTestId('select'));

      const input = await screen.findByTestId('select-input');
      await waitFor(() => expect(input).toHaveFocus());

      await user.click(screen.getByTestId('option-Apple'));

      await waitFor(() => {
        expect(fixture.componentInstance.value()).toEqual(['Apple']);
        expect(input).toHaveFocus();
      });
    });

    it('should reset search when dropdown closes', async () => {
      const { fixture } = await render(TestSelectInputComponent);
      const component = fixture.componentInstance;
      const select = screen.getByTestId('select-with-input');
      const user = userEvent.setup();

      fireEvent.click(select);

      const input = await screen.findByTestId('select-input');
      fireEvent.input(input, { target: { value: 'test' } });

      expect(component.search()).toBe('test');

      // Click outside to close
      await user.click(document.body);

      await waitFor(() => {
        expect(component.search()).toBe('');
      });
    });

    it('should have combobox role on select trigger when closed', async () => {
      await render(TestSelectInputComponent);
      const select = screen.getByTestId('select-with-input');

      expect(select).toHaveAttribute('role', 'combobox');
      expect(select).toHaveAttribute('aria-expanded', 'false');
    });

    it('should transfer combobox role to input when opened', async () => {
      await render(TestSelectInputComponent);
      const select = screen.getByTestId('select-with-input');

      fireEvent.click(select);

      const input = await screen.findByTestId('select-input');

      await waitFor(() => {
        expect(input).toHaveAttribute('role', 'combobox');
        expect(input).toHaveAttribute('aria-expanded', 'true');
        expect(input).toHaveAttribute('aria-autocomplete', 'list');
        expect(input).toHaveAttribute('aria-controls');
      });
    });

    it('should restore combobox role to select when input closes', async () => {
      await render(TestSelectInputComponent);
      const select = screen.getByTestId('select-with-input');
      const user = userEvent.setup();

      fireEvent.click(select);

      const input = await screen.findByTestId('select-input');

      await waitFor(() => {
        expect(input).toHaveAttribute('role', 'combobox');
      });

      await user.click(document.body);

      await waitFor(() => {
        expect(select).toHaveAttribute('role', 'combobox');
      });
    });

    describe('ARIA roles with ngpSelectList', () => {
      it('should give dropdown role=dialog when ngpSelectList is present', async () => {
        await render(TestSelectInputComponent);
        const select = screen.getByTestId('select-with-input');

        fireEvent.click(select);

        await waitFor(() => {
          expect(screen.getByTestId('dropdown')).toHaveAttribute('role', 'dialog');
        });
      });

      it('should give ngpSelectList element role=listbox', async () => {
        await render(TestSelectInputComponent);
        const select = screen.getByTestId('select-with-input');

        fireEvent.click(select);

        await waitFor(() => {
          expect(screen.getByTestId('options-list')).toHaveAttribute('role', 'listbox');
        });
      });

      it('should point aria-controls at the list rather than the dropdown', async () => {
        await render(TestSelectInputComponent);
        const select = screen.getByTestId('select-with-input');

        fireEvent.click(select);

        const input = await screen.findByTestId('select-input');
        const list = screen.getByTestId('options-list');

        await waitFor(() => {
          expect(input).toHaveAttribute('aria-controls', list.getAttribute('id')!);
        });
      });

      it('should put aria-multiselectable on the list rather than the dialog', async () => {
        @Component({
          template: `
            <div [(ngpSelectValue)]="value" ngpSelect ngpSelectMultiple data-testid="select">
              <div *ngpSelectPortal ngpSelectDropdown data-testid="dropdown">
                <div ngpSelectList data-testid="options-list">
                  @for (option of options; track option) {
                    <div [ngpSelectOptionValue]="option" ngpSelectOption>{{ option }}</div>
                  }
                </div>
              </div>
            </div>
          `,
          imports: [NgpSelect, NgpSelectDropdown, NgpSelectList, NgpSelectOption, NgpSelectPortal],
        })
        class TestMultipleSelectListComponent {
          readonly options = ['Apple', 'Banana'];
          readonly value = signal<string[]>([]);
        }

        await render(TestMultipleSelectListComponent);

        fireEvent.click(screen.getByTestId('select'));

        const list = await screen.findByTestId('options-list');

        await waitFor(() => {
          expect(list).toHaveAttribute('aria-multiselectable', 'true');
          expect(screen.getByTestId('dropdown')).not.toHaveAttribute('aria-multiselectable');
        });
      });

      it('should point the trigger aria-controls at the list when there is no input', async () => {
        @Component({
          template: `
            <div [(ngpSelectValue)]="value" ngpSelect data-testid="select-with-list">
              <span data-testid="placeholder">Select an option</span>

              <div *ngpSelectPortal ngpSelectDropdown data-testid="dropdown">
                <div ngpSelectList data-testid="options-list">
                  @for (option of options; track option) {
                    <div [ngpSelectOptionValue]="option" ngpSelectOption>{{ option }}</div>
                  }
                </div>
              </div>
            </div>
          `,
          imports: [NgpSelect, NgpSelectDropdown, NgpSelectList, NgpSelectOption, NgpSelectPortal],
        })
        class TestSelectListOnlyComponent {
          readonly options = ['Apple', 'Banana'];
          readonly value = signal<string | undefined>(undefined);
        }

        await render(TestSelectListOnlyComponent);
        const select = screen.getByTestId('select-with-list');

        fireEvent.click(select);

        const list = await screen.findByTestId('options-list');

        await waitFor(() => {
          expect(select).toHaveAttribute('aria-controls', list.getAttribute('id')!);
        });
      });
    });

    describe('Keyboard navigation from the input', () => {
      it('should navigate through options with arrow keys', async () => {
        await render(TestSelectInputComponent);
        const select = screen.getByTestId('select-with-input');

        fireEvent.click(select);

        const input = await screen.findByTestId('select-input');

        await waitFor(() => {
          expect(screen.getByTestId('option-Apple')).toHaveAttribute('data-active', '');
        });

        fireEvent.keyDown(input, { key: 'ArrowDown' });
        await waitFor(() => {
          expect(screen.getByTestId('option-Banana')).toHaveAttribute('data-active', '');
        });

        fireEvent.keyDown(input, { key: 'ArrowUp' });
        await waitFor(() => {
          expect(screen.getByTestId('option-Apple')).toHaveAttribute('data-active', '');
        });
      });

      it('should keep aria-activedescendant in sync with the active option', async () => {
        await render(TestSelectInputComponent);
        const select = screen.getByTestId('select-with-input');

        fireEvent.click(select);

        const input = await screen.findByTestId('select-input');

        fireEvent.keyDown(input, { key: 'ArrowDown' });

        await waitFor(() => {
          const banana = screen.getByTestId('option-Banana');
          expect(banana).toHaveAttribute('data-active', '');
          expect(input).toHaveAttribute('aria-activedescendant', banana.getAttribute('id')!);
        });
      });

      it('should select the active option when Enter is pressed', async () => {
        const { fixture } = await render(TestSelectInputComponent);
        const component = fixture.componentInstance;
        const select = screen.getByTestId('select-with-input');

        fireEvent.click(select);

        const input = await screen.findByTestId('select-input');

        await waitFor(() => {
          expect(screen.getByTestId('option-Apple')).toHaveAttribute('data-active', '');
        });

        fireEvent.keyDown(input, { key: 'ArrowDown' });
        await waitFor(() => {
          expect(screen.getByTestId('option-Banana')).toHaveAttribute('data-active', '');
        });

        fireEvent.keyDown(input, { key: 'Enter' });

        await waitFor(() => {
          expect(component.value()).toBe('Banana');
        });
      });

      it('should keep focus in the input when Enter is pressed with no option to select', async () => {
        await render(TestSelectInputComponent);
        const select = screen.getByTestId('select-with-input');

        fireEvent.click(select);

        const input = await screen.findByTestId('select-input');
        await waitFor(() => expect(input).toHaveFocus());

        fireEvent.input(input, { target: { value: 'zzz' } });
        await screen.findByTestId('empty');

        fireEvent.keyDown(input, { key: 'Enter' });

        expect(input).toHaveFocus();
        expect(screen.getByTestId('dropdown')).toBeInTheDocument();
        expect(input).toHaveAttribute('role', 'combobox');
        expect(input).toHaveAttribute('aria-expanded', 'true');
      });

      it('should keep focus in the input when Enter activates an option without a value', async () => {
        const { fixture } = await render(TestSelectInputSurroundedComponent);
        const select = screen.getByTestId('select-with-input');

        fireEvent.click(select);

        const input = await screen.findByTestId('select-input');
        await waitFor(() => {
          expect(input).toHaveFocus();
          expect(screen.getByTestId('create')).toHaveAttribute('data-active', '');
        });

        fireEvent.keyDown(input, { key: 'Enter' });

        expect(fixture.componentInstance.created).toBe(true);
        expect(input).toHaveFocus();
        expect(screen.getByTestId('dropdown')).toBeInTheDocument();
        expect(input).toHaveAttribute('aria-expanded', 'true');
      });

      it('should move focus to the element after the select when Tab is pressed', async () => {
        await render(TestSelectInputSurroundedComponent);

        fireEvent.click(screen.getByTestId('select-with-input'));

        const input = await screen.findByTestId('select-input');
        await waitFor(() => expect(input).toHaveFocus());

        await browserUserEvent.keyboard('{Tab}');

        await waitFor(() => {
          expect(screen.getByTestId('after')).toHaveFocus();
          expect(screen.queryByTestId('select-input')).not.toBeInTheDocument();
        });
      });

      it('should move focus to the element before the select when Shift+Tab is pressed', async () => {
        await render(TestSelectInputSurroundedComponent);

        fireEvent.click(screen.getByTestId('select-with-input'));

        const input = await screen.findByTestId('select-input');
        await waitFor(() => expect(input).toHaveFocus());

        await browserUserEvent.keyboard('{Shift>}{Tab}{/Shift}');

        await waitFor(() => {
          expect(screen.getByTestId('before')).toHaveFocus();
          expect(screen.queryByTestId('select-input')).not.toBeInTheDocument();
        });
      });

      it('should leave Home and End to the browser so the caret can move', async () => {
        await render(TestSelectInputComponent);
        const select = screen.getByTestId('select-with-input');

        fireEvent.click(select);

        const input = await screen.findByTestId('select-input');

        fireEvent.keyDown(input, { key: 'ArrowDown' });
        await waitFor(() => {
          expect(screen.getByTestId('option-Banana')).toHaveAttribute('data-active', '');
        });

        // the input is an editable combobox, so Home and End are text editing keys and
        // must not be consumed for option navigation
        expect(fireEvent.keyDown(input, { key: 'Home' })).toBe(true);
        expect(fireEvent.keyDown(input, { key: 'End' })).toBe(true);

        expect(screen.getByTestId('option-Banana')).toHaveAttribute('data-active', '');
      });

      it('should close the dropdown and return focus to the trigger when Escape is pressed', async () => {
        await render(TestSelectInputComponent);
        const select = screen.getByTestId('select-with-input');

        fireEvent.click(select);

        const input = await screen.findByTestId('select-input');
        fireEvent.keyDown(input, { key: 'Escape' });

        await waitFor(() => {
          expect(screen.queryByTestId('select-input')).not.toBeInTheDocument();
          expect(select).toHaveFocus();
        });
      });

      it('should move the active option onto a rendered option when filtering removes the active one', async () => {
        await render(TestSelectInputComponent);
        const select = screen.getByTestId('select-with-input');

        fireEvent.click(select);

        const input = await screen.findByTestId('select-input');

        await waitFor(() => {
          expect(screen.getByTestId('option-Apple')).toHaveAttribute('data-active', '');
        });

        // filter Apple out, the active descendant must not point at a removed option
        fireEvent.input(input, { target: { value: 'an' } });

        await waitFor(() => {
          expect(screen.queryByTestId('option-Apple')).not.toBeInTheDocument();

          const activeId = input.getAttribute('aria-activedescendant');
          expect(activeId).toBeTruthy();
          expect(document.getElementById(activeId!)).toBeInTheDocument();
        });
      });
    });
  });
});

@Directive({
  selector: '[setSelectContainer]',
})
class SetSelectContainerDirective implements OnInit {
  private readonly select = injectSelectState();

  ngOnInit(): void {
    const host = document.querySelector('#select-host') as HTMLElement;
    this.select().setContainer(host);
  }
}

@Component({
  template: `
    <div id="select-host"></div>

    <div [(ngpSelectValue)]="value" ngpSelect setSelectContainer data-testid="select">
      <span data-testid="placeholder">Select an option</span>

      <div *ngpSelectPortal ngpSelectDropdown data-testid="dropdown">
        @for (option of options; track option) {
          <div [ngpSelectOptionValue]="option" ngpSelectOption>{{ option }}</div>
        }
      </div>
    </div>
  `,
  imports: [
    NgpSelect,
    NgpSelectDropdown,
    NgpSelectOption,
    NgpSelectPortal,
    SetSelectContainerDirective,
  ],
})
class SelectContainerComponent {
  readonly options = ['Apple', 'Banana', 'Cherry'];
  readonly value = signal<string | undefined>(undefined);
}

@Component({
  template: `
    <div id="select-dynamic-a"></div>
    <div id="select-dynamic-b"></div>

    <div
      [(ngpSelectValue)]="value"
      [ngpSelectDropdownContainer]="container()"
      ngpSelect
      data-testid="select"
    >
      <span data-testid="placeholder">Select an option</span>

      <div *ngpSelectPortal ngpSelectDropdown data-testid="dropdown">
        @for (option of options; track option) {
          <div [ngpSelectOptionValue]="option" ngpSelectOption>{{ option }}</div>
        }
      </div>
    </div>
  `,
  imports: [NgpSelect, NgpSelectDropdown, NgpSelectOption, NgpSelectPortal],
})
class SelectDynamicContainerComponent {
  readonly options = ['Apple', 'Banana', 'Cherry'];
  readonly value = signal<string | undefined>(undefined);
  readonly container = signal<string>('#select-dynamic-a');
}

describe('NgpSelect container', () => {
  it('should expose container on the injected state so it can be set programmatically', async () => {
    const user = userEvent.setup();
    await render(SelectContainerComponent);

    await user.click(screen.getByTestId('select'));

    await waitFor(() => {
      const container = document.querySelector('#select-host');
      expect(container?.querySelector('[ngpSelectDropdown]')).toBeInTheDocument();
    });
  });

  it('should render dropdown into updated container when [ngpSelectDropdownContainer] changes between opens', async () => {
    const user = userEvent.setup();
    const { fixture } = await render(SelectDynamicContainerComponent);

    await user.click(screen.getByTestId('select'));

    await waitFor(() => {
      const containerA = document.querySelector('#select-dynamic-a');
      expect(containerA?.querySelector('[ngpSelectDropdown]')).toBeInTheDocument();
    });

    await user.click(screen.getByTestId('select'));

    await waitFor(() => {
      expect(screen.queryByTestId('dropdown')).not.toBeInTheDocument();
    });

    fixture.componentInstance.container.set('#select-dynamic-b');
    fixture.detectChanges();

    await user.click(screen.getByTestId('select'));

    await waitFor(() => {
      const containerB = document.querySelector('#select-dynamic-b');
      expect(containerB?.querySelector('[ngpSelectDropdown]')).toBeInTheDocument();
    });
  });
});

describe('NgpSelect active option when options change', () => {
  // each call creates new objects, so only a compareWith on id matches them
  const fruits = (ids: string[]) => ids.map(id => ({ id }));

  @Component({
    template: `
      <div
        [ngpSelectDisabled]="disabled()"
        (ngpSelectValueChange)="selected = $event"
        ngpSelect
        data-testid="select"
      >
        <div *ngpSelectPortal ngpSelectDropdown>
          @for (option of options(); track option) {
            <div [ngpSelectOptionValue]="option" ngpSelectOption>{{ option }}</div>
          }
        </div>
      </div>
    `,
    imports: [NgpSelect, NgpSelectDropdown, NgpSelectOption, NgpSelectPortal],
  })
  class RenderedOptionsComponent {
    readonly options = signal(['Apple', 'Banana', 'Cherry', 'Date']);
    readonly disabled = signal(false);
    selected?: string;
  }

  @Component({
    template: `
      <div
        [ngpSelectOptions]="options()"
        [ngpSelectCompareWith]="compareWith"
        ngpSelect
        data-testid="select"
      >
        <div *ngpSelectPortal ngpSelectDropdown>
          @for (option of options(); track option.id; let i = $index) {
            <div [ngpSelectOptionValue]="option" [ngpSelectOptionIndex]="i" ngpSelectOption>
              {{ option.id }}
            </div>
          }
        </div>
      </div>
    `,
    imports: [NgpSelect, NgpSelectDropdown, NgpSelectOption, NgpSelectPortal],
  })
  class VirtualOptionsComponent {
    readonly options = signal(fruits(['Apple', 'Banana', 'Cherry', 'Date']));
    readonly compareWith = (a?: { id: string }, b?: { id: string }) => a?.id === b?.id;
  }

  @Component({
    template: `
      <div
        [ngpSelectOptions]="options()"
        [ngpSelectCompareWith]="compareWith"
        [ngpSelectScrollToOption]="scrollToOption"
        (ngpSelectValueChange)="selected = $event"
        ngpSelect
        data-testid="select"
      >
        <div *ngpSelectPortal ngpSelectDropdown>
          @for (option of rendered(); track option.id; let i = $index) {
            <div
              [ngpSelectOptionValue]="option"
              [ngpSelectOptionIndex]="start() + i"
              ngpSelectOption
            >
              {{ option.id }}
            </div>
          }
        </div>
      </div>
    `,
    imports: [NgpSelect, NgpSelectDropdown, NgpSelectOption, NgpSelectPortal],
  })
  class WindowedOptionsComponent {
    readonly options = signal(fruits(['Apple', 'Banana', 'Cherry', 'Date']));
    // renders two options at a time, as a virtual list renders only its viewport
    readonly start = signal(0);
    readonly rendered = computed(() => this.options().slice(this.start(), this.start() + 2));
    readonly compareWith = (a?: { id: string }, b?: { id: string }) => a?.id === b?.id;
    readonly scrollToOption = (index: number) => {
      if (index < this.start() || index >= this.start() + 2) {
        this.start.set(Math.max(0, index - 1));
      }
    };
    selected?: { id: string };
  }

  const activeOption = () =>
    document.querySelector('[ngpSelectOption][data-active]')?.textContent?.trim();

  async function openOnCherry(): Promise<HTMLElement> {
    const select = screen.getByTestId('select');
    select.focus();
    fireEvent.keyDown(select, { key: 'ArrowUp' });
    await waitFor(() => expect(activeOption()).toBe('Date'));
    fireEvent.keyDown(select, { key: 'ArrowUp' });
    await waitFor(() => expect(activeOption()).toBe('Cherry'));
    return select;
  }

  it('should keep the active option when an option before it is removed', async () => {
    const { fixture } = await render(RenderedOptionsComponent);
    const select = await openOnCherry();

    fixture.componentInstance.options.set(['Banana', 'Cherry', 'Date']);
    fixture.detectChanges();

    await waitFor(() => expect(screen.queryByText('Apple')).toBeNull());
    await waitFor(() => expect(activeOption()).toBe('Cherry'));
    expect(select.getAttribute('aria-activedescendant')).toBe(screen.getByText('Cherry').id);
  });

  it('should not keep a keyboard focus ring on the option that replaces a followed option', async () => {
    const { fixture } = await render(RenderedOptionsComponent);
    await openOnCherry();

    fixture.componentInstance.options.set(['Banana', 'Cherry', 'Date']);
    fixture.detectChanges();
    await waitFor(() => expect(screen.queryByText('Apple')).toBeNull());
    expect(document.querySelector('[ngpSelectOption][data-active]')).toHaveAttribute(
      'data-focus-visible',
    );

    fixture.componentInstance.options.set(['Banana', 'Date']);
    fixture.detectChanges();

    await waitFor(() => expect(activeOption()).toBe('Date'));
    expect(document.querySelector('[ngpSelectOption][data-active]')).not.toHaveAttribute(
      'data-focus-visible',
    );
  });

  it('should not move the keyboard focus ring of a removed option to the option followed after it', async () => {
    const { fixture } = await render(RenderedOptionsComponent);
    await openOnCherry();

    fixture.componentInstance.options.set(['Apple', 'Banana', 'Date']);
    fixture.detectChanges();
    await waitFor(() => expect(activeOption()).toBe('Date'));
    expect(document.querySelector('[ngpSelectOption][data-active]')).not.toHaveAttribute(
      'data-focus-visible',
    );

    fixture.componentInstance.options.set(['Avocado', 'Apple', 'Banana', 'Date']);
    fixture.detectChanges();

    await waitFor(() => expect(screen.queryByText('Avocado')).not.toBeNull());
    await waitFor(() => expect(activeOption()).toBe('Date'));
    expect(document.querySelector('[ngpSelectOption][data-active]')).not.toHaveAttribute(
      'data-focus-visible',
    );

    fireEvent.keyDown(screen.getByTestId('select'), { key: 'Enter' });
    expect(fixture.componentInstance.selected).toBe('Date');
  });

  it('should keep the active option when an option is inserted before it', async () => {
    const { fixture } = await render(RenderedOptionsComponent);
    await openOnCherry();

    fixture.componentInstance.options.set(['Apricot', 'Apple', 'Banana', 'Cherry', 'Date']);
    fixture.detectChanges();

    await waitFor(() => expect(screen.getByText('Apricot')).toBeInTheDocument());
    await waitFor(() => expect(activeOption()).toBe('Cherry'));
  });

  it('should keep the active option when options change while the select is disabled', async () => {
    const { fixture } = await render(RenderedOptionsComponent);
    await openOnCherry();

    fixture.componentInstance.disabled.set(true);
    fixture.detectChanges();
    fixture.componentInstance.options.set(['Banana', 'Cherry', 'Date']);
    fixture.detectChanges();
    await waitFor(() => expect(screen.queryByText('Apple')).toBeNull());

    fixture.componentInstance.disabled.set(false);
    fixture.detectChanges();

    await waitFor(() => expect(activeOption()).toBe('Cherry'));
  });

  it('should activate the first option when options load after opening empty', async () => {
    const { fixture } = await render(RenderedOptionsComponent);
    fixture.componentInstance.options.set([]);
    fixture.detectChanges();

    const select = screen.getByTestId('select');
    select.focus();
    fireEvent.keyDown(select, { key: 'ArrowDown' });
    await waitFor(() => expect(select).toHaveAttribute('aria-expanded', 'true'));

    fixture.componentInstance.options.set(['Apple', 'Banana']);
    fixture.detectChanges();

    await waitFor(() => expect(activeOption()).toBe('Apple'));
  });

  it('should keep the active virtual option when an option before it is removed', async () => {
    const { fixture } = await render(VirtualOptionsComponent);
    await openOnCherry();

    // new objects, so the active option can only be found through compareWith
    fixture.componentInstance.options.set(fruits(['Banana', 'Cherry', 'Date']));
    fixture.detectChanges();

    await waitFor(() => expect(screen.queryByText('Apple')).toBeNull());
    await waitFor(() => expect(activeOption()).toBe('Cherry'));
  });

  it('should render the active virtual option when options inserted before it move it out of view', async () => {
    const { fixture } = await render(WindowedOptionsComponent);
    const select = screen.getByTestId('select');
    await userEvent.click(select);
    await waitFor(() => expect(activeOption()).toBe('Apple'));
    await userEvent.keyboard('{arrowdown}');
    await waitFor(() => expect(activeOption()).toBe('Banana'));
    expect(fixture.componentInstance.start()).toBe(0);

    fixture.componentInstance.options.set(
      fruits(['Apricot', 'Avocado', 'Acerola', 'Apple', 'Banana', 'Cherry', 'Date']),
    );
    fixture.detectChanges();

    await waitFor(() => expect(activeOption()).toBe('Banana'));
    expect(select.getAttribute('aria-activedescendant')).toBe(screen.getByText('Banana').id);

    fireEvent.keyDown(select, { key: 'Enter' });
    expect(fixture.componentInstance.selected).toEqual({ id: 'Banana' });
  });

  it('should render the active virtual option when its new index is outside a window that starts later', async () => {
    const { fixture } = await render(WindowedOptionsComponent);
    fixture.componentInstance.options.set(
      fruits(['Apple', 'Banana', 'Cherry', 'Date', 'Elder', 'Fig']),
    );
    fixture.detectChanges();
    const select = screen.getByTestId('select');
    await userEvent.click(select);
    await waitFor(() => expect(activeOption()).toBe('Apple'));
    await userEvent.keyboard('{arrowdown}{arrowdown}{arrowdown}');
    await waitFor(() => expect(activeOption()).toBe('Date'));
    expect(fixture.componentInstance.start()).toBe(2);

    // Date moves to index 1 while index 3 stays valid and the window still starts at index 2
    fixture.componentInstance.options.set(fruits(['Apple', 'Date', 'Elder', 'Fig']));
    fixture.detectChanges();

    await waitFor(() => expect(activeOption()).toBe('Date'));
  });

  it('should keep the restored option active when its scroll moves another option under a resting pointer', async () => {
    const { fixture } = await render(WindowedOptionsComponent);
    const select = screen.getByTestId('select');
    await userEvent.click(select);
    await waitFor(() => expect(activeOption()).toBe('Apple'));
    await browserUserEvent.hover(screen.getByText('Apple'));
    await userEvent.keyboard('{arrowdown}');
    await waitFor(() => expect(activeOption()).toBe('Banana'));
    // let the keyboard's pointer grace lapse, so only the restoration can renew it
    await new Promise(resolve => setTimeout(resolve, 250));

    fixture.componentInstance.options.set(
      fruits(['Apple', 'Apricot', 'Avocado', 'Acerola', 'Banana', 'Cherry', 'Date']),
    );
    fixture.detectChanges();

    await waitFor(() => expect(activeOption()).toBe('Banana'));
    await new Promise(resolve => setTimeout(resolve, 100));
    expect(activeOption()).toBe('Banana');

    fireEvent.keyDown(select, { key: 'Enter' });
    expect(fixture.componentInstance.selected).toEqual({ id: 'Banana' });
  });

  it('should keep the keyboard origin of the restored option when its old index no longer exists', async () => {
    const { fixture } = await render(WindowedOptionsComponent);
    const select = screen.getByTestId('select');
    await userEvent.click(select);
    await waitFor(() => expect(activeOption()).toBe('Apple'));
    await userEvent.keyboard('{arrowdown}{arrowdown}{arrowdown}');
    await waitFor(() => expect(activeOption()).toBe('Date'));

    fixture.componentInstance.options.set(fruits(['Date']));
    fixture.detectChanges();

    await waitFor(() => expect(activeOption()).toBe('Date'));
    expect(document.querySelector('[ngpSelectOption][data-active]')).toHaveAttribute(
      'data-focus-visible',
    );
  });
});

@Component({
  template: `
    <div [(ngpSelectValue)]="value" ngpSelect data-testid="async-disabled-select">
      <span>{{ value() ?? 'Select' }}</span>
      <div *ngpSelectPortal ngpSelectDropdown data-testid="async-disabled-dropdown">
        @for (option of options(); track option.value) {
          <div
            [ngpSelectOptionValue]="option.value"
            [ngpSelectOptionDisabled]="option.disabled"
            [attr.data-testid]="'async-opt-' + option.value"
            ngpSelectOption
          >
            {{ option.value }}
          </div>
        }
      </div>
    </div>
  `,
  imports: [NgpSelect, NgpSelectDropdown, NgpSelectOption, NgpSelectPortal],
})
class AsyncAndDisabledBoundarySelectComponent {
  readonly options = signal<Array<{ value: string; disabled: boolean }>>([
    { value: 'DisabledFirst', disabled: true },
    { value: 'EnabledMiddle', disabled: false },
    { value: 'DisabledLast', disabled: true },
  ]);
  readonly value = signal<string | undefined>(undefined);
}

describe('NgpSelect active descendant recovery and disabled boundaries', () => {
  afterEach(async () => {
    if (screen.queryByRole('listbox')) {
      await userEvent.keyboard('{Escape}');
      await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
    }
  });

  it('should activate the first enabled option when reopened empty and options arrive later', async () => {
    const user = userEvent.setup();
    const { fixture } = await render(AsyncAndDisabledBoundarySelectComponent);
    const component = fixture.componentInstance;
    const select = screen.getByTestId('async-disabled-select');

    // Open and close once so onOverlayClose resets activeIndex to -1
    await user.click(select);
    await waitFor(() => {
      expect(screen.getByTestId('async-disabled-dropdown')).toBeInTheDocument();
    });
    fireEvent.keyDown(select, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByTestId('async-disabled-dropdown')).not.toBeInTheDocument();
    });

    // Reopen while empty, then deliver options asynchronously
    component.options.set([]);
    fixture.detectChanges();
    await user.click(select);
    await waitFor(() => {
      expect(screen.getByTestId('async-disabled-dropdown')).toBeInTheDocument();
    });

    component.options.set([
      { value: 'DisabledFirst', disabled: true },
      { value: 'EnabledMiddle', disabled: false },
    ]);
    fixture.detectChanges();

    await waitFor(() => {
      expect(screen.getByTestId('async-opt-EnabledMiddle')).toHaveAttribute('data-active', '');
    });

    fireEvent.keyDown(select, { key: 'Enter' });
    await waitFor(() => {
      expect(component.value()).toBe('EnabledMiddle');
    });
  });

  it('should skip disabled boundary options on ArrowDown and ArrowUp after pointerleave clears active index', async () => {
    const user = userEvent.setup();
    await render(AsyncAndDisabledBoundarySelectComponent);
    const select = screen.getByTestId('async-disabled-select');

    await user.click(select);
    const middleOption = await screen.findByTestId('async-opt-EnabledMiddle');
    await waitFor(() => {
      expect(middleOption).toHaveAttribute('data-active', '');
    });

    // Clear active index via pointerleave, then navigate with ArrowDown
    fireEvent.pointerLeave(middleOption);
    await waitFor(() => {
      expect(middleOption).not.toHaveAttribute('data-active');
    });

    fireEvent.keyDown(select, { key: 'ArrowDown' });
    await waitFor(() => {
      expect(middleOption).toHaveAttribute('data-active', '');
    });

    // Clear again via pointerleave after pointer ignore lapses, then navigate with ArrowUp
    await new Promise(resolve => setTimeout(resolve, 250));
    fireEvent.pointerLeave(middleOption);
    await waitFor(() => {
      expect(middleOption).not.toHaveAttribute('data-active');
    });

    fireEvent.keyDown(select, { key: 'ArrowUp' });
    await waitFor(() => {
      expect(middleOption).toHaveAttribute('data-active', '');
    });
  });

  it('should activate the first match when filtering a searchable virtualized select after pointerleave', async () => {
    @Component({
      template: `
        <div
          [(ngpSelectValue)]="value"
          [ngpSelectOptions]="filteredOptions()"
          [ngpSelectScrollToOption]="scrollToOption"
          ngpSelect
          aria-haspopup="dialog"
          data-testid="searchable-virtual-select"
        >
          <span>{{ value() ?? 'Select' }}</span>
          <div *ngpSelectPortal ngpSelectDropdown data-testid="searchable-virtual-dropdown">
            <input
              [value]="search()"
              (input)="onSearch($event)"
              ngpSelectInput
              data-testid="searchable-virtual-input"
            />
            <div ngpSelectList>
              @for (item of renderedItems(); track item.index) {
                <div
                  [ngpSelectOptionValue]="item.value"
                  [ngpSelectOptionIndex]="item.index"
                  [attr.data-testid]="'sv-opt-' + item.index"
                  ngpSelectOption
                >
                  {{ item.value }}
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
    class SearchableVirtualSelectComponent {
      readonly all = Array.from({ length: 50 }, (_, i) => `Option ${i}`);
      readonly search = signal('');
      readonly value = signal<string | undefined>(undefined);
      readonly startIndex = signal(0);
      readonly endIndex = signal(5);
      readonly scrolledTo: number[] = [];

      readonly filteredOptions = computed(() => {
        const term = this.search().toLowerCase();
        return this.all.filter(option => option.toLowerCase().includes(term));
      });

      readonly renderedItems = computed(() => {
        const opts = this.filteredOptions();
        return opts
          .slice(this.startIndex(), this.endIndex() + 1)
          .map((value, i) => ({ value, index: this.startIndex() + i }));
      });

      scrollToOption = (index: number) => {
        this.scrolledTo.push(index);
        this.startIndex.set(Math.max(0, index));
        this.endIndex.set(Math.min(this.filteredOptions().length - 1, index + 5));
      };

      onSearch(event: Event): void {
        this.search.set((event.target as HTMLInputElement).value);
      }
    }

    const user = userEvent.setup();
    const { fixture } = await render(SearchableVirtualSelectComponent);
    const component = fixture.componentInstance;
    const select = screen.getByTestId('searchable-virtual-select');

    await user.click(select);
    const input = await screen.findByTestId('searchable-virtual-input');
    const option2 = await screen.findByTestId('sv-opt-2');

    // Hover option, leave it, and scroll the virtual window — must stay cleared without scrolling
    fireEvent.pointerEnter(option2);
    await waitFor(() => expect(option2).toHaveAttribute('data-active', ''));
    fireEvent.pointerLeave(option2);
    await waitFor(() => expect(option2).not.toHaveAttribute('data-active'));

    component.scrolledTo.length = 0;
    component.startIndex.set(20);
    component.endIndex.set(25);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.scrolledTo).toEqual([]);
    expect(input).not.toHaveAttribute('aria-activedescendant');

    // Now type a filter term — first match must become active and be revealed so Enter selects it
    fireEvent.input(input, { target: { value: 'Option 3' } });
    fixture.detectChanges();

    await waitFor(() => {
      expect(component.scrolledTo).toContain(0);
      const firstMatch = screen.getByTestId('sv-opt-0');
      expect(firstMatch).toHaveAttribute('data-active', '');
      expect(input).toHaveAttribute('aria-activedescendant', firstMatch.id);
    });

    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => {
      expect(component.value()).toBe('Option 3');
    });
  });

  it('should reveal the last option after render when virtualized options arrive after ArrowUp open', async () => {
    @Component({
      template: `
        <div
          [(ngpSelectValue)]="value"
          [ngpSelectOptions]="allOptions()"
          [ngpSelectScrollToOption]="scrollToOption"
          ngpSelect
          data-testid="async-virtual-arrowup-select"
        >
          <span>{{ value() ?? 'Select' }}</span>
          <div *ngpSelectPortal ngpSelectDropdown data-testid="async-virtual-arrowup-dropdown">
            @for (item of renderedItems(); track item.index) {
              <div
                [ngpSelectOptionValue]="item.value"
                [ngpSelectOptionIndex]="item.index"
                [attr.data-testid]="'av-opt-' + item.index"
                ngpSelectOption
              >
                {{ item.value }}
              </div>
            }
          </div>
        </div>
      `,
      imports: [NgpSelect, NgpSelectDropdown, NgpSelectOption, NgpSelectPortal],
    })
    class AsyncVirtualArrowUpSelectComponent {
      readonly allOptions = signal<string[]>([]);
      readonly value = signal<string | undefined>(undefined);
      readonly startIndex = signal(0);
      readonly endIndex = signal(4);
      readonly scrolledTo: number[] = [];

      readonly renderedItems = computed(() =>
        this.allOptions()
          .slice(this.startIndex(), this.endIndex() + 1)
          .map((value, i) => ({ value, index: this.startIndex() + i })),
      );

      scrollToOption = (index: number) => {
        this.scrolledTo.push(index);
        this.startIndex.set(Math.max(0, index - 4));
        this.endIndex.set(index);
      };
    }

    const { fixture } = await render(AsyncVirtualArrowUpSelectComponent);
    const component = fixture.componentInstance;
    const select = screen.getByTestId('async-virtual-arrowup-select');
    select.focus();

    fireEvent.keyDown(select, { key: 'ArrowUp' });
    await waitFor(() => {
      expect(screen.getByTestId('async-virtual-arrowup-dropdown')).toBeInTheDocument();
    });
    expect(component.scrolledTo).toEqual([]);

    // Options arrive asynchronously while the rendered window only covers indices 0..4
    component.allOptions.set(Array.from({ length: 50 }, (_, i) => `Option ${i}`));
    fixture.detectChanges();

    await waitFor(() => {
      expect(component.scrolledTo).toContain(49);
      const lastOption = screen.getByTestId('av-opt-49');
      expect(lastOption).toHaveAttribute('data-active', '');
      expect(select).toHaveAttribute('aria-activedescendant', lastOption.id);
    });

    fireEvent.keyDown(select, { key: 'Enter' });
    await waitFor(() => {
      expect(component.value()).toBe('Option 49');
    });
  });

  it('should reactivate the selected option by its global virtual index on ArrowDown and ArrowUp after pointerleave', async () => {
    @Component({
      template: `
        <div
          [(ngpSelectValue)]="value"
          [ngpSelectOptions]="allOptions"
          [ngpSelectScrollToOption]="scrollToOption"
          ngpSelect
          data-testid="global-index-select"
        >
          <span>{{ value() ?? 'Select' }}</span>
          <div *ngpSelectPortal ngpSelectDropdown data-testid="global-index-dropdown">
            @for (item of renderedItems; track item.index) {
              <div
                [ngpSelectOptionValue]="item.value"
                [ngpSelectOptionIndex]="item.index"
                [attr.data-testid]="'gi-opt-' + item.index"
                ngpSelectOption
              >
                {{ item.value }}
              </div>
            }
          </div>
        </div>
      `,
      imports: [NgpSelect, NgpSelectDropdown, NgpSelectOption, NgpSelectPortal],
    })
    class GlobalIndexFallbackSelectComponent {
      readonly allOptions = Array.from({ length: 20 }, (_, i) => `Option ${i}`);
      readonly value = signal<string | undefined>('Option 12');
      // Option 12 is at local index 2 in sortedOptions, global index 12 in allOptions
      readonly renderedItems = this.allOptions
        .slice(10, 16)
        .map((value, i) => ({ value, index: 10 + i }));
      readonly scrollToOption = vi.fn();
    }

    const user = userEvent.setup();
    await render(GlobalIndexFallbackSelectComponent);
    const select = screen.getByTestId('global-index-select');

    await user.click(select);
    const selectedOption = await screen.findByTestId('gi-opt-12');
    await waitFor(() => expect(selectedOption).toHaveAttribute('data-active', ''));

    // Clear active index via pointerleave, then press ArrowDown -> must target global index 12, not local index 2
    fireEvent.pointerLeave(selectedOption);
    await waitFor(() => expect(selectedOption).not.toHaveAttribute('data-active'));

    fireEvent.keyDown(select, { key: 'ArrowDown' });
    await waitFor(() => {
      expect(selectedOption).toHaveAttribute('data-active', '');
      expect(select).toHaveAttribute('aria-activedescendant', selectedOption.id);
    });

    // Clear again after pointer-ignore window lapses, then press ArrowUp -> must target global index 12
    await new Promise(resolve => setTimeout(resolve, 250));
    fireEvent.pointerLeave(selectedOption);
    await waitFor(() => expect(selectedOption).not.toHaveAttribute('data-active'));

    fireEvent.keyDown(select, { key: 'ArrowUp' });
    await waitFor(() => {
      expect(selectedOption).toHaveAttribute('data-active', '');
      expect(select).toHaveAttribute('aria-activedescendant', selectedOption.id);
    });
  });

  it('should reactivate the selected non-virtualized option on ArrowDown and ArrowUp after pointerleave', async () => {
    const user = userEvent.setup();
    const { fixture } = await render(AsyncAndDisabledBoundarySelectComponent);
    fixture.componentInstance.options.set([
      { value: 'First', disabled: false },
      { value: 'EnabledMiddle', disabled: false },
      { value: 'Last', disabled: false },
    ]);
    fixture.componentInstance.value.set('EnabledMiddle');
    fixture.detectChanges();

    const select = screen.getByTestId('async-disabled-select');
    await user.click(select);
    const middleOption = await screen.findByTestId('async-opt-EnabledMiddle');
    await waitFor(() => expect(middleOption).toHaveAttribute('data-active', ''));

    fireEvent.pointerLeave(middleOption);
    await waitFor(() => expect(middleOption).not.toHaveAttribute('data-active'));

    fireEvent.keyDown(select, { key: 'ArrowDown' });
    await waitFor(() => expect(middleOption).toHaveAttribute('data-active', ''));

    await new Promise(resolve => setTimeout(resolve, 250));
    fireEvent.pointerLeave(middleOption);
    await waitFor(() => expect(middleOption).not.toHaveAttribute('data-active'));

    fireEvent.keyDown(select, { key: 'ArrowUp' });
    await waitFor(() => expect(middleOption).toHaveAttribute('data-active', ''));
  });
});
