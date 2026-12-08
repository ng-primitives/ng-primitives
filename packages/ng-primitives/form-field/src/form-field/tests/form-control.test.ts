import { Component, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { fireEvent, render } from '@testing-library/angular';
import { NgpDescription, NgpFormControl, NgpFormField, NgpLabel } from 'ng-primitives/form-field';
import { afterEach, describe, expect, it, vi } from 'vitest';

describe('NgpFormControl', () => {
  it('should initialise correctly', async () => {
    await render(`<div ngpFormControl></div>`, {
      imports: [NgpFormControl],
    });
  });

  describe('disabled attribute', () => {
    it('should not apply disabled attribute on div even if disabled is true', async () => {
      const { getByTestId } = await render(
        `<div ngpFormControl data-testid="control" [ngpFormControlDisabled]="true"></div>`,
        { imports: [NgpFormControl] },
      );
      expect(getByTestId('control')).not.toHaveAttribute('disabled');
    });

    it('should not apply disabled attribute on custom element even if disabled is true', async () => {
      const { getByTestId } = await render(
        `<custom-element ngpFormControl data-testid="control" [ngpFormControlDisabled]="true"></custom-element>`,
        { imports: [NgpFormControl] },
      );
      expect(getByTestId('control')).not.toHaveAttribute('disabled');
    });

    ['button', 'fieldset', 'optgroup', 'option', 'select', 'textarea', 'input'].forEach(element => {
      it(`should apply disabled attribute on <${element}> when disabled is true`, async () => {
        const markup =
          element === 'input'
            ? `<input ngpFormControl data-testid="control" [ngpFormControlDisabled]="true" />`
            : `<${element} ngpFormControl data-testid="control" [ngpFormControlDisabled]="true"></${element}>`;
        const { getByTestId } = await render(markup, { imports: [NgpFormControl] });
        expect(getByTestId('control')).toHaveAttribute('disabled');
      });

      it(`should not apply disabled attribute on <${element}> when disabled is false`, async () => {
        const markup =
          element === 'input'
            ? `<input ngpFormControl data-testid="control" [ngpFormControlDisabled]="false" />`
            : `<${element} ngpFormControl data-testid="control" [ngpFormControlDisabled]="false"></${element}>`;
        const { getByTestId } = await render(markup, { imports: [NgpFormControl] });
        expect(getByTestId('control')).not.toHaveAttribute('disabled');
      });

      it(`should not apply disabled attribute on <${element}> by default`, async () => {
        const markup =
          element === 'input'
            ? `<input ngpFormControl data-testid="control" />`
            : `<${element} ngpFormControl data-testid="control"></${element}>`;
        const { getByTestId } = await render(markup, { imports: [NgpFormControl] });
        expect(getByTestId('control')).not.toHaveAttribute('disabled');
      });
    });
  });

  describe('data attributes with NgModel', () => {
    it('should set data-pristine initially', async () => {
      const { getByTestId } = await render(
        `<input ngpFormControl data-testid="control" [(ngModel)]="value" />`,
        { imports: [NgpFormControl, FormsModule], componentProperties: { value: '' } },
      );
      expect(getByTestId('control')).toHaveAttribute('data-pristine');
    });

    it('should set data-disabled when disabled', async () => {
      const { getByTestId } = await render(
        `<input ngpFormControl data-testid="control" [(ngModel)]="value" [ngpFormControlDisabled]="true" />`,
        { imports: [NgpFormControl, FormsModule], componentProperties: { value: '' } },
      );
      expect(getByTestId('control')).toHaveAttribute('data-disabled');
    });
  });

  describe('data attributes with Reactive Forms', () => {
    it('should set data-pristine initially', async () => {
      const { getByTestId } = await render(
        `<input ngpFormControl data-testid="control" [formControl]="formControl" />`,
        {
          imports: [NgpFormControl, ReactiveFormsModule],
          componentProperties: { formControl: new FormControl('') },
        },
      );
      expect(getByTestId('control')).toHaveAttribute('data-pristine');
    });

    it('should set data-valid when form control is valid', async () => {
      const { getByTestId } = await render(
        `<input ngpFormControl data-testid="control" [formControl]="formControl" />`,
        {
          imports: [NgpFormControl, ReactiveFormsModule],
          componentProperties: { formControl: new FormControl('valid value') },
        },
      );
      expect(getByTestId('control')).toHaveAttribute('data-valid');
    });

    it('should set data-invalid when form control has validation errors', async () => {
      const formControl = new FormControl('', [Validators.required]);
      formControl.markAsTouched();

      const { getByTestId } = await render(
        `<input ngpFormControl data-testid="control" [formControl]="formControl" />`,
        {
          imports: [NgpFormControl, ReactiveFormsModule],
          componentProperties: { formControl },
        },
      );
      const control = getByTestId('control');
      expect(control).toHaveAttribute('data-invalid');
      expect(control).not.toHaveAttribute('data-valid');
    });

    it('should set data-disabled when form control is disabled', async () => {
      const { getByTestId } = await render(
        `<input ngpFormControl data-testid="control" [formControl]="formControl" />`,
        {
          imports: [NgpFormControl, ReactiveFormsModule],
          componentProperties: { formControl: new FormControl({ value: '', disabled: true }) },
        },
      );
      expect(getByTestId('control')).toHaveAttribute('data-disabled');
    });
  });

  describe('form field integration', () => {
    it('should connect with form field labels and descriptions', async () => {
      const { container } = await render(
        `<div ngpFormField>
          <label id="test-label" ngpLabel>Name</label>
          <input id="test-input" ngpFormControl />
          <div id="test-desc" ngpDescription>Enter your name</div>
        </div>`,
        { imports: [NgpFormField, NgpLabel, NgpFormControl, NgpDescription] },
      );
      const input = container.querySelector('input');

      expect(input).toHaveAttribute('aria-labelledby', 'test-label');
      expect(input).toHaveAttribute('aria-describedby', 'test-desc');
    });

    it('should register and unregister with form field', async () => {
      const { container, rerender } = await render(
        `<div ngpFormField>
          @if (showInput) {
            <input id="test-control" ngpFormControl />
          }
        </div>`,
        {
          imports: [NgpFormField, NgpFormControl],
          componentProperties: { showInput: true },
        },
      );

      expect(container.querySelector('#test-control')).toBeTruthy();

      await rerender({ componentProperties: { showInput: false } });
      expect(container.querySelector('#test-control')).toBeNull();
    });

    it('should handle multiple labels and descriptions', async () => {
      const { container } = await render(
        `<div ngpFormField>
          <label id="label-1" ngpLabel>First Label</label>
          <label id="label-2" ngpLabel>Second Label</label>
          <input ngpFormControl />
          <div id="desc-1" ngpDescription>First description</div>
          <div id="desc-2" ngpDescription>Second description</div>
        </div>`,
        { imports: [NgpFormField, NgpLabel, NgpFormControl, NgpDescription] },
      );
      const input = container.querySelector('input');

      expect(input).toHaveAttribute('aria-labelledby', 'label-1 label-2');
      expect(input).toHaveAttribute('aria-describedby', 'desc-1 desc-2');
    });

    it('should work without a form field parent', async () => {
      const { container } = await render(`<input ngpFormControl />`, {
        imports: [NgpFormControl],
      });

      const input = container.querySelector('[ngpFormControl]');
      expect(input).toBeInTheDocument();
      expect(input).toHaveAttribute('id');
      expect(input).not.toHaveAttribute('aria-labelledby');
      expect(input).not.toHaveAttribute('aria-describedby');
    });
  });

  describe('status signal', () => {
    it('should return correct status signal', async () => {
      @Component({
        template: `
          <div ngpFormField>
            <input
              #formControl="ngpFormControl"
              [ngpFormControlDisabled]="disabled"
              [formControl]="control"
              ngpFormControl
            />
          </div>
        `,
        standalone: true,
        imports: [NgpFormField, NgpFormControl, ReactiveFormsModule],
      })
      class TestComponent {
        disabled = false;
        control = new FormControl('');
      }

      const { fixture } = await render(TestComponent);
      const formControlRef = fixture.debugElement.children[0].children[0].references['formControl'];

      let status = formControlRef.status();
      expect(status.valid).toBe(true);
      expect(status.disabled).toBe(false);
      expect(status.pristine).toBe(true);

      fixture.componentInstance.control.markAsTouched();
      fixture.componentInstance.control.markAsDirty();
      fixture.detectChanges();

      status = formControlRef.status();
      expect(status.touched).toBe(true);
      expect(status.dirty).toBe(true);
      expect(status.pristine).toBe(false);

      fixture.componentInstance.disabled = true;
      fixture.detectChanges();

      status = formControlRef.status();
      expect(status.disabled).toBe(true);
    });

    it('should reflect status through data attributes', async () => {
      const control = new FormControl('');
      const { container, rerender, fixture } = await render(
        `<div ngpFormField>
          <input
            [ngpFormControlDisabled]="disabled"
            [formControl]="control"
            ngpFormControl
          />
        </div>`,
        {
          imports: [NgpFormField, NgpFormControl, ReactiveFormsModule],
          componentProperties: { disabled: false, control },
        },
      );
      const input = container.querySelector('input')!;

      expect(input).toHaveAttribute('data-valid');
      expect(input).not.toHaveAttribute('data-disabled');
      expect(input).toHaveAttribute('data-pristine');

      fixture.componentInstance.control.markAsTouched();
      fixture.componentInstance.control.markAsDirty();
      fixture.detectChanges();

      expect(input).toHaveAttribute('data-touched');
      expect(input).toHaveAttribute('data-dirty');
      expect(input).not.toHaveAttribute('data-pristine');

      await rerender({ componentProperties: { disabled: true, control } });
      fixture.detectChanges();
      expect(input).toHaveAttribute('data-disabled');
    });
  });

  describe('async validation', () => {
    it('should handle async validation status', async () => {
      const asyncValidator = (control: any) => {
        return new Promise<{ async: boolean } | null>(resolve => {
          setTimeout(() => {
            resolve(control.value === 'invalid' ? { async: true } : null);
          }, 100);
        });
      };

      @Component({
        template: `
          <div ngpFormField>
            <input [formControl]="control" ngpFormControl />
          </div>
        `,
        standalone: true,
        imports: [NgpFormField, NgpFormControl, ReactiveFormsModule],
      })
      class TestComponent {
        control = new FormControl('', { asyncValidators: [asyncValidator] });
      }

      const { container, fixture } = await render(TestComponent);
      const input = container.querySelector('input');

      fixture.componentInstance.control.setValue('test');
      fixture.detectChanges();

      expect(input).toHaveAttribute('data-pending');

      await new Promise(resolve => setTimeout(resolve, 150));
      fixture.detectChanges();

      expect(input).not.toHaveAttribute('data-pending');
      expect(input).toHaveAttribute('data-valid');
    });
  });

  describe('combined disabled state', () => {
    it('should handle disabled status from both parent and form control', async () => {
      const control = new FormControl('');
      const { container, rerender, fixture } = await render(
        `<div ngpFormField>
          <input
            [ngpFormControlDisabled]="parentDisabled"
            [formControl]="control"
            ngpFormControl
          />
        </div>`,
        {
          imports: [NgpFormField, NgpFormControl, ReactiveFormsModule],
          componentProperties: { parentDisabled: false, control },
        },
      );
      const input = container.querySelector('input');

      expect(input).not.toHaveAttribute('data-disabled');

      await rerender({ componentProperties: { parentDisabled: true, control } });
      fixture.detectChanges();
      expect(input).toHaveAttribute('data-disabled');
      expect(input).toHaveAttribute('disabled');

      await rerender({ componentProperties: { parentDisabled: false, control } });
      fixture.componentInstance.control.disable();
      fixture.detectChanges();
      expect(input).toHaveAttribute('data-disabled');
      expect(input).toHaveAttribute('disabled');
    });
  });

  describe('id handling', () => {
    it('should generate unique ID when not provided', async () => {
      const { container } = await render(`<input ngpFormControl />`, {
        imports: [NgpFormControl],
      });

      const input = container.querySelector('[ngpFormControl]');
      expect(input).toHaveAttribute('id');
      expect(input?.getAttribute('id')).toMatch(/^ngp-form-control-\d+$/);
    });

    it('should use provided ID when specified', async () => {
      const { container } = await render(`<input ngpFormControl id="custom-id" />`, {
        imports: [NgpFormControl],
      });

      const input = container.querySelector('[ngpFormControl]');
      expect(input).toHaveAttribute('id', 'custom-id');
    });
  });

  describe('aria-invalid', () => {
    it('should not expose aria-invalid without a tracked control', async () => {
      const { getByTestId } = await render(`<input ngpFormControl data-testid="control" />`, {
        imports: [NgpFormControl],
      });
      expect(getByTestId('control')).not.toHaveAttribute('aria-invalid');
    });

    it('should not expose aria-invalid when the control is valid', async () => {
      const { getByTestId } = await render(
        `<input ngpFormControl data-testid="control" [formControl]="formControl" />`,
        {
          imports: [NgpFormControl, ReactiveFormsModule],
          componentProperties: { formControl: new FormControl('valid value') },
        },
      );
      expect(getByTestId('control')).not.toHaveAttribute('aria-invalid');
    });

    it('should not expose aria-invalid while the control is invalid but untouched', async () => {
      const formControl = new FormControl('', [Validators.required]);
      const { getByTestId } = await render(
        `<input ngpFormControl data-testid="control" [formControl]="formControl" />`,
        {
          imports: [NgpFormControl, ReactiveFormsModule],
          componentProperties: { formControl },
        },
      );
      expect(getByTestId('control')).not.toHaveAttribute('aria-invalid');
    });

    it('should expose aria-invalid="true" once an invalid control is touched', async () => {
      const formControl = new FormControl('', [Validators.required]);
      const { getByTestId, fixture } = await render(
        `<input ngpFormControl data-testid="control" [formControl]="formControl" />`,
        {
          imports: [NgpFormControl, ReactiveFormsModule],
          componentProperties: { formControl },
        },
      );
      const control = getByTestId('control');
      expect(control).not.toHaveAttribute('aria-invalid');

      formControl.markAsTouched();
      fixture.detectChanges();
      await fixture.whenStable();

      expect(control).toHaveAttribute('aria-invalid', 'true');
    });

    it('should expose aria-invalid="true" after an invalid control is blurred', async () => {
      const formControl = new FormControl('', [Validators.required]);
      const { getByTestId, fixture } = await render(
        `<input ngpFormControl data-testid="control" [formControl]="formControl" />`,
        {
          imports: [NgpFormControl, ReactiveFormsModule],
          componentProperties: { formControl },
        },
      );
      const control = getByTestId('control');
      expect(control).not.toHaveAttribute('aria-invalid');

      fireEvent.blur(control);
      fixture.detectChanges();
      await fixture.whenStable();

      expect(control).toHaveAttribute('aria-invalid', 'true');
    });

    it('should keep data-invalid ungated while aria-invalid waits for interaction', async () => {
      const formControl = new FormControl('', [Validators.required]);
      const { getByTestId } = await render(
        `<input ngpFormControl data-testid="control" [formControl]="formControl" />`,
        {
          imports: [NgpFormControl, ReactiveFormsModule],
          componentProperties: { formControl },
        },
      );
      const control = getByTestId('control');
      expect(control).toHaveAttribute('data-invalid');
      expect(control).not.toHaveAttribute('aria-invalid');
    });

    it('should toggle aria-invalid as validity changes once touched', async () => {
      const formControl = new FormControl('', [Validators.required]);
      const { getByTestId, fixture } = await render(
        `<input ngpFormControl data-testid="control" [formControl]="formControl" />`,
        {
          imports: [NgpFormControl, ReactiveFormsModule],
          componentProperties: { formControl },
        },
      );
      const control = getByTestId('control');

      formControl.markAsTouched();
      fixture.detectChanges();
      await fixture.whenStable();
      expect(control).toHaveAttribute('aria-invalid', 'true');

      formControl.setValue('now valid');
      fixture.detectChanges();
      await fixture.whenStable();
      expect(control).not.toHaveAttribute('aria-invalid');

      formControl.setValue('');
      fixture.detectChanges();
      await fixture.whenStable();
      expect(control).toHaveAttribute('aria-invalid', 'true');
    });
  });

  describe('server rendering', () => {
    afterEach(() => vi.unstubAllGlobals());

    function renderOnServer(template: string) {
      vi.stubGlobal('ngServerMode', true);
      return render(template, {
        imports: [NgpFormField, NgpLabel, NgpDescription, NgpFormControl],
        providers: [{ provide: PLATFORM_ID, useValue: 'server' }],
      });
    }

    it('should name and describe a control by the label and the description', async () => {
      const { getByRole } = await renderOnServer(
        `<div ngpFormField>
          <label id="name-label" ngpLabel>Name</label>
          <div role="combobox" ngpFormControl></div>
          <p id="name-help" ngpDescription>Help</p>
        </div>`,
      );

      expect(getByRole('combobox')).toHaveAttribute('aria-labelledby', 'name-label');
      expect(getByRole('combobox')).toHaveAttribute('aria-describedby', 'name-help');
    });

    it("should add the label and the description to the control's own bound ids", async () => {
      const { getByRole } = await renderOnServer(
        `<div ngpFormField>
          <label id="name-label" ngpLabel>Name</label>
          <div
            role="combobox"
            ngpFormControl
            [attr.aria-labelledby]="'heading'"
            [attr.aria-describedby]="'hint'"
          ></div>
          <p id="name-help" ngpDescription>Help</p>
        </div>`,
      );

      expect(getByRole('combobox')).toHaveAttribute('aria-labelledby', 'heading name-label');
      expect(getByRole('combobox')).toHaveAttribute('aria-describedby', 'hint name-help');
    });

    it('should replace the ids the server recorded with its own when created in the browser', async () => {
      const server = await renderOnServer(
        `<div ngpFormField>
          <label id="server-label" ngpLabel>Name</label>
          <div role="combobox" ngpFormControl aria-labelledby="heading"></div>
          <p id="server-help" ngpDescription>Help</p>
        </div>`,
      );
      const serverControl = server.getByRole('combobox').outerHTML;
      expect(serverControl).toContain('aria-labelledby="heading server-label"');
      expect(serverControl).toContain('aria-describedby="server-help"');
      TestBed.resetTestingModule();
      vi.unstubAllGlobals();

      // the element as the server sent it, with the directive's selector back in its casing
      const { getByRole } = await render(
        `<div ngpFormField>
          <label id="browser-label" ngpLabel>Name</label>
          ${serverControl.replace('ngpformcontrol', 'ngpFormControl')}
          <p id="browser-help" ngpDescription>Help</p>
        </div>`,
        { imports: [NgpFormField, NgpLabel, NgpDescription, NgpFormControl] },
      );

      expect(getByRole('combobox')).toHaveAttribute('aria-labelledby', 'heading browser-label');
      expect(getByRole('combobox')).toHaveAttribute('aria-describedby', 'browser-help');
      expect(getByRole('combobox').outerHTML).not.toContain('server-');
    });
  });
});
