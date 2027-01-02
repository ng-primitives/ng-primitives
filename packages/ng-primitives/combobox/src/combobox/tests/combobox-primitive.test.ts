import {
  Component,
  Directive,
  TemplateRef,
  ViewContainerRef,
  computed,
  forwardRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { By } from '@angular/platform-browser';
import { fireEvent, render, screen, waitFor } from '@testing-library/angular';
import { userEvent } from '@testing-library/user-event';
import { NgpDialog, NgpDialogContext, NgpDialogManager } from 'ng-primitives/dialog';
import { describe, expect, it, vi, afterEach, beforeEach } from 'vitest';
import { userEvent as browserUserEvent } from 'vitest/browser';
import { NgpComboboxButton } from '../../combobox-button/combobox-button';
import { NgpComboboxDropdown } from '../../combobox-dropdown/combobox-dropdown';
import { NgpComboboxInput } from '../../combobox-input/combobox-input';
import { NgpComboboxOption } from '../../combobox-option/combobox-option';
import { NgpComboboxPortal } from '../../combobox-portal/combobox-portal';
import { NgpCombobox } from '../combobox';
import { injectComboboxState } from '../combobox-state';

@Directive({
  selector: '[captureComboboxState]',
})
class CaptureComboboxStateDirective {
  readonly state = injectComboboxState();
}

@Component({
  imports: [
    NgpCombobox,
    NgpComboboxButton,
    NgpComboboxDropdown,
    NgpComboboxInput,
    NgpComboboxOption,
    NgpComboboxPortal,
  ],
  template: `
    <div
      [ngpComboboxValue]="value"
      [ngpComboboxDisabled]="disabled"
      (ngpComboboxValueChange)="onValueChange($event)"
      (ngpComboboxOpenChange)="onOpenChange($event)"
      ngpCombobox
    >
      <input
        [value]="filter"
        (input)="onFilterChange($event)"
        placeholder="Select an option"
        ngpComboboxInput
      />

      <button data-testid="combobox-button" ngpComboboxButton>▼</button>

      <div *ngpComboboxPortal ngpComboboxDropdown>
        @for (option of filteredOptions(); track option) {
          <div [ngpComboboxOptionValue]="option" ngpComboboxOption>
            {{ option }}
          </div>
        } @empty {
          <div data-testid="empty-message">No options found</div>
        }
      </div>
    </div>
  `,
})
class TestComponent {
  value: string | undefined = undefined;
  disabled = false;
  filter = '';
  open = false;
  options = ['Apple', 'Banana', 'Cherry', 'Dragon Fruit', 'Elderberry'];

  filteredOptions() {
    return this.filter
      ? this.options.filter(option => option.toLowerCase().includes(this.filter.toLowerCase()))
      : this.options;
  }

  onValueChange(value: string) {
    this.value = value;
    this.filter = value;
  }

  onFilterChange(event: Event) {
    this.filter = (event.target as HTMLInputElement).value;
  }

  onOpenChange(event: boolean) {
    this.open = event;
  }
}

@Component({
  imports: [
    NgpCombobox,
    NgpComboboxDropdown,
    NgpComboboxInput,
    NgpComboboxOption,
    CaptureComboboxStateDirective,
  ],
  template: `
    <div captureComboboxState ngpCombobox>
      <input ngpComboboxInput />

      <div ngpComboboxDropdown>
        @for (option of filteredOptions(); track option) {
          <div
            [ngpComboboxOptionValue]="option"
            [attr.data-testid]="'closed-option-' + option"
            ngpComboboxOption
          >
            {{ option }}
          </div>
        }
      </div>
    </div>
  `,
})
class ClosedOptionsComboboxComponent {
  readonly comboboxState = viewChild.required(CaptureComboboxStateDirective);
  filter = '';
  options = ['Apple', 'Banana', 'Cherry'];

  filteredOptions() {
    return this.filter
      ? this.options.filter(option => option.toLowerCase().includes(this.filter.toLowerCase()))
      : this.options;
  }
}

@Component({
  imports: [
    NgpCombobox,
    NgpComboboxButton,
    NgpComboboxDropdown,
    NgpComboboxInput,
    NgpComboboxOption,
    NgpComboboxPortal,
  ],
  template: `
    <div
      [ngpComboboxValue]="value"
      [ngpComboboxMultiple]="true"
      (ngpComboboxValueChange)="onValueChange($event)"
      (ngpComboboxOpenChange)="onOpenChange($event)"
      ngpCombobox
    >
      <input
        [value]="filter"
        (input)="onFilterChange($event)"
        placeholder="Select options"
        ngpComboboxInput
      />

      <button data-testid="multi-combobox-button" ngpComboboxButton>▼</button>

      <div *ngpComboboxPortal ngpComboboxDropdown>
        @for (option of filteredOptions(); track option) {
          <div [ngpComboboxOptionValue]="option" ngpComboboxOption>
            {{ option }}
          </div>
        }
      </div>
    </div>
  `,
})
class MultiSelectTestComponent {
  value: string[] = [];
  filter = '';
  options = ['Apple', 'Banana', 'Cherry', 'Dragon Fruit', 'Elderberry'];

  filteredOptions() {
    return this.filter
      ? this.options.filter(option => option.toLowerCase().includes(this.filter.toLowerCase()))
      : this.options;
  }

  onValueChange(values: string[]) {
    this.value = values;
  }

  onFilterChange(event: Event) {
    this.filter = (event.target as HTMLInputElement).value;
  }

  onOpenChange(_event: boolean) {}
}

/** Both dropdowns sit in a block, so they register in template order. */
@Component({
  imports: [NgpCombobox, NgpComboboxDropdown, NgpComboboxInput, CaptureComboboxStateDirective],
  template: `
    <div captureComboboxState ngpCombobox>
      <input ngpComboboxInput />

      @if (withFirstDropdown()) {
        <div ngpComboboxDropdown data-testid="first-dropdown"></div>
      }
      @if (true) {
        <div ngpComboboxDropdown data-testid="second-dropdown"></div>
      }
    </div>
  `,
})
class TwoDropdownsComboboxComponent {
  readonly comboboxState = viewChild.required(CaptureComboboxStateDirective);
  readonly withFirstDropdown = signal(true);
}

function removeLingeringDropdown() {
  // the dropdown should be removed from the DOM after each test to avoid
  // interference with other tests - it may linger due to waiting for animations
  const dropdown = screen.queryByRole('listbox');
  if (dropdown) {
    dropdown.remove();
  }
}

/** Reopens the dropdown from its own close notification, once. */
@Component({
  imports: [NgpCombobox, NgpComboboxDropdown, NgpComboboxInput, NgpComboboxPortal],
  template: `
    <div (ngpComboboxOpenChange)="onOpenChange($event)" ngpCombobox>
      <input ngpComboboxInput />
      <div *ngpComboboxPortal ngpComboboxDropdown>Options</div>
    </div>
  `,
})
class ReopenOnCloseComboboxComponent {
  readonly combobox = viewChild.required(NgpCombobox);
  readonly changes: boolean[] = [];
  private reopened = false;

  onOpenChange(open: boolean) {
    this.changes.push(open);
    if (!open && !this.reopened) {
      this.reopened = true;
      this.combobox().openDropdown();
    }
  }
}

describe('NgpCombobox', () => {
  afterEach(removeLingeringDropdown);

  describe('roles & attributes', () => {
    it('should initialize correctly', async () => {
      await render(TestComponent);

      const comboboxInput = screen.getByRole('combobox');
      expect(comboboxInput).toBeInTheDocument();

      const button = screen.getByTestId('combobox-button');
      expect(button).toBeInTheDocument();
    });

    it('should have appropriate ARIA attributes on the input', async () => {
      const { detectChanges } = await render(TestComponent);
      const input = screen.getByRole('combobox');
      expect(input).toHaveAttribute('aria-autocomplete', 'list');
      expect(input).toHaveAttribute('aria-haspopup', 'listbox');
      // Open dropdown
      const button = screen.getByTestId('combobox-button');
      await userEvent.click(button);
      detectChanges();
      const dropdown = screen.getByRole('listbox');
      expect(dropdown).toBeInTheDocument();
      expect(input).toHaveAttribute('aria-expanded', 'true');
      // aria-controls should reference the open listbox
      expect(input).toHaveAttribute('aria-controls', dropdown.id);
      // Close dropdown
      await userEvent.keyboard('{escape}');
      await waitFor(() => {
        expect(input).toHaveAttribute('aria-expanded', 'false');
      });
    });

    it('should remove aria-controls from the button when the dropdown closes', async () => {
      await render(TestComponent);
      const button = screen.getByTestId('combobox-button');
      await userEvent.click(button);
      const dropdownId = screen.getByRole('listbox').id;
      await waitFor(() => {
        expect(button).toHaveAttribute('aria-controls', dropdownId);
      });

      await userEvent.keyboard('{escape}');

      await waitFor(() => {
        expect(document.getElementById(dropdownId)).not.toBeInTheDocument();
      });
      await waitFor(() => {
        expect(button).not.toHaveAttribute('aria-controls');
      });
    });

    it('should release the dropdown once it is removed', async () => {
      const { fixture } = await render(TestComponent);
      const combobox = fixture.debugElement
        .query(By.directive(NgpCombobox))
        .injector.get(NgpCombobox);
      await userEvent.click(screen.getByTestId('combobox-button'));
      const dropdown = screen.getByRole('listbox');
      expect(combobox.dropdown()?.elementRef.nativeElement).toBe(dropdown);

      await userEvent.keyboard('{escape}');

      await waitFor(() => {
        expect(dropdown).not.toBeInTheDocument();
      });
      expect(combobox.dropdown()).toBeUndefined();
    });

    it('should render the dropdown with role="listbox"', async () => {
      await render(TestComponent);
      const button = screen.getByTestId('combobox-button');
      await userEvent.click(button);
      expect(screen.getByRole('listbox')).toBeInTheDocument();
    });

    it('should set aria-multiselectable="false" on the dropdown in single selection mode', async () => {
      await render(TestComponent);
      await userEvent.click(screen.getByTestId('combobox-button'));
      expect(screen.getByRole('listbox')).toHaveAttribute('aria-multiselectable', 'false');
    });

    it('should render options with role="option"', async () => {
      await render(TestComponent);
      const button = screen.getByTestId('combobox-button');
      await userEvent.click(button);
      expect(screen.getAllByRole('option').length).toBe(5);
    });

    it('should set aria-selected on the selected option', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;
      component.value = 'Banana';
      fixture.detectChanges();

      const button = screen.getByTestId('combobox-button');
      await userEvent.click(button);

      const bananaOption = screen.getByText('Banana');
      expect(bananaOption).toHaveAttribute('aria-selected', 'true');
      expect(screen.getByText('Apple')).not.toHaveAttribute('aria-selected');
    });
  });

  describe('open / close', () => {
    it('should open the dropdown when button is clicked', async () => {
      await render(TestComponent);

      const button = screen.getByTestId('combobox-button');
      await userEvent.click(button);

      // Check if options are visible
      expect(screen.getByText('Apple')).toBeInTheDocument();
      expect(screen.getByText('Banana')).toBeInTheDocument();
      expect(screen.getByText('Cherry')).toBeInTheDocument();
    });

    it('should emit open/close events', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      const button = screen.getByTestId('combobox-button');
      await userEvent.click(button);

      // Dropdown should be open
      expect(component.open).toBeTruthy();

      // Click outside
      await userEvent.click(document.body);

      // Dropdown should be closed
      await waitFor(() => {
        expect(component.open).toBeFalsy();
      });
    });

    it('should close dropdown when clicking outside', async () => {
      await render(TestComponent);

      const button = screen.getByTestId('combobox-button');
      await userEvent.click(button);

      // Dropdown should be open
      expect(screen.getByText('Apple')).toBeInTheDocument();

      // Click outside
      await userEvent.click(document.body);

      // Dropdown should be closed
      await waitFor(() => {
        expect(screen.queryByText('Apple')).not.toBeInTheDocument();
      });
    });

    it('should close dropdown when pressing Escape key', async () => {
      await render(TestComponent);

      const button = screen.getByTestId('combobox-button');
      await userEvent.click(button);

      // Dropdown should be open
      expect(screen.getByText('Apple')).toBeInTheDocument();

      // Press Escape
      await userEvent.keyboard('{escape}');

      // Dropdown should be closed
      await waitFor(() => {
        expect(screen.queryByText('Apple')).not.toBeInTheDocument();
      });
    });

    describe('reopening while the dropdown is closing', () => {
      // Keep the dropdown in its exit state until the test ends the animation, so input
      // arrives while the overlay is still on screen. Every call returns the same held
      // animation, so finishExit() settles the exit that started, and afterEach settles an
      // exit a test leaves held.
      let finishExit: () => void;
      const originalGetAnimations = Element.prototype.getAnimations;

      beforeEach(() => {
        const finished = new Promise<void>(resolve => (finishExit = resolve));
        const animation = {
          finished,
          cancel: () => finishExit(),
          // A long end time keeps the exit's fallback timeout from ending it first.
          effect: { getComputedTiming: () => ({ endTime: 60_000, iterations: 1 }) },
        } as unknown as Animation;
        Element.prototype.getAnimations = function (this: Element) {
          return this.hasAttribute('data-exit') ? [animation] : [];
        };
      });

      afterEach(() => {
        finishExit();
        Element.prototype.getAnimations = originalGetAnimations;
      });

      it('should stay open when an openChange(false) handler reopens it', async () => {
        const { fixture } = await render(ReopenOnCloseComboboxComponent);
        const input = screen.getByRole('combobox');

        await userEvent.click(input);
        await userEvent.keyboard('{ArrowDown}');
        const dropdown = await screen.findByRole('listbox');

        await userEvent.keyboard('{Escape}');

        // The reopen cancels the exit rather than letting it run to the end.
        await waitFor(() => expect(dropdown).not.toHaveAttribute('data-exit'));
        finishExit();
        await fixture.whenStable();

        expect(screen.getByRole('listbox')).toBe(dropdown);
        expect(input).toHaveAttribute('aria-expanded', 'true');
        expect(fixture.componentInstance.changes).toEqual([true, false, true]);
      });

      it('should open without waiting a microtask once the exit animation has ended', async () => {
        const { fixture } = await render(TestComponent);
        const combobox = fixture.debugElement
          .query(By.directive(NgpCombobox))
          .injector.get(NgpCombobox);
        const input = screen.getByRole('combobox');

        await userEvent.click(input);
        await userEvent.keyboard('{ArrowDown}');
        await screen.findByRole('listbox');

        await userEvent.keyboard('{Escape}');
        finishExit();
        await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
        await fixture.whenStable();

        const opening = combobox.openDropdown();

        // openChange(true) is emitted synchronously, not after the reopen microtask.
        expect(fixture.componentInstance.open).toBe(true);
        await opening;
      });

      it('should remove aria-controls from the input and the button during the exit animation', async () => {
        await render(TestComponent);
        const input = screen.getByRole('combobox');
        const button = screen.getByTestId('combobox-button');

        await userEvent.click(button);
        const dropdown = await screen.findByRole('listbox');
        await waitFor(() => expect(button).toHaveAttribute('aria-controls', dropdown.id));

        await userEvent.keyboard('{Escape}');
        await waitFor(() => expect(dropdown).toHaveAttribute('data-exit'));

        await waitFor(() => expect(input).not.toHaveAttribute('aria-controls'));
        expect(button).not.toHaveAttribute('aria-controls');
        expect(dropdown).toBeInTheDocument();
      });

      it('should reopen the dropdown when a character is typed during the exit animation', async () => {
        const { fixture } = await render(TestComponent);
        const input = screen.getByRole('combobox');

        await userEvent.click(input);
        await userEvent.keyboard('{ArrowDown}');
        const dropdown = await screen.findByRole('listbox');

        await userEvent.keyboard('{Escape}');
        await waitFor(() => expect(dropdown).toHaveAttribute('data-exit'));
        expect(fixture.componentInstance.open).toBe(false);

        await userEvent.keyboard('a');
        finishExit();

        await waitFor(() => {
          expect(screen.getByRole('listbox')).toBe(dropdown);
          expect(dropdown).not.toHaveAttribute('data-exit');
          expect(input).toHaveAttribute('aria-expanded', 'true');
          expect(fixture.componentInstance.open).toBe(true);
        });
        expect(input).toHaveValue('a');
      });

      it('should reopen the dropdown when ArrowDown is pressed during the exit animation', async () => {
        const { fixture } = await render(TestComponent);
        const input = screen.getByRole('combobox');

        await userEvent.click(input);
        await userEvent.keyboard('{ArrowDown}');
        const dropdown = await screen.findByRole('listbox');

        await userEvent.keyboard('{Escape}');
        await waitFor(() => expect(dropdown).toHaveAttribute('data-exit'));

        await userEvent.keyboard('{ArrowDown}');
        finishExit();

        await waitFor(() => {
          expect(screen.getByRole('listbox')).toBe(dropdown);
          expect(input).toHaveAttribute('aria-expanded', 'true');
          expect(fixture.componentInstance.open).toBe(true);
        });
      });
    });
  });

  describe('selection', () => {
    it('should select an option when clicked', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      const button = screen.getByTestId('combobox-button');
      await userEvent.click(button);

      const option = screen.getByText('Banana');
      await userEvent.click(option);

      expect(component.value).toBe('Banana');
      expect(component.filter).toBe('Banana');

      // Dropdown should close after selection
      await waitFor(() => {
        expect(screen.queryByText('Apple')).not.toBeInTheDocument();
      });
    });

    it('should apply active state to the currently selected option', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      // Set initial value
      component.value = 'Banana';
      fixture.detectChanges();

      const button = screen.getByTestId('combobox-button');
      await userEvent.click(button);
      fixture.detectChanges();

      // Banana option should have active state
      const bananaOption = screen.getByText('Banana');
      expect(bananaOption).toHaveAttribute('data-active');
    });
  });

  describe('filtering', () => {
    it('should filter options based on input', async () => {
      await render(TestComponent);

      const input = screen.getByRole('combobox');
      await userEvent.type(input, 'berr');

      // Only Elderberry should be visible
      expect(screen.getByText('Elderberry')).toBeInTheDocument();
      expect(screen.queryByText('Apple')).not.toBeInTheDocument();
    });

    it('should allow typing and filtering in the input', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      const input = screen.getByRole('combobox');
      await userEvent.type(input, 'Ba');

      expect(component.filter).toBe('Ba');

      // Dropdown should be open
      const dropdown = screen.getByRole('listbox');
      expect(dropdown).toBeInTheDocument();

      // Only Banana should be visible
      expect(screen.getByText('Banana')).toBeInTheDocument();
      expect(screen.queryByText('Apple')).not.toBeInTheDocument();
    });

    it('should display "No options found" when filter has no matches', async () => {
      await render(TestComponent);

      const input = screen.getByRole('combobox');
      await userEvent.type(input, 'xyz');

      expect(screen.getByTestId('empty-message')).toBeInTheDocument();
    });

    it('should validate aria-activedescendant when the active option is filtered out while open', async () => {
      const { fixture } = await render(TestComponent);

      const input = screen.getByRole('combobox');
      input.focus();

      await userEvent.keyboard('{arrowdown}');
      await waitFor(() => {
        expect(screen.getByText('Apple')).toHaveAttribute('data-active');
      });

      await userEvent.keyboard('{arrowdown}{arrowdown}');
      await waitFor(() => {
        expect(screen.getByText('Cherry')).toHaveAttribute('data-active');
      });

      const staleId = screen.getByText('Cherry').id;

      fireEvent.input(input, { target: { value: 'App' } });
      fixture.detectChanges();

      await waitFor(() => {
        expect(screen.queryByText('Cherry')).not.toBeInTheDocument();

        const appleOption = screen.getByText('Apple');
        const activeId = input.getAttribute('aria-activedescendant');
        expect(activeId).toBe(appleOption.id);
        expect(document.getElementById(activeId as string)).toBe(appleOption);
      });
      expect(document.getElementById(staleId)).toBeNull();
    });

    it('should clear aria-activedescendant when filtering to no options while open', async () => {
      const { fixture } = await render(TestComponent);

      const input = screen.getByRole('combobox');
      input.focus();

      await userEvent.keyboard('{arrowdown}{arrowdown}');
      await waitFor(() => {
        expect(screen.getByText('Banana')).toHaveAttribute('data-active');
      });

      const staleId = screen.getByText('Banana').id;

      fireEvent.input(input, { target: { value: 'zzz' } });
      fixture.detectChanges();

      await waitFor(() => {
        expect(screen.getByTestId('empty-message')).toBeInTheDocument();
        expect(input).not.toHaveAttribute('aria-activedescendant');
      });
      expect(document.getElementById(staleId)).toBeNull();
    });

    it('should not validate changed options while closed', async () => {
      const { fixture } = await render(ClosedOptionsComboboxComponent);
      const component = fixture.componentInstance;
      const state = component.comboboxState().state();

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
  });

  describe('keyboard navigation', () => {
    it('should support keyboard navigation', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      const input = screen.getByRole('combobox');
      input.focus();

      // Open with arrow down
      await userEvent.keyboard('{arrowdown}');

      // First option should be highlighted
      const options = screen.getAllByRole('option');
      expect(options[0]).toHaveAttribute('data-active');

      // Move to second option
      await userEvent.keyboard('{arrowdown}');
      expect(options[1]).toHaveAttribute('data-active');

      // Select with Enter
      await userEvent.keyboard('{enter}');
      expect(component.value).toBe('Banana');
    });

    it('should navigate options with keyboard up/down and select with Enter', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      const input = screen.getByRole('combobox');
      input.focus();

      // Open dropdown with arrow down
      await userEvent.keyboard('{arrowdown}');

      // Navigate to Banana (second option)
      await userEvent.keyboard('{arrowdown}');

      // Navigate to Cherry (third option)
      await userEvent.keyboard('{arrowdown}');

      // Select Cherry with Enter
      await userEvent.keyboard('{enter}');

      expect(component.value).toBe('Cherry');
    });

    it.each([
      ['isComposing', { key: 'Enter', isComposing: true }],
      ['the key code of a composition', { key: 'Enter', keyCode: 229 }],
    ])('should not select the active option on an Enter with %s', async (_, init) => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      const input = screen.getByRole('combobox');
      input.focus();
      await userEvent.keyboard('{arrowdown}');
      expect(screen.getAllByRole('option')[0]).toHaveAttribute('data-active');

      const keydown = new KeyboardEvent('keydown', { ...init, bubbles: true, cancelable: true });
      input.dispatchEvent(keydown);

      // the key is left to the IME rather than handled (and cancelled) here
      expect(keydown.defaultPrevented).toBe(false);
      expect(component.value).toBeFalsy();
      expect(screen.queryAllByRole('option').length).toBeGreaterThan(0);

      // an Enter of its own still selects the active option
      await userEvent.keyboard('{enter}');
      expect(component.value).toBe('Apple');
    });

    it('should still open the dropdown on an Android soft keyboard keydown', async () => {
      await render(TestComponent);

      const input = screen.getByRole('combobox');
      input.focus();
      expect(screen.queryAllByRole('option')).toHaveLength(0);

      // Android soft keyboards report every character as 'Unidentified' with keyCode 229
      input.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Unidentified',
          keyCode: 229,
          bubbles: true,
          cancelable: true,
        }),
      );

      await vi.waitFor(() => expect(screen.queryAllByRole('option').length).toBeGreaterThan(0));
    });

    it('should wrap keyboard navigation when reaching end of options', async () => {
      await render(TestComponent);

      const input = screen.getByRole('combobox');
      input.focus();

      // Open dropdown with arrow down
      await userEvent.keyboard('{arrowdown}');

      // Navigate down through all options
      await userEvent.keyboard('{arrowdown}');
      await userEvent.keyboard('{arrowdown}');
      await userEvent.keyboard('{arrowdown}');
      await userEvent.keyboard('{arrowdown}');
      await userEvent.keyboard('{arrowdown}');

      // Should wrap to first option
      const options = screen.getAllByRole('option');
      expect(options[0]).toHaveAttribute('data-active');

      // Navigate up should go to last option
      await userEvent.keyboard('{arrowup}');
      expect(options[options.length - 1]).toHaveAttribute('data-active');
    });

    it.each(['{ArrowDown}', '{ArrowUp}'])(
      'should keep the active option on %s when typing disabled every option',
      async key => {
        @Component({
          imports: [
            NgpCombobox,
            NgpComboboxDropdown,
            NgpComboboxInput,
            NgpComboboxOption,
            NgpComboboxPortal,
            CaptureComboboxStateDirective,
          ],
          template: `
            <div captureComboboxState ngpCombobox>
              <input (input)="loading.set(true)" ngpComboboxInput />

              <div *ngpComboboxPortal ngpComboboxDropdown>
                @for (option of ['Apple', 'Apricot', 'Avocado']; track option) {
                  <div
                    [ngpComboboxOptionValue]="option"
                    [ngpComboboxOptionDisabled]="loading()"
                    ngpComboboxOption
                  >
                    {{ option }}
                  </div>
                }
              </div>
            </div>
          `,
        })
        class SearchComboboxComponent {
          readonly loading = signal(false);
          readonly comboboxState = viewChild.required(CaptureComboboxStateDirective);
        }

        const { fixture } = await render(SearchComboboxComponent);
        const input = screen.getByRole('combobox');
        input.focus();

        // the arrow that opens the dropdown activates the option at its own end of the list
        await browserUserEvent.keyboard(key);
        await waitFor(() => expect(input).toHaveAttribute('aria-activedescendant'));

        await browserUserEvent.keyboard('a');
        fixture.detectChanges();
        // typing activates the first option
        const activeId = screen.getAllByRole('option')[0].id;
        expect(input).toHaveAttribute('aria-activedescendant', activeId);

        // answer "enabled" after 300 calls, so an endless search fails the test, not the browser
        let calls = 0;
        for (const option of fixture.componentInstance.comboboxState().state().options()) {
          const disabled = option.disabled;
          Object.defineProperty(option, 'disabled', {
            value: () => ++calls <= 300 && disabled(),
          });
        }

        await browserUserEvent.keyboard(key);

        expect(input).toHaveAttribute('aria-activedescendant', activeId);
        expect(calls).toBeLessThanOrEqual(3);
      },
    );

    it('should allow caret navigation with Home and End keys when dropdown is closed', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;
      component.filter = 'test';
      fixture.detectChanges();

      const input = screen.getByRole('combobox') as HTMLInputElement;
      input.focus();
      input.setSelectionRange(4, 4);

      await userEvent.keyboard('{Home}');
      expect(input.selectionStart).toBe(0);

      await userEvent.keyboard('{End}');
      expect(input.selectionStart).toBe(4);
    });
  });

  describe('keyboard focus ring', () => {
    // the manager ignores the pointer for 200ms after a keyboard move, as the move may scroll
    // an option under a resting cursor
    const pointerIgnoreToLapse = () => new Promise(resolve => setTimeout(resolve, 250));

    it('should set data-focus-visible on the option the keyboard makes active', async () => {
      await render(TestComponent);

      const input = screen.getByRole('combobox');
      input.focus();
      await userEvent.keyboard('{arrowdown}');
      await waitFor(() => {
        expect(screen.getByText('Apple')).toHaveAttribute('data-active');
      });
      expect(screen.getByText('Apple')).not.toHaveAttribute('data-focus-visible');

      await userEvent.keyboard('{arrowdown}');
      await waitFor(() => {
        expect(screen.getByText('Banana')).toHaveAttribute('data-focus-visible');
      });
      expect(screen.getByText('Apple')).not.toHaveAttribute('data-focus-visible');

      await userEvent.keyboard('{End}');
      await waitFor(() => {
        expect(screen.getByText('Elderberry')).toHaveAttribute('data-focus-visible');
      });
    });

    it('should clear data-focus-visible when the pointer makes another option active', async () => {
      await render(TestComponent);

      const input = screen.getByRole('combobox');
      input.focus();
      await userEvent.keyboard('{arrowdown}{arrowdown}');
      await waitFor(() => {
        expect(screen.getByText('Banana')).toHaveAttribute('data-focus-visible');
      });
      await pointerIgnoreToLapse();

      fireEvent.pointerEnter(screen.getByText('Cherry'));

      await waitFor(() => {
        expect(screen.getByText('Cherry')).toHaveAttribute('data-active');
      });
      expect(screen.getByText('Cherry')).not.toHaveAttribute('data-focus-visible');
      expect(screen.getByText('Banana')).not.toHaveAttribute('data-focus-visible');
    });

    it('should set data-focus-visible again on a keyboard move after the pointer', async () => {
      await render(TestComponent);

      const input = screen.getByRole('combobox');
      input.focus();
      await userEvent.keyboard('{arrowdown}');
      fireEvent.pointerEnter(await screen.findByText('Cherry'));
      await waitFor(() => {
        expect(screen.getByText('Cherry')).toHaveAttribute('data-active');
      });

      await userEvent.keyboard('{arrowup}');

      await waitFor(() => {
        expect(screen.getByText('Banana')).toHaveAttribute('data-focus-visible');
      });
    });
  });

  describe('disabled', () => {
    it('should respect disabled state', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      component.disabled = true;
      fixture.detectChanges();

      const input = screen.getByRole('combobox');
      expect(input).toBeDisabled();

      const button = screen.getByTestId('combobox-button');
      await userEvent.click(button);

      // Dropdown should not open when disabled
      expect(screen.queryByText('Apple')).not.toBeInTheDocument();
    });
  });
});

describe('NgpCombobox Multi-select', () => {
  afterEach(removeLingeringDropdown);

  it('should set aria-multiselectable="true" on the dropdown', async () => {
    await render(MultiSelectTestComponent);
    await userEvent.click(screen.getByTestId('multi-combobox-button'));
    expect(screen.getByRole('listbox')).toHaveAttribute('aria-multiselectable', 'true');
  });

  it('should allow multiple selections', async () => {
    const { fixture } = await render(MultiSelectTestComponent);
    const component = fixture.componentInstance;
    const button = screen.getByTestId('multi-combobox-button');
    await userEvent.click(button);
    // Select first option
    await userEvent.click(screen.getByText('Apple'));
    expect(component.value).toEqual(['Apple']);
    // Dropdown should stay open after selection
    expect(screen.getByText('Banana')).toBeInTheDocument();
    // Select second option
    await userEvent.click(screen.getByText('Banana'));
    expect(component.value).toEqual(['Apple', 'Banana']);
  });

  it('should toggle selections when clicking on already selected options', async () => {
    const { fixture } = await render(MultiSelectTestComponent);
    const component = fixture.componentInstance;
    // Start with pre-selected options
    component.value = ['Apple', 'Cherry'];
    fixture.detectChanges();
    const button = screen.getByTestId('multi-combobox-button');
    await userEvent.click(button);
    // Apple should be marked as selected
    const appleOption = screen.getByText('Apple').closest('[ngpcomboboxoption]');
    expect(appleOption).toHaveAttribute('data-active');
    // Toggle off Apple
    await userEvent.click(screen.getByText('Apple'));
    expect(component.value).toEqual(['Cherry']);
    // Toggle on Banana
    await userEvent.click(screen.getByText('Banana'));
    expect(component.value).toEqual(['Cherry', 'Banana']);
  });

  it('should support keyboard navigation with multi-select', async () => {
    const { fixture } = await render(MultiSelectTestComponent);
    const component = fixture.componentInstance;
    const input = screen.getByRole('combobox');
    input.focus();
    // Open dropdown with arrow down
    await userEvent.keyboard('{arrowdown}');
    // Navigate to second option
    await userEvent.keyboard('{arrowdown}');
    // Select with enter
    await userEvent.keyboard('{enter}');
    expect(component.value).toContain('Banana');
    // Dropdown should remain open
    expect(screen.getByText('Apple')).toBeInTheDocument();
    // Navigate to first option
    await userEvent.keyboard('{arrowup}');
    // Select with enter
    await userEvent.keyboard('{enter}');
    expect(component.value).toContain('Apple');
    expect(component.value).toHaveLength(2);
  });

  it('should close multi-select dropdown with Escape key', async () => {
    await render(MultiSelectTestComponent);
    const input = screen.getByRole('combobox');
    input.focus();
    // Open dropdown with arrow down
    await userEvent.keyboard('{arrowdown}');
    // Dropdown should be open
    expect(screen.getByText('Apple')).toBeInTheDocument();
    // Press Escape
    await userEvent.keyboard('{escape}');
    // Dropdown should be closed
    await waitFor(() => {
      expect(screen.queryByText('Apple')).not.toBeInTheDocument();
    });
  });

  it('should deselect an already selected option when pressing Enter key', async () => {
    const { fixture } = await render(MultiSelectTestComponent);
    const component = fixture.componentInstance;
    const input = screen.getByRole('combobox');
    input.focus();
    // Open dropdown with arrow down
    await userEvent.keyboard('{arrowdown}');
    // Select first option (Apple) with enter
    await userEvent.keyboard('{enter}');
    expect(component.value).toEqual(['Apple']);
    // Dropdown should remain open
    expect(screen.getByText('Apple')).toBeInTheDocument();
    // Press Enter again to deselect
    await userEvent.keyboard('{enter}');
    // Value should be empty now that Apple is deselected
    expect(component.value).toEqual([]);
    // Dropdown should remain open
    expect(screen.getByText('Apple')).toBeInTheDocument();
  });
});

describe('NgpComboboxDropdown', () => {
  it('should keep the dropdown registered last when an earlier dropdown is removed', async () => {
    const { fixture } = await render(TwoDropdownsComboboxComponent);
    const state = fixture.componentInstance.comboboxState().state;
    const second = screen.getByTestId('second-dropdown');
    expect(state().dropdown()?.elementRef.nativeElement).toBe(second);

    fixture.componentInstance.withFirstDropdown.set(false);

    await waitFor(() => {
      expect(screen.queryByTestId('first-dropdown')).not.toBeInTheDocument();
    });
    expect(state().dropdown()?.elementRef.nativeElement).toBe(second);
  });
});

describe('NgpComboboxOption', () => {
  afterEach(removeLingeringDropdown);

  it('should render custom content inside option', async () => {
    @Component({
      imports: [
        NgpCombobox,
        NgpComboboxButton,
        NgpComboboxDropdown,
        NgpComboboxInput,
        NgpComboboxOption,
        NgpComboboxPortal,
      ],
      template: `
        <div ngpCombobox>
          <input ngpComboboxInput />
          <button ngpComboboxButton>▼</button>
          <div *ngpComboboxPortal ngpComboboxDropdown>
            <div [ngpComboboxOptionValue]="'Apple'" ngpComboboxOption>
              <span data-testid="custom-icon">🍎</span>
              Apple
            </div>
          </div>
        </div>
      `,
    })
    class CustomOptionComponent {}
    await render(CustomOptionComponent);
    const button = screen.getByRole('button');
    await userEvent.click(button);
    expect(screen.getByTestId('custom-icon')).toBeInTheDocument();
    expect(screen.getByText('Apple')).toBeInTheDocument();
  });
});

describe('NgpComboboxInput', () => {
  afterEach(removeLingeringDropdown);

  it('should not throw when text in entered that does not match any options and committed with enter', async () => {
    await render(TestComponent);
    const input = screen.getByRole('combobox');
    await userEvent.type(input, 'Nonexistent Option');
    expect(async () => await userEvent.keyboard('{enter}')).not.toThrow();
  });

  it('should not throw when a synthetic keydown omits key (browser autofill)', async () => {
    await render(TestComponent);
    const input = screen.getByRole('combobox');

    const event = new KeyboardEvent('keydown', { bubbles: true });
    Object.defineProperty(event, 'key', { value: undefined });

    expect(() => input.dispatchEvent(event)).not.toThrow();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });
});

describe('NgpComboboxPortal', () => {
  afterEach(removeLingeringDropdown);

  it('should render the dropdown in a portal outside the component', async () => {
    await render(TestComponent);
    const button = screen.getByTestId('combobox-button');
    await userEvent.click(button);
    // The dropdown should be rendered outside the immediate parent
    const dropdown = screen.getByText('Apple').closest('[ngpcomboboxdropdown]');
    expect(dropdown?.parentElement).not.toBe(button.parentElement);
  });
});

@Component({
  imports: [
    NgpCombobox,
    NgpComboboxButton,
    NgpComboboxDropdown,
    NgpComboboxInput,
    NgpComboboxOption,
    NgpComboboxPortal,
  ],
  template: `
    <div
      [ngpComboboxValue]="value"
      [ngpComboboxMultiple]="true"
      (ngpComboboxValueChange)="onValueChange($event)"
      ngpCombobox
    >
      <input
        [value]="filter"
        (input)="onFilterChange($event)"
        placeholder="Select options"
        ngpComboboxInput
      />

      <button data-testid="select-all-combobox-button" ngpComboboxButton>▼</button>

      <div *ngpComboboxPortal ngpComboboxDropdown>
        <div ngpComboboxOptionValue="all" ngpComboboxOption>Select All</div>
        @for (option of filteredOptions(); track option) {
          <div [ngpComboboxOptionValue]="option" ngpComboboxOption>
            {{ option }}
          </div>
        }
      </div>
    </div>
  `,
})
class SelectAllTestComponent {
  value: string[] = [];
  filter = '';
  options = ['Apple', 'Banana', 'Cherry', 'Dragon Fruit', 'Elderberry'];

  filteredOptions() {
    return this.filter
      ? this.options.filter(option => option.toLowerCase().includes(this.filter.toLowerCase()))
      : this.options;
  }

  onValueChange(values: string[]) {
    this.value = values;
  }

  onFilterChange(event: Event) {
    this.filter = (event.target as HTMLInputElement).value;
  }
}

describe('NgpCombobox Select All', () => {
  afterEach(removeLingeringDropdown);

  it('should display "Select All" option', async () => {
    await render(SelectAllTestComponent);

    const button = screen.getByTestId('select-all-combobox-button');
    await userEvent.click(button);

    expect(screen.getByText('Select All')).toBeInTheDocument();
    expect(screen.getByText('Apple')).toBeInTheDocument();
    expect(screen.getByText('Banana')).toBeInTheDocument();
  });

  it('should select all options when "Select All" is clicked', async () => {
    const { fixture } = await render(SelectAllTestComponent);
    const component = fixture.componentInstance;

    const button = screen.getByTestId('select-all-combobox-button');
    await userEvent.click(button);

    const selectAllOption = screen.getByText('Select All');
    await userEvent.click(selectAllOption);

    expect(component.value).toEqual(['Apple', 'Banana', 'Cherry', 'Dragon Fruit', 'Elderberry']);
  });

  it('should deselect all options when "Select All" is clicked while all are selected', async () => {
    const { fixture } = await render(SelectAllTestComponent);
    const component = fixture.componentInstance;

    // Pre-select all options
    component.value = ['Apple', 'Banana', 'Cherry', 'Dragon Fruit', 'Elderberry'];
    fixture.detectChanges();

    const button = screen.getByTestId('select-all-combobox-button');
    await userEvent.click(button);

    const selectAllOption = screen.getByText('Select All');
    expect(selectAllOption).toHaveAttribute('data-selected');

    await userEvent.click(selectAllOption);

    expect(component.value).toEqual([]);
  });

  it('should show "Select All" as selected when all individual options are selected', async () => {
    const { fixture } = await render(SelectAllTestComponent);
    const component = fixture.componentInstance;

    const button = screen.getByTestId('select-all-combobox-button');
    await userEvent.click(button);

    // Select all options individually
    await userEvent.click(screen.getByText('Apple'));
    await userEvent.click(screen.getByText('Banana'));
    await userEvent.click(screen.getByText('Cherry'));
    await userEvent.click(screen.getByText('Dragon Fruit'));
    await userEvent.click(screen.getByText('Elderberry'));

    expect(component.value).toEqual(['Apple', 'Banana', 'Cherry', 'Dragon Fruit', 'Elderberry']);

    // "Select All" should show as selected
    const selectAllOption = screen.getByText('Select All');
    expect(selectAllOption).toHaveAttribute('data-selected');
  });

  it('should not show "Select All" as selected when only some options are selected', async () => {
    const { fixture } = await render(SelectAllTestComponent);
    const component = fixture.componentInstance;

    const button = screen.getByTestId('select-all-combobox-button');
    await userEvent.click(button);

    // Select only some options
    await userEvent.click(screen.getByText('Apple'));
    await userEvent.click(screen.getByText('Banana'));

    expect(component.value).toEqual(['Apple', 'Banana']);

    // "Select All" should not show as selected
    const selectAllOption = screen.getByText('Select All');
    expect(selectAllOption).not.toHaveAttribute('data-selected');
  });

  it('should work with keyboard navigation', async () => {
    const { fixture } = await render(SelectAllTestComponent);
    const component = fixture.componentInstance;

    const input = screen.getByRole('combobox');
    input.focus();

    // Open dropdown with arrow down
    await userEvent.keyboard('{arrowdown}');

    // First option should be "Select All"
    const selectAllOption = screen.getByText('Select All');
    expect(selectAllOption).toHaveAttribute('data-active');

    // Select with Enter
    await userEvent.keyboard('{enter}');
    expect(component.value).toEqual(['Apple', 'Banana', 'Cherry', 'Dragon Fruit', 'Elderberry']);
  });

  it('should handle filtering correctly with "Select All"', async () => {
    const { fixture } = await render(SelectAllTestComponent);
    const component = fixture.componentInstance;

    // First open the dropdown
    const button = screen.getByTestId('select-all-combobox-button');
    await userEvent.click(button);

    // Then type in the filter
    const input = screen.getByRole('combobox');
    await userEvent.type(input, 'Berr');

    // Need to trigger change detection after filtering
    fixture.detectChanges();
    await waitFor(() => {
      // Only filtered options and Select All should be visible
      expect(screen.getByText('Select All')).toBeInTheDocument();
      expect(screen.getByText('Elderberry')).toBeInTheDocument();
      expect(screen.queryByText('Apple')).not.toBeInTheDocument();
    });

    const selectAllOption = screen.getByText('Select All');
    await userEvent.click(selectAllOption);

    // Should select only the visible (filtered) options
    expect(component.value).toEqual(['Elderberry']);
  });

  it('should not allow "Select All" in single selection mode', async () => {
    @Component({
      imports: [
        NgpCombobox,
        NgpComboboxButton,
        NgpComboboxDropdown,
        NgpComboboxInput,
        NgpComboboxOption,
        NgpComboboxPortal,
      ],
      template: `
        <div
          [ngpComboboxValue]="value"
          [ngpComboboxMultiple]="false"
          (ngpComboboxValueChange)="onValueChange($event)"
          ngpCombobox
        >
          <input ngpComboboxInput />
          <button data-testid="single-select-button" ngpComboboxButton>▼</button>
          <div *ngpComboboxPortal ngpComboboxDropdown>
            <div ngpComboboxOptionValue="all" ngpComboboxOption>Select All</div>
            <div ngpComboboxOptionValue="Apple" ngpComboboxOption>Apple</div>
          </div>
        </div>
      `,
    })
    class SingleSelectWithSelectAllComponent {
      value: string | undefined = undefined;

      onValueChange(value: string) {
        this.value = value;
      }
    }

    const { fixture } = await render(SingleSelectWithSelectAllComponent);
    const component = fixture.componentInstance;

    const button = screen.getByTestId('single-select-button');
    await userEvent.click(button);

    const selectAllOption = screen.getByText('Select All');
    await userEvent.click(selectAllOption);

    // In single selection mode, "Select All" should not work
    expect(component.value).toBeUndefined();
  });

  it('should handle empty options list gracefully', async () => {
    @Component({
      imports: [
        NgpCombobox,
        NgpComboboxButton,
        NgpComboboxDropdown,
        NgpComboboxInput,
        NgpComboboxOption,
        NgpComboboxPortal,
      ],
      template: `
        <div
          [ngpComboboxValue]="value"
          [ngpComboboxMultiple]="true"
          (ngpComboboxValueChange)="onValueChange($event)"
          ngpCombobox
        >
          <input ngpComboboxInput />
          <button data-testid="empty-options-button" ngpComboboxButton>▼</button>
          <div *ngpComboboxPortal ngpComboboxDropdown>
            <div ngpComboboxOptionValue="all" ngpComboboxOption>Select All</div>
          </div>
        </div>
      `,
    })
    class EmptyOptionsComponent {
      value: string[] = [];

      onValueChange(values: string[]) {
        this.value = values;
      }
    }

    const { fixture } = await render(EmptyOptionsComponent);
    const component = fixture.componentInstance;

    const button = screen.getByTestId('empty-options-button');
    await userEvent.click(button);

    const selectAllOption = screen.getByText('Select All');
    await userEvent.click(selectAllOption);

    // Should handle empty options gracefully
    expect(component.value).toEqual([]);
  });
});

describe('NgpCombobox Virtual Scrolling', () => {
  @Component({
    imports: [
      NgpCombobox,
      NgpComboboxButton,
      NgpComboboxDropdown,
      NgpComboboxInput,
      NgpComboboxOption,
      NgpComboboxPortal,
    ],
    template: `
      <div
        [(ngpComboboxValue)]="value"
        [ngpComboboxScrollToOption]="customScrollToOption"
        [ngpComboboxOptions]="allOptions"
        (ngpComboboxValueChange)="onValueChange($event)"
        (ngpComboboxOpenChange)="onOpenChange($event)"
        ngpCombobox
        data-testid="virtual-combobox"
      >
        <input
          [value]="filter"
          (input)="onFilterChange($event)"
          placeholder="Virtual combobox"
          ngpComboboxInput
        />

        <button data-testid="virtual-combobox-button" ngpComboboxButton>▼</button>

        <div *ngpComboboxPortal ngpComboboxDropdown>
          @for (item of renderedItems; track item.index) {
            <div
              [ngpComboboxOptionValue]="item.value"
              [ngpComboboxOptionIndex]="item.index"
              [attr.data-testid]="'virtual-option-' + item.index"
              ngpComboboxOption
            >
              {{ item.value }} ({{ item.index }})
            </div>
          }
        </div>
      </div>
    `,
  })
  class VirtualScrollingTestComponent {
    value: string | undefined = undefined;
    filter = '';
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
      const filtered = this.filteredOptions;
      return filtered.slice(this.startIndex, this.endIndex + 1).map((value, displayIndex) => ({
        value,
        index: this.startIndex + displayIndex,
      }));
    }

    get filteredOptions() {
      return this.filter
        ? this.allOptions.filter(option => option.toLowerCase().includes(this.filter.toLowerCase()))
        : this.allOptions;
    }

    onValueChange(value: string) {
      this.value = value;
    }

    onFilterChange(event: Event) {
      this.filter = (event.target as HTMLInputElement).value;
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
      this.endIndex = Math.min(this.filteredOptions.length - 1, this.startIndex + itemsToShow - 1);
    };
  }

  @Component({
    imports: [
      NgpCombobox,
      NgpComboboxButton,
      NgpComboboxDropdown,
      NgpComboboxInput,
      NgpComboboxOption,
      NgpComboboxPortal,
    ],
    template: `
      <div
        [(ngpComboboxValue)]="value"
        [ngpComboboxOptions]="allOptions"
        [ngpComboboxMultiple]="true"
        (ngpComboboxValueChange)="onValueChange($event)"
        ngpCombobox
        data-testid="virtual-multi-combobox"
      >
        <input placeholder="Virtual multi-select" ngpComboboxInput />

        <button data-testid="virtual-multi-button" ngpComboboxButton>▼</button>

        <div *ngpComboboxPortal ngpComboboxDropdown>
          @for (item of renderedItems; track item.index) {
            <div
              [ngpComboboxOptionValue]="item.value"
              [ngpComboboxOptionIndex]="item.index"
              [attr.data-testid]="'virtual-multi-option-' + item.index"
              ngpComboboxOption
            >
              {{ item.value }}
            </div>
          }
        </div>
      </div>
    `,
  })
  class VirtualMultiSelectTestComponent {
    value: string[] = [];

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
      this.value = values;
    }
  }

  afterEach(removeLingeringDropdown);

  describe('Virtual Scrolling Integration', () => {
    it('should use allOptions for active descendant count instead of DOM options', async () => {
      const { fixture } = await render(VirtualScrollingTestComponent);
      const component = fixture.componentInstance;

      // Component has 20 allOptions but only renders 6 items
      expect(component.allOptions.length).toBe(20);
      expect(component.renderedItems.length).toBe(6);

      const button = screen.getByTestId('virtual-combobox-button');
      await userEvent.click(button);

      // The combobox should know about all 20 options for keyboard navigation
      // even though only 6 are rendered in DOM
      expect(component.open).toBeTruthy();
    });

    it('should call custom scroll function when opening dropdown with selected item', async () => {
      const { fixture } = await render(VirtualScrollingTestComponent);
      const component = fixture.componentInstance;

      // Set a value that's not in the initially rendered range
      component.value = 'Option 10';
      fixture.detectChanges();

      const button = screen.getByTestId('virtual-combobox-button');
      await userEvent.click(button);

      // Custom scroll function should be called with the index of the selected option
      expect(component.scrollToOptionCalled).toBeTruthy();
      expect(component.lastScrollIndex).toBe(10);
    });

    it('should handle keyboard navigation with virtual indices', async () => {
      const { fixture } = await render(VirtualScrollingTestComponent);
      const component = fixture.componentInstance;

      const input = screen.getByRole('combobox');
      input.focus();

      // Open dropdown
      await userEvent.keyboard('{arrowdown}');
      expect(component.open).toBeTruthy();

      // First rendered option (index 0) should be active
      const firstOption = screen.getByTestId('virtual-option-0');
      expect(firstOption).toHaveAttribute('data-active');

      // Navigate down should go to index 1
      await userEvent.keyboard('{arrowdown}');
      const secondOption = screen.getByTestId('virtual-option-1');
      expect(secondOption).toHaveAttribute('data-active');
    });

    it('should select options by index when virtual scrolling is used', async () => {
      const { fixture } = await render(VirtualScrollingTestComponent);
      const component = fixture.componentInstance;

      const button = screen.getByTestId('virtual-combobox-button');
      await userEvent.click(button);

      // Click on the option with index 2
      const option = screen.getByTestId('virtual-option-2');
      await userEvent.click(option);

      expect(component.value).toBe('Option 2');

      // Dropdown should close after selection
      await waitFor(() => {
        expect(component.open).toBeFalsy();
      });
    });

    it('should support option selection with Enter key using virtual indices', async () => {
      const { fixture } = await render(VirtualScrollingTestComponent);
      const component = fixture.componentInstance;

      const input = screen.getByRole('combobox');
      input.focus();

      // Open and navigate to second option (index 1)
      await userEvent.keyboard('{arrowdown}');
      await userEvent.keyboard('{arrowdown}');

      // Select with Enter
      await userEvent.keyboard('{enter}');

      expect(component.value).toBe('Option 1');
    });

    it('should maintain virtual scroll position when filtering', async () => {
      const { fixture } = await render(VirtualScrollingTestComponent);
      const component = fixture.componentInstance;

      // Set initial scroll position
      component.customScrollToOption(5);
      expect(component.startIndex).toBe(2); // 5 - 3 (half of items to show)
      expect(component.endIndex).toBe(7); // 2 + 6 - 1

      const input = screen.getByRole('combobox');

      // Filter options - this should reset the virtual scroll
      await userEvent.type(input, '1');
      fixture.detectChanges();

      // Check that filtering works
      const filteredOptions = component.filteredOptions;
      expect(filteredOptions).toEqual([
        'Option 1',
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
      ]);
    });

    it('should handle pointer events correctly with virtual indices', async () => {
      await render(VirtualScrollingTestComponent);

      const button = screen.getByTestId('virtual-combobox-button');
      await userEvent.click(button);

      const option = screen.getByTestId('virtual-option-3');

      // Hover over option should activate it
      await userEvent.hover(option);
      expect(option).toHaveAttribute('data-active');

      // Unhover should deactivate
      await userEvent.unhover(option);
      expect(option).not.toHaveAttribute('data-active');
    });

    it('should find selected option from allOptions when opening dropdown', async () => {
      @Component({
        imports: [
          NgpCombobox,
          NgpComboboxButton,
          NgpComboboxDropdown,
          NgpComboboxInput,
          NgpComboboxOption,
          NgpComboboxPortal,
        ],
        template: `
          <div
            [(ngpComboboxValue)]="value"
            [ngpComboboxOptions]="allOptions"
            (ngpComboboxValueChange)="onValueChange($event)"
            ngpCombobox
          >
            <input ngpComboboxInput />
            <button data-testid="preselected-button" ngpComboboxButton>▼</button>
            <div *ngpComboboxPortal ngpComboboxDropdown>
              <!-- Only render a subset of all options -->
              @for (option of visibleOptions; track option; let i = $index) {
                <div
                  [ngpComboboxOptionValue]="option"
                  [ngpComboboxOptionIndex]="allOptions.indexOf(option)"
                  [attr.data-testid]="'preselected-option-' + allOptions.indexOf(option)"
                  ngpComboboxOption
                >
                  {{ option }}
                </div>
              }
            </div>
          </div>
        `,
      })
      class PreselectedVirtualComponent {
        value = 'Virtual Option 5'; // Pre-select an option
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
          this.value = value;
        }
      }

      const { fixture } = await render(PreselectedVirtualComponent);
      const component = fixture.componentInstance;

      // Verify initial state
      expect(component.value).toBe('Virtual Option 5');

      const button = screen.getByTestId('preselected-button');
      await userEvent.click(button);

      // The selected option should be active even though it comes from allOptions
      const selectedOption = screen.getByTestId('preselected-option-5');
      expect(selectedOption).toHaveAttribute('data-active');
    });
  });

  describe('Virtual Scrolling with Multiple Selection', () => {
    it('should support multiple selection with virtual scrolling', async () => {
      const { fixture } = await render(VirtualMultiSelectTestComponent);
      const component = fixture.componentInstance;

      const button = screen.getByTestId('virtual-multi-button');
      await userEvent.click(button);

      // Select multiple options
      await userEvent.click(screen.getByTestId('virtual-multi-option-0'));
      await userEvent.click(screen.getByTestId('virtual-multi-option-2'));

      expect(component.value).toEqual(['Multi Option 0', 'Multi Option 2']);

      // Dropdown should stay open
      expect(screen.getByTestId('virtual-multi-option-1')).toBeInTheDocument();
    });

    it('should toggle virtual options in multi-select mode', async () => {
      const { fixture } = await render(VirtualMultiSelectTestComponent);
      const component = fixture.componentInstance;

      const button = screen.getByTestId('virtual-multi-button');
      await userEvent.click(button);

      // Select an option
      await userEvent.click(screen.getByTestId('virtual-multi-option-1'));
      expect(component.value).toEqual(['Multi Option 1']);

      // Click again to deselect
      await userEvent.click(screen.getByTestId('virtual-multi-option-1'));
      expect(component.value).toEqual([]);
    });

    it('should show selected state for virtual options', async () => {
      const { fixture } = await render(VirtualMultiSelectTestComponent);
      const component = fixture.componentInstance;

      // Pre-select some options
      component.value = ['Multi Option 1', 'Multi Option 4'];
      fixture.detectChanges();

      const button = screen.getByTestId('virtual-multi-button');
      await userEvent.click(button);

      // Check that selected option is marked
      const selectedOption = screen.getByTestId('virtual-multi-option-1');
      expect(selectedOption).toHaveAttribute('data-selected');

      // Non-selected option should not be marked
      const unselectedOption = screen.getByTestId('virtual-multi-option-0');
      expect(unselectedOption).not.toHaveAttribute('data-selected');
    });
  });

  describe('Custom Scroll Function Integration', () => {
    it('should call custom scroll function during keyboard navigation', async () => {
      const { fixture } = await render(VirtualScrollingTestComponent);
      const component = fixture.componentInstance;

      const input = screen.getByRole('combobox');
      input.focus();

      // Open dropdown
      await userEvent.keyboard('{arrowdown}');

      // Reset scroll tracking
      component.scrollToOptionCalled = false;
      component.lastScrollIndex = -1;

      // Navigate to an option that might trigger scrolling
      for (let i = 0; i < 10; i++) {
        await userEvent.keyboard('{arrowdown}');
      }

      // Custom scroll function should have been called
      expect(component.scrollToOptionCalled).toBeTruthy();
    });

    it('should not call default scrollIntoView when custom scroll function is provided', async () => {
      const { fixture } = await render(VirtualScrollingTestComponent);
      const component = fixture.componentInstance;

      // Spy on scrollIntoView to ensure it's not called
      const scrollIntoViewSpy = vi
        .spyOn(Element.prototype, 'scrollIntoView')
        .mockImplementation(() => {});

      const input = screen.getByRole('combobox');
      input.focus();

      // Open dropdown and navigate
      await userEvent.keyboard('{arrowdown}');
      await userEvent.keyboard('{arrowdown}');

      // Default scrollIntoView should not be called when custom function is provided
      expect(scrollIntoViewSpy).not.toHaveBeenCalled();
      expect(component.scrollToOptionCalled).toBeTruthy();

      scrollIntoViewSpy.mockRestore();
    });

    it('should handle Home and End keys with virtual scrolling', async () => {
      const { fixture } = await render(VirtualScrollingTestComponent);
      const component = fixture.componentInstance;

      const input = screen.getByRole('combobox');
      input.focus();

      // Open dropdown
      await userEvent.keyboard('{arrowdown}');

      // Reset scroll tracking
      component.scrollToOptionCalled = false;

      // Press End key - should scroll to last option
      await userEvent.keyboard('{End}');
      expect(component.scrollToOptionCalled).toBeTruthy();

      // Reset and test Home key
      component.scrollToOptionCalled = false;
      await userEvent.keyboard('{Home}');
      expect(component.scrollToOptionCalled).toBeTruthy();
    });
  });

  describe('Edge Cases and Error Handling', () => {
    it('should handle empty allOptions gracefully', async () => {
      @Component({
        imports: [
          NgpCombobox,
          NgpComboboxButton,
          NgpComboboxDropdown,
          NgpComboboxInput,
          NgpComboboxOption,
          NgpComboboxPortal,
        ],
        template: `
          <div [ngpComboboxOptions]="[]" ngpCombobox>
            <input ngpComboboxInput />
            <button data-testid="empty-virtual-button" ngpComboboxButton>▼</button>
            <div *ngpComboboxPortal ngpComboboxDropdown>
              <div data-testid="no-options">No options available</div>
            </div>
          </div>
        `,
      })
      class EmptyVirtualComponent {}

      await render(EmptyVirtualComponent);

      const button = screen.getByTestId('empty-virtual-button');
      await userEvent.click(button);

      // Should handle empty options without errors
      expect(screen.getByTestId('no-options')).toBeInTheDocument();
    });

    it('should fall back to DOM options when allOptions is not provided', async () => {
      @Component({
        imports: [
          NgpCombobox,
          NgpComboboxButton,
          NgpComboboxDropdown,
          NgpComboboxInput,
          NgpComboboxOption,
          NgpComboboxPortal,
        ],
        template: `
          <div [(ngpComboboxValue)]="value" ngpCombobox>
            <input ngpComboboxInput />
            <button data-testid="fallback-button" ngpComboboxButton>▼</button>
            <div *ngpComboboxPortal ngpComboboxDropdown>
              <div ngpComboboxOptionValue="Option 1" ngpComboboxOption>Option 1</div>
              <div ngpComboboxOptionValue="Option 2" ngpComboboxOption>Option 2</div>
            </div>
          </div>
        `,
      })
      class FallbackComponent {
        value: string | undefined = undefined;
      }

      const { fixture } = await render(FallbackComponent);

      const button = screen.getByTestId('fallback-button');
      await userEvent.click(button);

      // Should work with DOM options when allOptions is not provided
      const option = screen.getByText('Option 1');
      await userEvent.click(option);

      // Should select successfully
      expect(fixture.componentInstance.value).toBe('Option 1');
    });

    it('should handle mismatched allOptions and rendered options', async () => {
      @Component({
        imports: [
          NgpCombobox,
          NgpComboboxButton,
          NgpComboboxDropdown,
          NgpComboboxInput,
          NgpComboboxOption,
          NgpComboboxPortal,
        ],
        template: `
          <div
            [(ngpComboboxValue)]="value"
            [ngpComboboxOptions]="allOptions"
            (ngpComboboxValueChange)="onValueChange($event)"
            ngpCombobox
          >
            <input ngpComboboxInput />
            <button data-testid="mismatch-button" ngpComboboxButton>▼</button>
            <div *ngpComboboxPortal ngpComboboxDropdown>
              <!-- Only render first 2 options, but allOptions has 5 -->
              @for (option of allOptions.slice(0, 2); track option; let i = $index) {
                <div
                  [ngpComboboxOptionValue]="option"
                  [ngpComboboxOptionIndex]="i"
                  [attr.data-testid]="'mismatch-option-' + i"
                  ngpComboboxOption
                >
                  {{ option }}
                </div>
              }
            </div>
          </div>
        `,
      })
      class MismatchComponent {
        value: string | undefined = 'Option 3'; // Not in rendered options
        allOptions = ['Option 0', 'Option 1', 'Option 2', 'Option 3', 'Option 4'];

        onValueChange(value: string) {
          this.value = value;
        }
      }

      const { fixture } = await render(MismatchComponent);
      const component = fixture.componentInstance;

      const button = screen.getByTestId('mismatch-button');
      await userEvent.click(button);

      // Should handle the case where selected option is not in rendered options
      // but is in allOptions
      expect(component.value).toBe('Option 3');

      // Should still be able to select rendered options
      await userEvent.click(screen.getByTestId('mismatch-option-1'));
      expect(component.value).toBe('Option 1');
    });

    it('should handle selection state correctly with virtual options', async () => {
      @Component({
        imports: [
          NgpCombobox,
          NgpComboboxButton,
          NgpComboboxDropdown,
          NgpComboboxInput,
          NgpComboboxOption,
          NgpComboboxPortal,
        ],
        template: `
          <div
            [(ngpComboboxValue)]="value"
            [ngpComboboxOptions]="allOptions"
            (ngpComboboxValueChange)="onValueChange($event)"
            ngpCombobox
          >
            <input ngpComboboxInput />
            <button data-testid="selection-state-button" ngpComboboxButton>▼</button>
            <div *ngpComboboxPortal ngpComboboxDropdown>
              @for (option of allOptions; track option; let i = $index) {
                <div
                  [ngpComboboxOptionValue]="option"
                  [ngpComboboxOptionIndex]="i"
                  [attr.data-testid]="'selection-option-' + i"
                  ngpComboboxOption
                >
                  {{ option }}
                </div>
              }
            </div>
          </div>
        `,
      })
      class SelectionStateComponent {
        value: string | undefined = undefined;
        allOptions = ['State Option A', 'State Option B', 'State Option C'];

        onValueChange(value: string) {
          this.value = value;
        }
      }

      const { fixture } = await render(SelectionStateComponent);
      const component = fixture.componentInstance;

      const button = screen.getByTestId('selection-state-button');
      await userEvent.click(button);

      // Select an option
      await userEvent.click(screen.getByTestId('selection-option-1'));
      expect(component.value).toBe('State Option B');

      // Re-open dropdown
      await userEvent.click(button);

      // The selected option should be marked as selected
      const selectedOption = screen.getByTestId('selection-option-1');
      expect(selectedOption).toHaveAttribute('data-selected');
      expect(selectedOption).toHaveAttribute('data-active'); // Should also be active when opening

      // Other options should not be selected
      expect(screen.getByTestId('selection-option-0')).not.toHaveAttribute('data-selected');
      expect(screen.getByTestId('selection-option-2')).not.toHaveAttribute('data-selected');
    });
  });
});

describe('NgpCombobox without input', () => {
  @Component({
    imports: [
      NgpCombobox,
      NgpComboboxButton,
      NgpComboboxDropdown,
      NgpComboboxOption,
      NgpComboboxPortal,
    ],
    template: `
      <div
        [ngpComboboxValue]="value"
        (ngpComboboxValueChange)="onValueChange($event)"
        (ngpComboboxOpenChange)="onOpenChange($event)"
        ngpCombobox
        data-testid="combobox-without-input"
      >
        <button data-testid="combobox-button" ngpComboboxButton>
          {{ value || 'Select an option' }} ▼
        </button>

        <div *ngpComboboxPortal ngpComboboxDropdown>
          @for (option of options; track option) {
            <div [ngpComboboxOptionValue]="option" ngpComboboxOption>
              {{ option }}
            </div>
          }
        </div>
      </div>
    `,
  })
  class NoInputTestComponent {
    value: string | undefined = undefined;
    open = false;
    options = ['Apple', 'Banana', 'Cherry', 'Dragon Fruit', 'Elderberry'];

    onValueChange(value: string) {
      this.value = value;
    }

    onOpenChange(event: boolean) {
      this.open = event;
    }
  }

  afterEach(removeLingeringDropdown);

  it('should have proper tabindex when no input is present', async () => {
    await render(NoInputTestComponent);
    const combobox = screen.getByTestId('combobox-without-input');
    expect(combobox).toHaveAttribute('tabindex', '0');
  });

  it('should focus combobox element when focus() is called without input', async () => {
    await render(NoInputTestComponent);
    const combobox = screen.getByTestId('combobox-without-input');
    combobox.focus();
    expect(document.activeElement).toBe(combobox);
  });

  it('should handle keyboard navigation without input', async () => {
    const { fixture } = await render(NoInputTestComponent);
    const component = fixture.componentInstance;
    const combobox = screen.getByTestId('combobox-without-input');
    const button = screen.getByTestId('combobox-button');

    combobox.focus();

    // Open with arrow down
    await userEvent.keyboard('{arrowdown}');

    // Check dropdown is open via aria-expanded
    await waitFor(() => {
      expect(button).toHaveAttribute('aria-expanded', 'true');
    });

    // First option should be highlighted
    const options = screen.getAllByRole('option');
    expect(options[0]).toHaveAttribute('data-active');

    // Navigate to second option
    await userEvent.keyboard('{arrowdown}');
    expect(options[1]).toHaveAttribute('data-active');

    // Select with Enter
    await userEvent.keyboard('{enter}');

    await waitFor(() => {
      expect(button).toHaveAttribute('aria-expanded', 'false');
    });
    expect(component.value).toBe('Banana');
  });

  it('should open dropdown with arrow up and select last item', async () => {
    await render(NoInputTestComponent);
    const combobox = screen.getByTestId('combobox-without-input');
    const button = screen.getByTestId('combobox-button');

    combobox.focus();

    // Open with arrow up - should open and select last item
    await userEvent.keyboard('{arrowup}');

    // Wait for dropdown to open
    await waitFor(() => {
      expect(button).toHaveAttribute('aria-expanded', 'true');
    });

    const options = screen.getAllByRole('option');
    expect(options[options.length - 1]).toHaveAttribute('data-active');
  });

  it('should navigate to first item with Home key', async () => {
    await render(NoInputTestComponent);
    const combobox = screen.getByTestId('combobox-without-input');

    combobox.focus();
    await userEvent.keyboard('{arrowdown}');

    // Navigate to middle
    await userEvent.keyboard('{arrowdown}');
    await userEvent.keyboard('{arrowdown}');

    // Press Home
    await userEvent.keyboard('{Home}');

    const options = screen.getAllByRole('option');
    expect(options[0]).toHaveAttribute('data-active');
  });

  it('should navigate to last item with End key', async () => {
    await render(NoInputTestComponent);
    const combobox = screen.getByTestId('combobox-without-input');

    combobox.focus();
    await userEvent.keyboard('{arrowdown}');

    // Press End
    await userEvent.keyboard('{End}');

    const options = screen.getAllByRole('option');
    expect(options[options.length - 1]).toHaveAttribute('data-active');
  });

  it('should close dropdown with Escape key', async () => {
    await render(NoInputTestComponent);
    const combobox = screen.getByTestId('combobox-without-input');
    const button = screen.getByTestId('combobox-button');

    combobox.focus();
    await userEvent.keyboard('{arrowdown}');

    // Wait for dropdown to open
    await waitFor(() => {
      expect(button).toHaveAttribute('aria-expanded', 'true');
    });

    await userEvent.keyboard('{escape}');

    // Check dropdown is closed via aria-expanded
    await waitFor(() => {
      expect(button).toHaveAttribute('aria-expanded', 'false');
    });
  });

  it('should handle blur events correctly without input', async () => {
    const { fixture } = await render(NoInputTestComponent);
    const component = fixture.componentInstance;
    const combobox = screen.getByTestId('combobox-without-input');

    combobox.focus();
    await userEvent.keyboard('{arrowdown}');
    expect(component.open).toBeTruthy();

    // Blur by clicking outside
    await userEvent.click(document.body);

    await waitFor(() => {
      expect(component.open).toBeFalsy();
    });
  });

  it('should not close dropdown when focus moves to button', async () => {
    const { fixture } = await render(NoInputTestComponent);
    const component = fixture.componentInstance;
    const combobox = screen.getByTestId('combobox-without-input');
    const button = screen.getByTestId('combobox-button');

    combobox.focus();
    await userEvent.keyboard('{arrowdown}');
    expect(component.open).toBeTruthy();

    // Focus button - dropdown should stay open
    button.focus();
    fixture.detectChanges();

    // Give it a moment to process the blur/focus events
    await new Promise(resolve => setTimeout(resolve, 100));

    expect(component.open).toBeTruthy();
  });

  it('should have tabindex -1 when disabled', async () => {
    @Component({
      imports: [
        NgpCombobox,
        NgpComboboxButton,
        NgpComboboxDropdown,
        NgpComboboxOption,
        NgpComboboxPortal,
      ],
      template: `
        <div [ngpComboboxDisabled]="true" ngpCombobox data-testid="disabled-combobox">
          <button ngpComboboxButton>Select</button>
          <div *ngpComboboxPortal ngpComboboxDropdown>
            <div [ngpComboboxOptionValue]="'test'" ngpComboboxOption>Test</div>
          </div>
        </div>
      `,
    })
    class DisabledComboboxComponent {}

    await render(DisabledComboboxComponent);
    const combobox = screen.getByTestId('disabled-combobox');
    expect(combobox).toHaveAttribute('tabindex', '-1');
  });

  it('should open the dropdown when pressing Space on focused combobox without input', async () => {
    await render(NoInputTestComponent);

    const combobox = screen.getByTestId('combobox-without-input');
    const button = screen.getByTestId('combobox-button');

    combobox.focus();
    // Open with spacebar - should open dropdown
    await userEvent.keyboard(' ');

    // Wait for dropdown to open
    await waitFor(() => {
      expect(button).toHaveAttribute('aria-expanded', 'true');
    });

    // Check if options are visible
    expect(screen.getByText('Apple')).toBeInTheDocument();
    expect(screen.getByText('Banana')).toBeInTheDocument();
    expect(screen.getByText('Cherry')).toBeInTheDocument();
  });
});

@Component({
  imports: [
    NgpCombobox,
    NgpComboboxButton,
    NgpComboboxDropdown,
    NgpComboboxInput,
    NgpComboboxOption,
    NgpComboboxPortal,
  ],
  template: `
    <div
      [ngpComboboxValue]="value"
      (ngpComboboxValueChange)="onValueChange($event)"
      ngpCombobox
      data-testid="activated-combobox"
    >
      <input ngpComboboxInput />
      <button data-testid="activated-combobox-button" ngpComboboxButton>▼</button>

      <div *ngpComboboxPortal ngpComboboxDropdown>
        <div
          (ngpComboboxOptionActivated)="onClearActivated()"
          ngpComboboxOption
          data-testid="clear-option"
        >
          Clear
        </div>
        @for (option of options; track option) {
          <div
            [ngpComboboxOptionValue]="option"
            [attr.data-testid]="'option-' + option"
            (ngpComboboxOptionActivated)="onOptionActivated(option)"
            ngpComboboxOption
          >
            {{ option }}
          </div>
        }
      </div>
    </div>
  `,
})
class TestActivatedOutputComponent {
  readonly options = ['Apple', 'Banana', 'Cherry'];
  value: string | undefined = undefined;
  readonly activatedOptions: string[] = [];
  clearActivatedCount = 0;

  onValueChange(value: string): void {
    this.value = value;
  }

  onOptionActivated(option: string): void {
    this.activatedOptions.push(option);
  }

  onClearActivated(): void {
    this.clearActivatedCount++;
    this.value = undefined;
  }
}

describe('NgpComboboxOption activated output', () => {
  afterEach(removeLingeringDropdown);

  it('should emit activated when option with value is clicked', async () => {
    const { fixture } = await render(TestActivatedOutputComponent);
    const component = fixture.componentInstance;

    const button = screen.getByTestId('activated-combobox-button');
    await userEvent.click(button);

    const appleOption = screen.getByTestId('option-Apple');
    await userEvent.click(appleOption);

    expect(component.activatedOptions).toContain('Apple');
    expect(component.value).toBe('Apple');
  });

  it('should emit activated when option without value is clicked', async () => {
    const { fixture } = await render(TestActivatedOutputComponent);
    const component = fixture.componentInstance;

    // First select a value
    component.value = 'Banana';
    fixture.detectChanges();

    const button = screen.getByTestId('activated-combobox-button');
    await userEvent.click(button);

    const clearOption = screen.getByTestId('clear-option');
    await userEvent.click(clearOption);

    expect(component.clearActivatedCount).toBe(1);
    expect(component.value).toBeUndefined();
  });

  it('should emit activated when Enter is pressed on option with value', async () => {
    const { fixture } = await render(TestActivatedOutputComponent);
    const component = fixture.componentInstance;

    const input = screen.getByRole('combobox');
    input.focus();

    // Open dropdown
    await userEvent.keyboard('{arrowdown}');

    // Navigate to Apple (skip the Clear option which has no value)
    await userEvent.keyboard('{arrowdown}');

    // Select with Enter
    await userEvent.keyboard('{enter}');

    await waitFor(() => {
      expect(component.activatedOptions).toContain('Apple');
      expect(component.value).toBe('Apple');
    });
  });

  it('should emit activated when Enter is pressed on option without value', async () => {
    const { fixture } = await render(TestActivatedOutputComponent);
    const component = fixture.componentInstance;

    // First select a value
    component.value = 'Cherry';
    fixture.detectChanges();

    const input = screen.getByRole('combobox');
    input.focus();

    // Open dropdown
    await userEvent.keyboard('{arrowdown}');

    // The Clear option (no value) should be first
    // Navigate to it using Home key to ensure we're at the beginning
    await userEvent.keyboard('{Home}');

    // Select with Enter - this should trigger the activated output
    await userEvent.keyboard('{enter}');

    await waitFor(() => {
      expect(component.clearActivatedCount).toBe(1);
      expect(component.value).toBeUndefined();
    });
  });

  it('should emit activated for each click on the same option', async () => {
    const { fixture } = await render(TestActivatedOutputComponent);
    const component = fixture.componentInstance;

    const button = screen.getByTestId('activated-combobox-button');

    // Click option multiple times (combobox closes after single select, so reopen each time)
    await userEvent.click(button);
    await userEvent.click(screen.getByTestId('option-Apple'));

    await userEvent.click(button);
    await userEvent.click(screen.getByTestId('option-Apple'));

    await userEvent.click(button);
    await userEvent.click(screen.getByTestId('option-Apple'));

    expect(component.activatedOptions.filter(o => o === 'Apple').length).toBe(3);
  });
});

describe('openChange events', () => {
  afterEach(removeLingeringDropdown);

  it('should emit when clicking outside', async () => {
    const { fixture } = await render(TestComponent);
    const spy = vi.spyOn(fixture.componentInstance, 'onOpenChange');

    const button = screen.getByTestId('combobox-button');
    await userEvent.click(button);
    expect(spy).toHaveBeenCalledWith(true);

    // Click outside to close
    await userEvent.click(document.body);
    expect(spy).toHaveBeenCalledWith(false);
  });

  it('should emit when pressing Escape key', async () => {
    const { fixture } = await render(TestComponent);
    const spy = vi.spyOn(fixture.componentInstance, 'onOpenChange');

    const button = screen.getByTestId('combobox-button');
    await userEvent.click(button);
    expect(spy).toHaveBeenCalledWith(true);

    // Press Escape to close
    await userEvent.keyboard('{escape}');
    expect(spy).toHaveBeenCalledWith(false);
  });

  it('should emit on outside click after selecting an option in multi-select', async () => {
    const { fixture } = await render(MultiSelectTestComponent);
    const component = fixture.componentInstance;
    const spy = vi.spyOn(component, 'onOpenChange');

    const button = screen.getByTestId('multi-combobox-button');
    await userEvent.click(button);
    expect(spy).toHaveBeenCalledWith(true);

    // Select an option (multi-select stays open)
    await userEvent.click(screen.getByRole('option', { name: /apple/i }));
    expect(component.value).toContain('Apple');

    // Click outside to close
    await userEvent.click(document.body);
    expect(spy).toHaveBeenCalledWith(false);
  });

  it('should emit on Escape key after selecting an option in multi-select', async () => {
    const { fixture } = await render(MultiSelectTestComponent);
    const component = fixture.componentInstance;
    const spy = vi.spyOn(component, 'onOpenChange');

    const button = screen.getByTestId('multi-combobox-button');
    await userEvent.click(button);
    expect(spy).toHaveBeenCalledWith(true);

    // Select an option (multi-select stays open)
    await userEvent.click(screen.getByRole('option', { name: /apple/i }));
    expect(component.value).toContain('Apple');

    // Press Escape to close
    await userEvent.keyboard('{escape}');
    expect(spy).toHaveBeenCalledWith(false);
  });

  it('should emit openChange false when destroyed while open', async () => {
    const { fixture } = await render(TestComponent);
    const component = fixture.componentInstance;
    const spy = vi.spyOn(component, 'onOpenChange');

    // Open the combobox
    const button = screen.getByTestId('combobox-button');
    await userEvent.click(button);
    expect(spy).toHaveBeenCalledWith(true);
    spy.mockClear();

    // Destroy while open — should emit false
    fixture.destroy();
    expect(spy).toHaveBeenCalledWith(false);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('should not emit when destroyed when already closed', async () => {
    const { fixture } = await render(TestComponent);
    const component = fixture.componentInstance;
    const spy = vi.spyOn(component, 'onOpenChange');

    // Open the combobox
    const button = screen.getByTestId('combobox-button');
    await userEvent.click(button);
    expect(spy).toHaveBeenCalledWith(true);

    // Close the combobox
    await userEvent.click(document.body);
    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith(false);
    });

    expect(spy).toHaveBeenCalledTimes(2);
    spy.mockClear();

    // Destroy the component — should NOT emit openChange
    fixture.destroy();
    expect(spy).not.toHaveBeenCalled();
  });
});

@Component({
  imports: [
    NgpCombobox,
    NgpComboboxButton,
    NgpComboboxDropdown,
    NgpComboboxInput,
    NgpComboboxOption,
    NgpComboboxPortal,
    NgpDialog,
  ],
  template: `
    <ng-template #dialogTemplate>
      <div ngpDialog data-testid="dialog">
        <div
          [ngpComboboxValue]="value"
          (ngpComboboxValueChange)="onValueChange($event)"
          ngpCombobox
        >
          <button data-testid="dialog-combobox-button" ngpComboboxButton>
            {{ value || 'Select' }}
          </button>

          <div *ngpComboboxPortal ngpComboboxDropdown>
            <input
              [value]="filter"
              (input)="onFilterChange($event)"
              data-testid="dialog-combobox-input"
              ngpComboboxInput
            />
            @for (option of filteredOptions(); track option) {
              <div [ngpComboboxOptionValue]="option" ngpComboboxOption>
                {{ option }}
              </div>
            }
          </div>
        </div>
      </div>
    </ng-template>
  `,
})
class ComboboxInsideDialogComponent {
  readonly dialogTemplate = viewChild.required<TemplateRef<NgpDialogContext>>('dialogTemplate');
  readonly viewContainerRef = inject(ViewContainerRef);
  value: string | undefined = undefined;
  filter = '';
  options = ['Apple', 'Banana', 'Cherry', 'Dragon Fruit', 'Elderberry'];

  filteredOptions() {
    return this.filter
      ? this.options.filter(option => option.toLowerCase().includes(this.filter.toLowerCase()))
      : this.options;
  }

  onValueChange(value: string) {
    this.value = value;
  }

  onFilterChange(event: Event) {
    this.filter = (event.target as HTMLInputElement).value;
  }
}

describe('NgpCombobox inside NgpDialog', () => {
  let dialogManager: NgpDialogManager | undefined;
  let activeFixture: ComponentFixture<ComboboxInsideDialogComponent> | undefined;

  afterEach(async () => {
    // Close any open dialogs and wait until their elements are actually
    // removed from the DOM. The dialog manager attaches portals to the root
    // ApplicationRef view container (not the test fixture), so destroying the
    // fixture alone does not detach the dialog DOM.
    dialogManager?.closeAll();
    await waitFor(() => expect(document.querySelector('[ngpdialog]')).toBeNull());
    activeFixture?.destroy();
    activeFixture = undefined;
  });

  async function openDialogWithCombobox() {
    const { fixture } = await render(ComboboxInsideDialogComponent);
    activeFixture = fixture;
    dialogManager = TestBed.inject(NgpDialogManager);
    const component = fixture.componentInstance;
    dialogManager.open(component.dialogTemplate(), {
      viewContainerRef: component.viewContainerRef,
    });
    fixture.detectChanges();
    return { fixture, component };
  }

  it("should not yank focus from the combobox input inside the dialog's dropdown", async () => {
    await openDialogWithCombobox();

    // Open the combobox dropdown inside the dialog
    const trigger = screen.getByTestId('dialog-combobox-button');
    await userEvent.click(trigger);

    await waitFor(() => expect(screen.getByRole('listbox')).toBeInTheDocument());

    // Focus the search input inside the portaled dropdown.
    // Before the fix, the dialog's focus trap treats the portal as "outside"
    // and immediately yanks focus back, so this assertion fails.
    const input = screen.getByTestId('dialog-combobox-input') as HTMLInputElement;
    input.focus();

    expect(document.activeElement).toBe(input);
  });

  it('should let the user type into the combobox input inside the dialog', async () => {
    await openDialogWithCombobox();

    const trigger = screen.getByTestId('dialog-combobox-button');
    await userEvent.click(trigger);

    await waitFor(() => expect(screen.getByRole('listbox')).toBeInTheDocument());

    const input = screen.getByTestId('dialog-combobox-input') as HTMLInputElement;
    input.focus();

    // The focus must land on the input — i.e. the dialog's focus trap is not
    // yanking it back. Without the fix, document.activeElement is the trigger.
    expect(document.activeElement).toBe(input);

    // Drive the value change directly so the dropdown filters. We don't go
    // through userEvent.type here because user-event's document-level wrapper
    // re-enters Angular change detection from inside an event dispatch, which
    // races with the dialog's ApplicationRef-rooted view and trips NG0101.
    fireEvent.input(input, { target: { value: 'App' } });

    expect(input.value).toBe('App');
  });
});

/**
 * A reusable component that wraps the combobox and exposes it as a form control via a
 * ControlValueAccessor. This mirrors how consumers integrate the combobox with Angular forms -
 * the NgControl lives on the wrapper element, not on the inner combobox primitives.
 */
@Component({
  selector: 'app-combobox-with-input',
  imports: [
    NgpCombobox,
    NgpComboboxButton,
    NgpComboboxDropdown,
    NgpComboboxInput,
    NgpComboboxPortal,
  ],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => ComboboxWithInputWrapper),
      multi: true,
    },
  ],
  template: `
    <div
      [ngpComboboxValue]="value()"
      (ngpComboboxValueChange)="value.set($event)"
      ngpCombobox
      data-testid="combobox"
    >
      <input ngpComboboxInput data-testid="combobox-input" />
      <button ngpComboboxButton>▼</button>
      <div *ngpComboboxPortal ngpComboboxDropdown></div>
    </div>
  `,
})
class ComboboxWithInputWrapper implements ControlValueAccessor {
  readonly value = signal<string | undefined>(undefined);
  writeValue(value: string | undefined): void {
    this.value.set(value);
  }
  registerOnChange(): void {}
  registerOnTouched(): void {}
}

/**
 * The same as above, but without an `ngpComboboxInput`. The combobox host itself is the focusable
 * element. The control status must still be reflected on the combobox element.
 */
@Component({
  selector: 'app-combobox-without-input',
  imports: [NgpCombobox, NgpComboboxButton, NgpComboboxDropdown, NgpComboboxPortal],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => ComboboxWithoutInputWrapper),
      multi: true,
    },
  ],
  template: `
    <div
      [ngpComboboxValue]="value()"
      (ngpComboboxValueChange)="value.set($event)"
      ngpCombobox
      data-testid="combobox"
    >
      <button ngpComboboxButton>▼</button>
      <div *ngpComboboxPortal ngpComboboxDropdown></div>
    </div>
  `,
})
class ComboboxWithoutInputWrapper implements ControlValueAccessor {
  readonly value = signal<string | undefined>(undefined);
  writeValue(value: string | undefined): void {
    this.value.set(value);
  }
  registerOnChange(): void {}
  registerOnTouched(): void {}
}

describe('NgpCombobox form control status', () => {
  @Component({
    imports: [ComboboxWithInputWrapper, ReactiveFormsModule],
    template: `
      <app-combobox-with-input [formControl]="control" />
    `,
  })
  class WithInputHost {
    readonly control = new FormControl('', Validators.required);
  }

  @Component({
    imports: [ComboboxWithoutInputWrapper, ReactiveFormsModule],
    template: `
      <app-combobox-without-input [formControl]="control" />
    `,
  })
  class WithoutInputHost {
    readonly control = new FormControl('', Validators.required);
  }

  it('should apply data-invalid to the combobox when the form control is invalid', async () => {
    await render(WithInputHost);

    const combobox = screen.getByTestId('combobox');
    expect(combobox).toHaveAttribute('data-invalid');
    expect(combobox).not.toHaveAttribute('data-valid');
  });

  it('should apply data-invalid to the combobox without an input when the form control is invalid', async () => {
    await render(WithoutInputHost);

    const combobox = screen.getByTestId('combobox');
    expect(combobox).toHaveAttribute('data-invalid');
    expect(combobox).not.toHaveAttribute('data-valid');
  });

  it('should apply data-valid to the combobox without an input when the form control is valid', async () => {
    const { fixture } = await render(WithoutInputHost);
    fixture.componentInstance.control.setValue('a value');
    fixture.detectChanges();

    const combobox = screen.getByTestId('combobox');
    expect(combobox).toHaveAttribute('data-valid');
    expect(combobox).not.toHaveAttribute('data-invalid');
  });
});

describe('NgpCombobox container', () => {
  @Component({
    imports: [
      NgpCombobox,
      NgpComboboxButton,
      NgpComboboxDropdown,
      NgpComboboxOption,
      NgpComboboxPortal,
    ],
    template: `
      <div id="combobox-dynamic-a"></div>
      <div id="combobox-dynamic-b"></div>

      <div [ngpComboboxDropdownContainer]="container()" ngpCombobox data-testid="combobox">
        <button data-testid="combobox-button" ngpComboboxButton>▼</button>

        <div *ngpComboboxPortal ngpComboboxDropdown data-testid="combobox-dropdown">
          <div ngpComboboxOption ngpComboboxOptionValue="apple">Apple</div>
          <div ngpComboboxOption ngpComboboxOptionValue="banana">Banana</div>
        </div>
      </div>
    `,
  })
  class DynamicContainerComboboxComponent {
    readonly container = signal<string>('#combobox-dynamic-a');
  }

  it('should render dropdown into updated container when [ngpComboboxDropdownContainer] changes between opens', async () => {
    const { fixture } = await render(DynamicContainerComboboxComponent);
    const button = screen.getByTestId('combobox-button');

    fireEvent.click(button);
    await waitFor(() => {
      const containerA = document.querySelector('#combobox-dynamic-a');
      expect(containerA?.querySelector('[ngpComboboxDropdown]')).toBeInTheDocument();
    });

    fireEvent.click(button);
    await waitFor(() => {
      expect(screen.queryByTestId('combobox-dropdown')).not.toBeInTheDocument();
    });

    fixture.componentInstance.container.set('#combobox-dynamic-b');
    fixture.detectChanges();

    fireEvent.click(button);
    await waitFor(() => {
      const containerB = document.querySelector('#combobox-dynamic-b');
      expect(containerB?.querySelector('[ngpComboboxDropdown]')).toBeInTheDocument();
    });
  });
});

describe('NgpCombobox ArrowUp open options and scrolling', () => {
  afterEach(removeLingeringDropdown);

  it('ArrowUp opens dropdown and activates last option (input)', async () => {
    await render(TestComponent);

    const input = screen.getByRole('combobox');
    input.focus();

    await userEvent.keyboard('{arrowup}');

    await waitFor(() => {
      expect(screen.getByRole('listbox')).toBeInTheDocument();
      const options = screen.getAllByRole('option');
      const lastOption = options[options.length - 1];
      expect(lastOption).toHaveAttribute('data-active');
    });
  });

  it('ArrowUp opens dropdown and preserves selected option (input)', async () => {
    const { fixture } = await render(TestComponent);
    fixture.componentInstance.value = 'Banana';
    fixture.detectChanges();

    const input = screen.getByRole('combobox');
    input.focus();

    await userEvent.keyboard('{arrowup}');

    await waitFor(() => {
      expect(screen.getByRole('listbox')).toBeInTheDocument();
      const bananaOption = screen.getByText('Banana');
      const lastOption = screen.getByText('Elderberry');
      expect(bananaOption).toHaveAttribute('data-active');
      expect(lastOption).not.toHaveAttribute('data-active');
    });
  });

  it('ArrowUp scrolls last option into view', async () => {
    let scrollCount = 0;
    let scrolledIndex = -1;

    @Component({
      imports: [
        NgpCombobox,
        NgpComboboxInput,
        NgpComboboxDropdown,
        NgpComboboxOption,
        NgpComboboxPortal,
      ],
      template: `
        <div [ngpComboboxScrollToOption]="customScroll" ngpCombobox>
          <input ngpComboboxInput />
          <div *ngpComboboxPortal ngpComboboxDropdown>
            @for (opt of options; track opt) {
              <div [ngpComboboxOptionValue]="opt" ngpComboboxOption>
                {{ opt }}
              </div>
            }
          </div>
        </div>
      `,
    })
    class ScrollTestComponent {
      options = ['Apple', 'Banana', 'Cherry'];
      customScroll = (index: number) => {
        scrollCount++;
        scrolledIndex = index;
      };
    }

    await render(ScrollTestComponent);

    const input = screen.getByRole('combobox');
    input.focus();

    await userEvent.keyboard('{arrowup}');

    await waitFor(() => {
      expect(screen.getByRole('listbox')).toBeInTheDocument();
      expect(scrollCount).toBeGreaterThanOrEqual(1);
    });

    expect(scrolledIndex).toBe(2);
  });

  it('ArrowUp scrolls last option into view only once', async () => {
    let scrollCount = 0;

    @Component({
      imports: [
        NgpCombobox,
        NgpComboboxInput,
        NgpComboboxDropdown,
        NgpComboboxOption,
        NgpComboboxPortal,
      ],
      template: `
        <div [ngpComboboxScrollToOption]="customScroll" ngpCombobox>
          <input ngpComboboxInput />
          <div *ngpComboboxPortal ngpComboboxDropdown>
            @for (opt of options; track opt) {
              <div [ngpComboboxOptionValue]="opt" ngpComboboxOption>
                {{ opt }}
              </div>
            }
          </div>
        </div>
      `,
    })
    class SingleScrollComponent {
      options = ['Apple', 'Banana', 'Cherry'];
      customScroll = () => {
        scrollCount++;
      };
    }

    const { detectChanges } = await render(SingleScrollComponent);

    const input = screen.getByRole('combobox');
    input.focus();

    await userEvent.keyboard('{arrowup}');

    await waitFor(() => {
      expect(screen.getByRole('listbox')).toBeInTheDocument();
      expect(scrollCount).toBe(1);
    });

    detectChanges();
    expect(scrollCount).toBe(1);
  });

  it('Preselected option scrolls into view only once', async () => {
    let scrollCount = 0;
    let scrolledIndex = -1;

    @Component({
      imports: [
        NgpCombobox,
        NgpComboboxInput,
        NgpComboboxDropdown,
        NgpComboboxOption,
        NgpComboboxPortal,
      ],
      template: `
        <div [ngpComboboxValue]="'Banana'" [ngpComboboxScrollToOption]="customScroll" ngpCombobox>
          <input ngpComboboxInput />
          <div *ngpComboboxPortal ngpComboboxDropdown>
            @for (opt of options; track opt) {
              <div [ngpComboboxOptionValue]="opt" ngpComboboxOption>
                {{ opt }}
              </div>
            }
          </div>
        </div>
      `,
    })
    class PreselectedScrollComponent {
      options = ['Apple', 'Banana', 'Cherry'];
      customScroll = (index: number) => {
        scrollCount++;
        scrolledIndex = index;
      };
    }

    const { detectChanges } = await render(PreselectedScrollComponent);

    const input = screen.getByRole('combobox');
    input.focus();

    await userEvent.keyboard('{arrowup}');

    await waitFor(() => {
      expect(screen.getByRole('listbox')).toBeInTheDocument();
      expect(scrollCount).toBe(1);
    });

    expect(scrolledIndex).toBe(1);
    detectChanges();
    expect(scrollCount).toBe(1);
  });

  it('ArrowUp on empty dropdown does not scroll or activate', async () => {
    let scrollCount = 0;

    @Component({
      imports: [NgpCombobox, NgpComboboxInput, NgpComboboxDropdown, NgpComboboxPortal],
      template: `
        <div [ngpComboboxScrollToOption]="customScroll" ngpCombobox>
          <input ngpComboboxInput />
          <div *ngpComboboxPortal ngpComboboxDropdown>
            <div data-testid="empty">No options</div>
          </div>
        </div>
      `,
    })
    class EmptyDropdownComponent {
      customScroll = () => {
        scrollCount++;
      };
    }

    await render(EmptyDropdownComponent);

    const input = screen.getByRole('combobox');
    input.focus();

    await userEvent.keyboard('{arrowup}');

    await waitFor(() => {
      expect(screen.getByTestId('empty')).toBeInTheDocument();
    });

    expect(scrollCount).toBe(0);
    expect(input).not.toHaveAttribute('aria-activedescendant');
  });

  it('ArrowUp on all-disabled options does not scroll or activate', async () => {
    let scrollCount = 0;

    @Component({
      imports: [
        NgpCombobox,
        NgpComboboxInput,
        NgpComboboxDropdown,
        NgpComboboxOption,
        NgpComboboxPortal,
      ],
      template: `
        <div [ngpComboboxScrollToOption]="customScroll" ngpCombobox>
          <input ngpComboboxInput />
          <div *ngpComboboxPortal ngpComboboxDropdown>
            <div
              [ngpComboboxOptionDisabled]="true"
              ngpComboboxOptionValue="apple"
              ngpComboboxOption
            >
              Apple
            </div>
            <div
              [ngpComboboxOptionDisabled]="true"
              ngpComboboxOptionValue="banana"
              ngpComboboxOption
            >
              Banana
            </div>
          </div>
        </div>
      `,
    })
    class AllDisabledComponent {
      customScroll = () => {
        scrollCount++;
      };
    }

    await render(AllDisabledComponent);

    const input = screen.getByRole('combobox');
    input.focus();

    await userEvent.keyboard('{arrowup}');

    await waitFor(() => {
      expect(screen.getByRole('listbox')).toBeInTheDocument();
    });

    expect(scrollCount).toBe(0);
    const options = screen.getAllByRole('option');
    expect(options[0]).not.toHaveAttribute('data-active');
    expect(options[1]).not.toHaveAttribute('data-active');
  });

  it('Virtual scrolling with TanStack Virtualizer (@tanstack/angular-virtual)', async () => {
    let scrolledIndex = -1;

    @Component({
      imports: [
        NgpCombobox,
        NgpComboboxInput,
        NgpComboboxDropdown,
        NgpComboboxOption,
        NgpComboboxPortal,
      ],
      template: `
        <div
          [ngpComboboxOptions]="options"
          [ngpComboboxScrollToOption]="scrollToOption"
          ngpCombobox
        >
          <input ngpComboboxInput />
          <div *ngpComboboxPortal ngpComboboxDropdown>
            @for (item of renderedItems(); track item.index) {
              <div
                [ngpComboboxOptionValue]="item.value"
                [ngpComboboxOptionIndex]="item.index"
                [attr.data-testid]="'virtual-opt-' + item.index"
                ngpComboboxOption
              >
                {{ item.value }}
              </div>
            }
          </div>
        </div>
      `,
    })
    class TanStackVirtualMockComponent {
      options = Array.from({ length: 50 }, (_, i) => `Item ${i}`);
      // Simulate tanstack virtualizer rendering only window around active/visible
      startIndex = signal(0);
      endIndex = signal(5);

      renderedItems = computed(() =>
        this.options
          .slice(this.startIndex(), this.endIndex() + 1)
          .map((value, i) => ({ value, index: this.startIndex() + i })),
      );

      scrollToOption = (index: number) => {
        scrolledIndex = index;
        // virtualizer updates rendered slice on scrollToIndex
        this.startIndex.set(Math.max(0, index - 2));
        this.endIndex.set(Math.min(this.options.length - 1, index + 2));
      };
    }

    const { detectChanges } = await render(TanStackVirtualMockComponent);

    const input = screen.getByRole('combobox');
    input.focus();

    await userEvent.keyboard('{arrowup}');

    await waitFor(() => {
      expect(screen.getByRole('listbox')).toBeInTheDocument();
      expect(scrolledIndex).toBe(49);
    });

    detectChanges();
    await waitFor(() => {
      const activeOption = screen.getByTestId('virtual-opt-49');
      expect(activeOption).toHaveAttribute('data-active');
    });
  });

  it('Virtual scrolling with 100,000 items activates the last option and scrolls correctly', async () => {
    let scrolledIndex = -1;

    @Component({
      imports: [
        NgpCombobox,
        NgpComboboxInput,
        NgpComboboxDropdown,
        NgpComboboxOption,
        NgpComboboxPortal,
      ],
      template: `
        <div
          [ngpComboboxOptions]="options"
          [ngpComboboxScrollToOption]="scrollToOption"
          ngpCombobox
        >
          <input ngpComboboxInput />
          <div *ngpComboboxPortal ngpComboboxDropdown>
            @for (item of renderedItems(); track item.index) {
              <div
                [ngpComboboxOptionValue]="item.value"
                [ngpComboboxOptionIndex]="item.index"
                [attr.data-testid]="'virtual-opt-' + item.index"
                ngpComboboxOption
              >
                {{ item.value }}
              </div>
            }
          </div>
        </div>
      `,
    })
    class LargeDatasetVirtualComponent {
      // 100,000 items
      options = Array.from({ length: 100_000 }, (_, i) => `Item ${i}`);
      startIndex = signal(0);
      endIndex = signal(5);

      renderedItems = computed(() =>
        this.options
          .slice(this.startIndex(), this.endIndex() + 1)
          .map((value, i) => ({ value, index: this.startIndex() + i })),
      );

      scrollToOption = (index: number) => {
        scrolledIndex = index;
        this.startIndex.set(Math.max(0, index - 2));
        this.endIndex.set(Math.min(this.options.length - 1, index + 2));
      };
    }

    const { detectChanges } = await render(LargeDatasetVirtualComponent);

    const input = screen.getByRole('combobox');
    input.focus();

    await userEvent.keyboard('{arrowup}');

    await waitFor(() => {
      expect(screen.getByRole('listbox')).toBeInTheDocument();
      // Should target index 99,999 (the last item out of 100,000)
      expect(scrolledIndex).toBe(99_999);
    });

    detectChanges();
    await waitFor(() => {
      const lastOption = screen.getByTestId('virtual-opt-99999');
      expect(lastOption).toHaveAttribute('data-active');
    });
  });

  it('activates the first enabled option when reopened empty and options arrive later', async () => {
    @Component({
      imports: [
        NgpCombobox,
        NgpComboboxInput,
        NgpComboboxDropdown,
        NgpComboboxOption,
        NgpComboboxPortal,
      ],
      template: `
        <div [(ngpComboboxValue)]="value" ngpCombobox>
          <input ngpComboboxInput />
          <div *ngpComboboxPortal ngpComboboxDropdown>
            @for (option of options(); track option.value) {
              <div
                [ngpComboboxOptionValue]="option.value"
                [ngpComboboxOptionDisabled]="option.disabled"
                [attr.data-testid]="'async-cb-opt-' + option.value"
                ngpComboboxOption
              >
                {{ option.value }}
              </div>
            }
          </div>
        </div>
      `,
    })
    class AsyncComboboxComponent {
      readonly options = signal<Array<{ value: string; disabled: boolean }>>([
        { value: 'DisabledFirst', disabled: true },
        { value: 'EnabledMiddle', disabled: false },
        { value: 'DisabledLast', disabled: true },
      ]);
      readonly value = signal<string | undefined>(undefined);
    }

    const { fixture, detectChanges } = await render(AsyncComboboxComponent);
    const component = fixture.componentInstance;
    const input = screen.getByRole('combobox');
    input.focus();

    // Open and close once so onOverlayClosed resets active index to -1
    await userEvent.keyboard('{arrowdown}');
    await waitFor(() => {
      expect(screen.getByRole('listbox')).toBeInTheDocument();
    });
    await userEvent.keyboard('{escape}');
    await waitFor(() => {
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    });

    // Reopen while empty, then deliver options asynchronously
    component.options.set([]);
    detectChanges();
    await userEvent.keyboard('{arrowdown}');
    await waitFor(() => {
      expect(screen.getByRole('listbox')).toBeInTheDocument();
    });

    component.options.set([
      { value: 'DisabledFirst', disabled: true },
      { value: 'EnabledMiddle', disabled: false },
    ]);
    detectChanges();

    await waitFor(() => {
      expect(screen.getByTestId('async-cb-opt-EnabledMiddle')).toHaveAttribute('data-active');
    });
  });

  it('skips disabled boundary options on ArrowDown and ArrowUp after pointerleave clears active index', async () => {
    @Component({
      imports: [
        NgpCombobox,
        NgpComboboxInput,
        NgpComboboxDropdown,
        NgpComboboxOption,
        NgpComboboxPortal,
      ],
      template: `
        <div ngpCombobox>
          <input ngpComboboxInput />
          <div *ngpComboboxPortal ngpComboboxDropdown>
            <div [ngpComboboxOptionDisabled]="true" ngpComboboxOption ngpComboboxOptionValue="A">
              A
            </div>
            <div data-testid="cb-enabled-middle" ngpComboboxOption ngpComboboxOptionValue="B">
              B
            </div>
            <div [ngpComboboxOptionDisabled]="true" ngpComboboxOption ngpComboboxOptionValue="C">
              C
            </div>
          </div>
        </div>
      `,
    })
    class DisabledBoundaryComboboxComponent {}

    await render(DisabledBoundaryComboboxComponent);
    const input = screen.getByRole('combobox');
    input.focus();

    await userEvent.keyboard('{arrowdown}');
    const middleOption = await screen.findByTestId('cb-enabled-middle');
    await waitFor(() => {
      expect(middleOption).toHaveAttribute('data-active');
    });

    await new Promise(resolve => setTimeout(resolve, 250));
    fireEvent.pointerLeave(middleOption);
    await waitFor(() => {
      expect(middleOption).not.toHaveAttribute('data-active');
    });

    await userEvent.keyboard('{arrowdown}');
    await waitFor(() => {
      expect(middleOption).toHaveAttribute('data-active');
    });

    await new Promise(resolve => setTimeout(resolve, 250));
    fireEvent.pointerLeave(middleOption);
    await waitFor(() => {
      expect(middleOption).not.toHaveAttribute('data-active');
    });

    await userEvent.keyboard('{arrowup}');
    await waitFor(() => {
      expect(middleOption).toHaveAttribute('data-active');
    });
  });

  it('does not scroll back to index 0 when virtualized rows change after pointerleave', async () => {
    @Component({
      imports: [
        NgpCombobox,
        NgpComboboxInput,
        NgpComboboxDropdown,
        NgpComboboxOption,
        NgpComboboxPortal,
      ],
      template: `
        <div
          [ngpComboboxOptions]="allOptions"
          [ngpComboboxScrollToOption]="scrollToOption"
          ngpCombobox
        >
          <input ngpComboboxInput />
          <div *ngpComboboxPortal ngpComboboxDropdown>
            @for (item of renderedItems(); track item.index) {
              <div
                [ngpComboboxOptionValue]="item.value"
                [ngpComboboxOptionIndex]="item.index"
                [attr.data-testid]="'cb-vs-opt-' + item.index"
                ngpComboboxOption
              >
                {{ item.value }}
              </div>
            }
          </div>
        </div>
      `,
    })
    class VirtualPointerLeaveComboboxComponent {
      readonly allOptions = Array.from({ length: 50 }, (_, i) => `Option ${i}`);
      readonly startIndex = signal(0);
      readonly endIndex = signal(5);
      readonly scrollToOption = vi.fn();

      readonly renderedItems = computed(() =>
        this.allOptions
          .slice(this.startIndex(), this.endIndex() + 1)
          .map((value, i) => ({ value, index: this.startIndex() + i })),
      );
    }

    const { fixture, detectChanges } = await render(VirtualPointerLeaveComboboxComponent);
    const component = fixture.componentInstance;
    const input = screen.getByRole('combobox');
    input.focus();

    await userEvent.keyboard('{arrowdown}');
    const hoveredOption = await screen.findByTestId('cb-vs-opt-2');

    await new Promise(resolve => setTimeout(resolve, 250));
    fireEvent.pointerEnter(hoveredOption);
    await waitFor(() => expect(hoveredOption).toHaveAttribute('data-active'));

    fireEvent.pointerLeave(hoveredOption);
    await waitFor(() => expect(hoveredOption).not.toHaveAttribute('data-active'));

    component.scrollToOption.mockClear();
    component.startIndex.set(10);
    component.endIndex.set(15);
    detectChanges();
    await fixture.whenStable();

    expect(component.scrollToOption).not.toHaveBeenCalled();
    expect(input).not.toHaveAttribute('aria-activedescendant');
  });

  it('activates the first match when filtering a virtualized combobox after pointerleave', async () => {
    @Component({
      imports: [
        NgpCombobox,
        NgpComboboxInput,
        NgpComboboxDropdown,
        NgpComboboxOption,
        NgpComboboxPortal,
      ],
      template: `
        <div
          [(ngpComboboxValue)]="value"
          [ngpComboboxOptions]="filteredOptions()"
          [ngpComboboxScrollToOption]="scrollToOption"
          ngpCombobox
        >
          <input [value]="filter()" (input)="onFilter($event)" ngpComboboxInput />
          <div *ngpComboboxPortal ngpComboboxDropdown>
            @for (item of renderedItems(); track item.index) {
              <div
                [ngpComboboxOptionValue]="item.value"
                [ngpComboboxOptionIndex]="item.index"
                [attr.data-testid]="'cb-fv-opt-' + item.index"
                ngpComboboxOption
              >
                {{ item.value }}
              </div>
            }
          </div>
        </div>
      `,
    })
    class FilterableVirtualComboboxComponent {
      readonly all = Array.from({ length: 50 }, (_, i) => `Option ${i}`);
      readonly filter = signal('');
      readonly value = signal<string | undefined>(undefined);
      readonly startIndex = signal(0);
      readonly endIndex = signal(5);
      readonly scrolledTo: number[] = [];

      readonly filteredOptions = computed(() => {
        const term = this.filter().toLowerCase();
        return this.all.filter(option => option.toLowerCase().includes(term));
      });

      readonly renderedItems = computed(() =>
        this.filteredOptions()
          .slice(this.startIndex(), this.endIndex() + 1)
          .map((value, i) => ({ value, index: this.startIndex() + i })),
      );

      scrollToOption = (index: number) => {
        this.scrolledTo.push(index);
        this.startIndex.set(Math.max(0, index));
        this.endIndex.set(Math.min(this.filteredOptions().length - 1, index + 5));
      };

      onFilter(event: Event): void {
        this.filter.set((event.target as HTMLInputElement).value);
      }
    }

    const { fixture, detectChanges } = await render(FilterableVirtualComboboxComponent);
    const component = fixture.componentInstance;
    const input = screen.getByRole('combobox');
    input.focus();

    await userEvent.keyboard('{arrowdown}');
    const option2 = await screen.findByTestId('cb-fv-opt-2');

    await new Promise(resolve => setTimeout(resolve, 250));
    fireEvent.pointerEnter(option2);
    await waitFor(() => expect(option2).toHaveAttribute('data-active'));
    fireEvent.pointerLeave(option2);
    await waitFor(() => expect(option2).not.toHaveAttribute('data-active'));

    // Scroll first: stays cleared
    component.scrolledTo.length = 0;
    component.startIndex.set(20);
    component.endIndex.set(25);
    detectChanges();
    await fixture.whenStable();
    expect(component.scrolledTo).toEqual([]);

    // Filter: activates and reveals the first match so Enter selects it
    fireEvent.input(input, { target: { value: 'Option 3' } });
    detectChanges();

    await waitFor(() => {
      expect(component.scrolledTo).toContain(0);
      const firstMatch = screen.getByTestId('cb-fv-opt-0');
      expect(firstMatch).toHaveAttribute('data-active');
      expect(input).toHaveAttribute('aria-activedescendant', firstMatch.id);
    });

    await userEvent.keyboard('{enter}');
    await waitFor(() => {
      expect(component.value()).toBe('Option 3');
    });
  });

  it('reveals the last option after render when virtualized options arrive after ArrowUp open', async () => {
    @Component({
      imports: [
        NgpCombobox,
        NgpComboboxInput,
        NgpComboboxDropdown,
        NgpComboboxOption,
        NgpComboboxPortal,
      ],
      template: `
        <div
          [(ngpComboboxValue)]="value"
          [ngpComboboxOptions]="allOptions()"
          [ngpComboboxScrollToOption]="scrollToOption"
          ngpCombobox
        >
          <input ngpComboboxInput />
          <div *ngpComboboxPortal ngpComboboxDropdown>
            @for (item of renderedItems(); track item.index) {
              <div
                [ngpComboboxOptionValue]="item.value"
                [ngpComboboxOptionIndex]="item.index"
                [attr.data-testid]="'cb-av-opt-' + item.index"
                ngpComboboxOption
              >
                {{ item.value }}
              </div>
            }
          </div>
        </div>
      `,
    })
    class AsyncVirtualArrowUpComboboxComponent {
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

    const { fixture, detectChanges } = await render(AsyncVirtualArrowUpComboboxComponent);
    const component = fixture.componentInstance;
    const input = screen.getByRole('combobox');
    input.focus();

    await userEvent.keyboard('{arrowup}');
    await waitFor(() => expect(screen.getByRole('listbox')).toBeInTheDocument());
    expect(component.scrolledTo).toEqual([]);

    component.allOptions.set(Array.from({ length: 50 }, (_, i) => `Option ${i}`));
    detectChanges();

    await waitFor(() => {
      expect(component.scrolledTo).toContain(49);
      const lastOption = screen.getByTestId('cb-av-opt-49');
      expect(lastOption).toHaveAttribute('data-active');
      expect(input).toHaveAttribute('aria-activedescendant', lastOption.id);
    });

    await userEvent.keyboard('{enter}');
    await waitFor(() => {
      expect(component.value()).toBe('Option 49');
    });
  });

  it('reactivates the selected option by its global virtual index on ArrowDown and ArrowUp after pointerleave', async () => {
    @Component({
      imports: [
        NgpCombobox,
        NgpComboboxInput,
        NgpComboboxDropdown,
        NgpComboboxOption,
        NgpComboboxPortal,
      ],
      template: `
        <div
          [(ngpComboboxValue)]="value"
          [ngpComboboxOptions]="allOptions"
          [ngpComboboxScrollToOption]="scrollToOption"
          ngpCombobox
        >
          <input ngpComboboxInput />
          <div *ngpComboboxPortal ngpComboboxDropdown>
            @for (item of renderedItems; track item.index) {
              <div
                [ngpComboboxOptionValue]="item.value"
                [ngpComboboxOptionIndex]="item.index"
                [attr.data-testid]="'cb-gi-opt-' + item.index"
                ngpComboboxOption
              >
                {{ item.value }}
              </div>
            }
          </div>
        </div>
      `,
    })
    class GlobalIndexFallbackComboboxComponent {
      readonly allOptions = Array.from({ length: 20 }, (_, i) => `Option ${i}`);
      readonly value = signal<string | undefined>('Option 12');
      // Option 12 is at local index 2 in sortedOptions, global index 12 in allOptions
      readonly renderedItems = this.allOptions
        .slice(10, 16)
        .map((value, i) => ({ value, index: 10 + i }));
      readonly scrollToOption = vi.fn();
    }

    await render(GlobalIndexFallbackComboboxComponent);
    const input = screen.getByRole('combobox');
    input.focus();

    await userEvent.keyboard('{arrowdown}');
    const selectedOption = await screen.findByTestId('cb-gi-opt-12');
    await waitFor(() => expect(selectedOption).toHaveAttribute('data-active'));

    await new Promise(resolve => setTimeout(resolve, 250));
    fireEvent.pointerLeave(selectedOption);
    await waitFor(() => expect(selectedOption).not.toHaveAttribute('data-active'));

    await userEvent.keyboard('{arrowdown}');
    await waitFor(() => {
      expect(selectedOption).toHaveAttribute('data-active');
      expect(input).toHaveAttribute('aria-activedescendant', selectedOption.id);
    });

    await new Promise(resolve => setTimeout(resolve, 250));
    fireEvent.pointerLeave(selectedOption);
    await waitFor(() => expect(selectedOption).not.toHaveAttribute('data-active'));

    await userEvent.keyboard('{arrowup}');
    await waitFor(() => {
      expect(selectedOption).toHaveAttribute('data-active');
      expect(input).toHaveAttribute('aria-activedescendant', selectedOption.id);
    });
  });

  it('reactivates the selected non-virtualized option on ArrowDown and ArrowUp after pointerleave', async () => {
    @Component({
      imports: [
        NgpCombobox,
        NgpComboboxInput,
        NgpComboboxDropdown,
        NgpComboboxOption,
        NgpComboboxPortal,
      ],
      template: `
        <div [(ngpComboboxValue)]="value" ngpCombobox>
          <input ngpComboboxInput />
          <div *ngpComboboxPortal ngpComboboxDropdown>
            <div ngpComboboxOption ngpComboboxOptionValue="A">A</div>
            <div data-testid="cb-selected-middle" ngpComboboxOption ngpComboboxOptionValue="B">
              B
            </div>
            <div ngpComboboxOption ngpComboboxOptionValue="C">C</div>
          </div>
        </div>
      `,
    })
    class SelectedFallbackComboboxComponent {
      readonly value = signal<string | undefined>('B');
    }

    await render(SelectedFallbackComboboxComponent);
    const input = screen.getByRole('combobox');
    input.focus();

    await userEvent.keyboard('{arrowdown}');
    const middleOption = await screen.findByTestId('cb-selected-middle');
    await waitFor(() => expect(middleOption).toHaveAttribute('data-active'));

    await new Promise(resolve => setTimeout(resolve, 250));
    fireEvent.pointerLeave(middleOption);
    await waitFor(() => expect(middleOption).not.toHaveAttribute('data-active'));

    await userEvent.keyboard('{arrowdown}');
    await waitFor(() => expect(middleOption).toHaveAttribute('data-active'));

    await new Promise(resolve => setTimeout(resolve, 250));
    fireEvent.pointerLeave(middleOption);
    await waitFor(() => expect(middleOption).not.toHaveAttribute('data-active'));

    await userEvent.keyboard('{arrowup}');
    await waitFor(() => expect(middleOption).toHaveAttribute('data-active'));
  });
});

describe('NgpCombobox active option when options change', () => {
  afterEach(removeLingeringDropdown);

  // each call creates new objects, so only a compareWith on id matches them
  const fruits = (ids: string[]) => ids.map(id => ({ id }));

  @Component({
    imports: [
      NgpCombobox,
      NgpComboboxDropdown,
      NgpComboboxInput,
      NgpComboboxOption,
      NgpComboboxPortal,
    ],
    template: `
      <div
        [ngpComboboxDisabled]="disabled()"
        (ngpComboboxValueChange)="selected = $event"
        ngpCombobox
      >
        <input ngpComboboxInput />
        <div *ngpComboboxPortal ngpComboboxDropdown>
          @for (option of options(); track option) {
            <div [ngpComboboxOptionValue]="option" ngpComboboxOption>{{ option }}</div>
          }
        </div>
      </div>
    `,
  })
  class RenderedOptionsComponent {
    readonly options = signal(['Apple', 'Banana', 'Cherry', 'Date']);
    readonly disabled = signal(false);
    selected?: string;
  }

  @Component({
    imports: [
      NgpCombobox,
      NgpComboboxDropdown,
      NgpComboboxInput,
      NgpComboboxOption,
      NgpComboboxPortal,
    ],
    template: `
      <div [ngpComboboxOptions]="options()" [ngpComboboxCompareWith]="compareWith" ngpCombobox>
        <input ngpComboboxInput />
        <div *ngpComboboxPortal ngpComboboxDropdown>
          @for (option of options(); track option.id; let i = $index) {
            <div [ngpComboboxOptionValue]="option" [ngpComboboxOptionIndex]="i" ngpComboboxOption>
              {{ option.id }}
            </div>
          }
        </div>
      </div>
    `,
  })
  class VirtualOptionsComponent {
    readonly options = signal(fruits(['Apple', 'Banana', 'Cherry', 'Date']));
    readonly compareWith = (a?: { id: string }, b?: { id: string }) => a?.id === b?.id;
  }

  @Component({
    imports: [
      NgpCombobox,
      NgpComboboxDropdown,
      NgpComboboxInput,
      NgpComboboxOption,
      NgpComboboxPortal,
    ],
    template: `
      <div
        [ngpComboboxOptions]="options()"
        [ngpComboboxCompareWith]="compareWith"
        [ngpComboboxScrollToOption]="scrollToOption"
        (ngpComboboxValueChange)="selected = $event"
        ngpCombobox
      >
        <input ngpComboboxInput />
        <div *ngpComboboxPortal ngpComboboxDropdown>
          @for (option of rendered(); track option.id; let i = $index) {
            <div
              [ngpComboboxOptionValue]="option"
              [ngpComboboxOptionIndex]="start() + i"
              ngpComboboxOption
            >
              {{ option.id }}
            </div>
          }
        </div>
      </div>
    `,
  })
  class WindowedOptionsComponent {
    readonly options = signal(fruits(['Apple', 'Banana', 'Cherry', 'Date']));
    // renders two options at a time, as a virtual list renders only its viewport
    readonly start = signal(0);
    readonly rendered = computed(() => this.options().slice(this.start(), this.start() + 2));
    readonly compareWith = (a?: { id: string }, b?: { id: string }) => a?.id === b?.id;
    scrolls = 0;
    readonly scrollToOption = (index: number) => {
      this.scrolls++;
      if (index < this.start() || index >= this.start() + 2) {
        this.start.set(Math.max(0, index - 1));
      }
    };
    selected?: { id: string };
  }

  const activeOption = () =>
    document.querySelector('[ngpComboboxOption][data-active]')?.textContent?.trim();

  async function openOnCherry(): Promise<HTMLElement> {
    const input = screen.getByRole('combobox');
    input.focus();
    await userEvent.keyboard('{arrowdown}');
    await waitFor(() => expect(activeOption()).toBe('Apple'));
    await userEvent.keyboard('{arrowdown}{arrowdown}');
    await waitFor(() => expect(activeOption()).toBe('Cherry'));
    return input;
  }

  it('should keep the active option when an option before it is removed', async () => {
    const { fixture } = await render(RenderedOptionsComponent);
    const input = await openOnCherry();

    fixture.componentInstance.options.set(['Banana', 'Cherry', 'Date']);
    fixture.detectChanges();

    await waitFor(() => expect(screen.queryByText('Apple')).toBeNull());
    await waitFor(() => expect(activeOption()).toBe('Cherry'));
    expect(input.getAttribute('aria-activedescendant')).toBe(screen.getByText('Cherry').id);
  });

  it('should not keep a keyboard focus ring on the option that replaces a followed option', async () => {
    const { fixture } = await render(RenderedOptionsComponent);
    await openOnCherry();

    fixture.componentInstance.options.set(['Banana', 'Cherry', 'Date']);
    fixture.detectChanges();
    await waitFor(() => expect(screen.queryByText('Apple')).toBeNull());
    expect(document.querySelector('[ngpComboboxOption][data-active]')).toHaveAttribute(
      'data-focus-visible',
    );

    fixture.componentInstance.options.set(['Banana', 'Date']);
    fixture.detectChanges();

    await waitFor(() => expect(activeOption()).toBe('Date'));
    expect(document.querySelector('[ngpComboboxOption][data-active]')).not.toHaveAttribute(
      'data-focus-visible',
    );
  });

  it('should not move the keyboard focus ring of a removed option to the option followed after it', async () => {
    const { fixture } = await render(RenderedOptionsComponent);
    await openOnCherry();

    fixture.componentInstance.options.set(['Apple', 'Banana', 'Date']);
    fixture.detectChanges();
    await waitFor(() => expect(activeOption()).toBe('Date'));
    expect(document.querySelector('[ngpComboboxOption][data-active]')).not.toHaveAttribute(
      'data-focus-visible',
    );

    fixture.componentInstance.options.set(['Avocado', 'Apple', 'Banana', 'Date']);
    fixture.detectChanges();

    await waitFor(() => expect(screen.queryByText('Avocado')).not.toBeNull());
    await waitFor(() => expect(activeOption()).toBe('Date'));
    expect(document.querySelector('[ngpComboboxOption][data-active]')).not.toHaveAttribute(
      'data-focus-visible',
    );

    await userEvent.keyboard('{enter}');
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

  it('should keep the active option when options change while the combobox is disabled', async () => {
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
    const input = screen.getByRole('combobox');
    input.focus();
    await userEvent.keyboard('{arrowdown}');
    await waitFor(() => expect(activeOption()).toBe('Apple'));
    await userEvent.keyboard('{arrowdown}');
    await waitFor(() => expect(activeOption()).toBe('Banana'));
    expect(fixture.componentInstance.start()).toBe(0);

    fixture.componentInstance.options.set(
      fruits(['Apricot', 'Avocado', 'Acerola', 'Apple', 'Banana', 'Cherry', 'Date']),
    );
    fixture.detectChanges();

    await waitFor(() => expect(activeOption()).toBe('Banana'));
    expect(input.getAttribute('aria-activedescendant')).toBe(screen.getByText('Banana').id);

    await userEvent.keyboard('{enter}');
    expect(fixture.componentInstance.selected).toEqual({ id: 'Banana' });
  });

  it('should not scroll to the active virtual option when it is still rendered after the change', async () => {
    const { fixture } = await render(WindowedOptionsComponent);
    const input = screen.getByRole('combobox');
    input.focus();
    await userEvent.keyboard('{arrowdown}');
    await waitFor(() => expect(activeOption()).toBe('Apple'));
    fixture.componentInstance.scrolls = 0;

    fixture.componentInstance.options.set(fruits(['Apricot', 'Apple', 'Banana', 'Cherry', 'Date']));
    fixture.detectChanges();

    await waitFor(() => expect(activeOption()).toBe('Apple'));
    expect(fixture.componentInstance.scrolls).toBe(0);
  });

  it('should render the active virtual option when its new index is outside a window that starts later', async () => {
    const { fixture } = await render(WindowedOptionsComponent);
    fixture.componentInstance.options.set(
      fruits(['Apple', 'Banana', 'Cherry', 'Date', 'Elder', 'Fig']),
    );
    fixture.detectChanges();
    const input = screen.getByRole('combobox');
    input.focus();
    await userEvent.keyboard('{arrowdown}');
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
    const input = screen.getByRole('combobox');
    input.focus();
    await userEvent.keyboard('{arrowdown}');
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

    await userEvent.keyboard('{enter}');
    expect(fixture.componentInstance.selected).toEqual({ id: 'Banana' });
  });

  it('should keep the keyboard origin of the restored option when its old index no longer exists', async () => {
    const { fixture } = await render(WindowedOptionsComponent);
    const input = screen.getByRole('combobox');
    input.focus();
    await userEvent.keyboard('{arrowdown}');
    await waitFor(() => expect(activeOption()).toBe('Apple'));
    await userEvent.keyboard('{arrowdown}{arrowdown}{arrowdown}');
    await waitFor(() => expect(activeOption()).toBe('Date'));

    fixture.componentInstance.options.set(fruits(['Date']));
    fixture.detectChanges();

    await waitFor(() => expect(activeOption()).toBe('Date'));
    expect(document.querySelector('[ngpComboboxOption][data-active]')).toHaveAttribute(
      'data-focus-visible',
    );
  });
});
