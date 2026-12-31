import { Component, ViewEncapsulation } from '@angular/core';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { fireEvent, render, screen } from '@testing-library/angular';
import { userEvent } from '@testing-library/user-event';
import { NgpTagInput } from 'ng-primitives/tag-input';
import { describe, expect, it, vi } from 'vitest';
import { TagInputFixture } from './tag-input-forms.fixture';

function tags(container: Element): string[] {
  return Array.from(container.querySelectorAll<HTMLElement>('[ngpTagInputItem]')).map(
    item => item.dataset['tag'] ?? '',
  );
}

describe('TagInput (reusable component) — template-driven forms', () => {
  it('reflects the initial [(ngModel)] value', async () => {
    const { container, fixture } = await render(
      `<app-tag-input [(ngModel)]="value"></app-tag-input>`,
      {
        imports: [TagInputFixture, FormsModule],
        componentProperties: { value: ['a', 'b'] },
      },
    );

    await fixture.whenStable();
    expect(tags(container)).toEqual(['a', 'b']);
  });

  it('binds with [(ngModel)] two-way when a tag is added', async () => {
    const ngModelChange = vi.fn();
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    try {
      const { container, fixture, rerender } = await render(
        `<app-tag-input [(ngModel)]="value" (ngModelChange)="ngModelChange($event)"></app-tag-input>`,
        {
          imports: [TagInputFixture, FormsModule],
          componentProperties: { value: ['a'], ngModelChange },
        },
      );

      await fixture.whenStable();
      await userEvent.setup().type(screen.getByRole('textbox'), 'b{Enter}');
      await fixture.whenStable();

      expect(tags(container)).toEqual(['a', 'b']);
      expect(ngModelChange).toHaveBeenCalledTimes(1);
      expect(ngModelChange).toHaveBeenLastCalledWith(['a', 'b']);

      // writing a new value from the model must not re-emit through onChange
      await rerender({ componentProperties: { value: ['c'], ngModelChange } });
      await fixture.whenStable();
      expect(tags(container)).toEqual(['c']);
      expect(ngModelChange).toHaveBeenCalledTimes(1);
      expect(consoleError).not.toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
    }
  });
});

describe('TagInput (reusable component) — reactive forms', () => {
  async function renderControl(formControl: FormControl<string[] | null>) {
    const view = await render(
      `<button>outside</button><app-tag-input [formControl]="formControl"></app-tag-input>`,
      {
        imports: [TagInputFixture, ReactiveFormsModule],
        componentProperties: { formControl },
      },
    );
    await view.fixture.whenStable();

    return {
      ...view,
      field: screen.getByRole('textbox') as HTMLInputElement,
      removeButton: (tag: string) =>
        view.container.querySelector<HTMLElement>(`[data-tag="${tag}"] button`) as HTMLElement,
    };
  }

  it('reflects the initial form control value', async () => {
    const formControl = new FormControl(['a', 'b']);
    const { container } = await renderControl(formControl);

    expect(tags(container)).toEqual(['a', 'b']);
    expect(formControl.value).toEqual(['a', 'b']);
  });

  it('updates the form control when a tag is added or removed, and the DOM on setValue', async () => {
    const formControl = new FormControl(['a']);
    const { container, field, removeButton, fixture } = await renderControl(formControl);

    await userEvent.setup().type(field, 'b,');
    await fixture.whenStable();
    expect(formControl.value).toEqual(['a', 'b']);
    expect(tags(container)).toEqual(['a', 'b']);

    fireEvent.click(removeButton('a'));
    await fixture.whenStable();
    expect(formControl.value).toEqual(['b']);

    formControl.setValue(['x', 'y']);
    await fixture.whenStable();
    expect(tags(container)).toEqual(['x', 'y']);
  });

  it('reflects the disabled state from the form control', async () => {
    const formControl = new FormControl(['a']);
    const { field, removeButton, fixture } = await renderControl(formControl);

    expect(field).not.toBeDisabled();

    formControl.disable();
    await fixture.whenStable();

    expect(field).toBeDisabled();
    expect(removeButton('a')).toBeDisabled();

    formControl.enable();
    await fixture.whenStable();

    expect(field).not.toBeDisabled();
  });

  it('lets Shift+Tab reach a tag once a control that started disabled is enabled', async () => {
    const formControl = new FormControl({ value: ['a', 'b'], disabled: true });
    const { container, field, fixture } = await renderControl(formControl);

    formControl.enable();
    fixture.detectChanges();
    await fixture.whenStable();

    field.focus();
    await userEvent.setup().tab({ shift: true });

    expect(container.querySelector('[data-tag="a"]')).toHaveFocus();
  });

  it('ends on the tags shown when the value-change handler adds a tag', async () => {
    const formControl = new FormControl(['a']);
    const received: (string[] | null)[] = [];
    formControl.valueChanges.subscribe(value => received.push(value));

    const { container, fixture } = await render(
      `<app-tag-input [formControl]="formControl" (valueChange)="onChange($event)"></app-tag-input>`,
      {
        imports: [TagInputFixture, ReactiveFormsModule],
        componentProperties: {
          formControl,
          onChange: (value: string[]) => value.at(-1) === 'b' && tagInput().add('x'),
        },
      },
    );
    const tagInput = () =>
      fixture.debugElement.query(By.directive(TagInputFixture)).injector.get(NgpTagInput);
    await fixture.whenStable();

    await userEvent.setup().type(screen.getByRole('textbox'), 'b{Enter}');
    await fixture.whenStable();

    expect(tags(container)).toEqual(['a', 'b', 'x']);
    expect(received).toEqual([
      ['a', 'b'],
      ['a', 'b', 'x'],
    ]);
    expect(formControl.value).toEqual(['a', 'b', 'x']);
  });

  it('ends on the value the form writes while a change of the value-change handler waits', async () => {
    const formControl = new FormControl<string[]>([]);
    formControl.valueChanges.subscribe(value => value?.length === 1 && formControl.reset([]));

    const { container, fixture } = await render(
      `<app-tag-input [formControl]="formControl" (valueChange)="onChange($event)"></app-tag-input>`,
      {
        imports: [TagInputFixture, ReactiveFormsModule],
        componentProperties: {
          formControl,
          onChange: (value: string[]) => value.length === 1 && tagInput().add('b'),
        },
      },
    );
    const tagInput = () =>
      fixture.debugElement.query(By.directive(TagInputFixture)).injector.get(NgpTagInput);
    await fixture.whenStable();

    await userEvent.setup().type(screen.getByRole('textbox'), 'a{Enter}');
    await fixture.whenStable();

    expect(tags(container)).toEqual([]);
    expect(formControl.value).toEqual([]);
  });

  it('names the grid of tags with the aria-label given on the component', async () => {
    await render(
      `<app-tag-input aria-label="Skills" [formControl]="formControl"></app-tag-input>`,
      {
        imports: [TagInputFixture, ReactiveFormsModule],
        componentProperties: { formControl: new FormControl(['a']) },
      },
    );

    expect(screen.getByRole('grid', { name: 'Skills' })).toBeInTheDocument();
  });

  it('names the field with the aria-label given on the component', async () => {
    const { container } = await render(
      `<app-tag-input aria-label="Skills" [formControl]="formControl"></app-tag-input>`,
      {
        imports: [TagInputFixture, ReactiveFormsModule],
        componentProperties: { formControl: new FormControl(['a']) },
      },
    );

    expect(screen.getByRole('textbox', { name: 'Skills' })).toBeInTheDocument();
    expect(container.querySelector('app-tag-input')).not.toHaveAttribute('aria-label');
  });

  it('leaves the field without an aria-label when the component has none', async () => {
    const { field } = await renderControl(new FormControl(['a']));

    expect(field).not.toHaveAttribute('aria-label');
  });

  it('marks the control as touched when focus leaves', async () => {
    const formControl = new FormControl<string[]>([]);
    const { field, fixture } = await renderControl(formControl);

    expect(formControl.touched).toBe(false);

    fireEvent.focusOut(field);
    await fixture.whenStable();

    expect(formControl.touched).toBe(true);
  });

  it('clears the tags when the control is reset', async () => {
    const formControl = new FormControl<string[] | null>(['a']);
    const { container, fixture } = await renderControl(formControl);

    formControl.reset();
    await fixture.whenStable();

    expect(formControl.value).toBeNull();
    expect(tags(container)).toEqual([]);
  });

  it('does not loop writeValue back through onChange', async () => {
    const formControl = new FormControl(['a']);
    const { fixture } = await renderControl(formControl);

    const spy = vi.fn();
    formControl.valueChanges.subscribe(spy);

    formControl.setValue(['b']);
    await fixture.whenStable();

    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith(['b']);
  });

  describe('with updateOn: blur', () => {
    it('holds a tag added by keyboard until focus leaves', async () => {
      const formControl = new FormControl(['a'], { updateOn: 'blur' });
      const { field, fixture } = await renderControl(formControl);
      const user = userEvent.setup();

      await user.type(field, 'b{Enter}');
      await fixture.whenStable();
      expect(formControl.value).toEqual(['a']);

      await user.click(screen.getByText('outside'));
      await fixture.whenStable();
      expect(formControl.value).toEqual(['a', 'b']);
    });

    it('takes a tag removed with the mouse while focus is elsewhere', async () => {
      const formControl = new FormControl(['a', 'b'], { updateOn: 'blur' });
      const { removeButton, fixture } = await renderControl(formControl);
      const outside = screen.getByText('outside');
      outside.focus();

      // the remove button prevents the press from moving focus, so no blur follows
      fireEvent.mouseDown(removeButton('a'));
      fireEvent.click(removeButton('a'));
      await fixture.whenStable();

      expect(outside).toHaveFocus();
      expect(formControl.value).toEqual(['b']);
      expect(formControl.touched).toBe(true);
    });
  });
});

describe('TagInput (reusable component) — a press on the box', () => {
  async function renderBox() {
    const formControl = new FormControl(['a', 'b']);
    const view = await render(
      `<button>outside</button><app-tag-input [formControl]="formControl"></app-tag-input>`,
      {
        imports: [TagInputFixture, ReactiveFormsModule],
        componentProperties: { formControl },
      },
    );
    await view.fixture.whenStable();

    return {
      ...view,
      formControl,
      user: userEvent.setup(),
      box: view.container.querySelector<HTMLElement>('app-tag-input')!,
      field: screen.getByRole('textbox') as HTMLInputElement,
      tag: (tag: string) => view.container.querySelector<HTMLElement>(`[data-tag="${tag}"]`)!,
    };
  }

  it('keeps the field focused and the control untouched when the field has focus', async () => {
    const { box, field, formControl, user } = await renderBox();
    const blur = vi.fn();
    field.addEventListener('blur', blur);
    field.focus();

    await user.click(box);

    expect(blur).not.toHaveBeenCalled();
    expect(field).toHaveFocus();
    expect(formControl.touched).toBe(false);
  });

  it('focuses the field when focus is elsewhere', async () => {
    const { box, field, user } = await renderBox();
    screen.getByText('outside').focus();

    await user.click(box);

    expect(field).toHaveFocus();
  });

  it('focuses a tag that is pressed', async () => {
    const { tag, user } = await renderBox();

    await user.click(tag('a'));

    expect(tag('a')).toHaveFocus();
  });

  it('removes a tag by its button and leaves focus where it was', async () => {
    const { container, field, fixture, tag, user } = await renderBox();
    field.focus();

    await user.click(tag('a').querySelector('button')!);
    await fixture.whenStable();

    expect(tags(container)).toEqual(['b']);
    expect(field).toHaveFocus();
  });

  it('leaves a press on the field to the browser, which places the caret', async () => {
    const { field, user } = await renderBox();
    const prevented: boolean[] = [];
    document.addEventListener('mousedown', event => prevented.push(event.defaultPrevented), {
      once: true,
    });

    await user.click(field);

    expect(prevented).toEqual([false]);
    expect(field).toHaveFocus();
  });
});

describe('TagInput (reusable component) — touched', () => {
  async function renderControl(formControl: FormControl<string[] | null>) {
    const view = await render(
      `<app-tag-input [formControl]="formControl"></app-tag-input><button>after</button>`,
      {
        imports: [TagInputFixture, ReactiveFormsModule],
        componentProperties: { formControl },
      },
    );
    await view.fixture.whenStable();

    return {
      ...view,
      user: userEvent.setup(),
      field: screen.getByRole('textbox') as HTMLInputElement,
      tag: (tag: string) => view.container.querySelector<HTMLElement>(`[data-tag="${tag}"]`)!,
    };
  }

  it('stays untouched when a press moves focus from the field to a tag', async () => {
    const formControl = new FormControl(['a', 'b']);
    const { field, tag, user } = await renderControl(formControl);
    field.focus();

    await user.click(tag('a'));

    expect(tag('a')).toHaveFocus();
    expect(formControl.touched).toBe(false);
  });

  it('stays untouched when Backspace moves focus from the field to the last tag', async () => {
    const formControl = new FormControl(['a', 'b']);
    const { field, tag, user } = await renderControl(formControl);
    field.focus();

    await user.keyboard('{Backspace}');

    expect(tag('b')).toHaveFocus();
    expect(formControl.touched).toBe(false);
  });

  it('holds a value that updates on blur while focus moves inside, and commits it when focus leaves', async () => {
    const formControl = new FormControl(['a'], { updateOn: 'blur' });
    const { field, tag, fixture, user } = await renderControl(formControl);

    await user.type(field, 'b{Enter}');
    await fixture.whenStable();
    await user.keyboard('{ArrowLeft}');

    expect(tag('b')).toHaveFocus();
    expect(formControl.value).toEqual(['a']);
    expect(formControl.touched).toBe(false);

    // from the tag to the field, and from the field out of the control
    await user.tab();
    expect(field).toHaveFocus();
    expect(formControl.value).toEqual(['a']);

    await user.tab();
    expect(screen.getByText('after')).toHaveFocus();
    expect(formControl.value).toEqual(['a', 'b']);
    expect(formControl.touched).toBe(true);
  });

  it('stays untouched and holds the value when Delete removes a focused tag that another takes the place of', async () => {
    const formControl = new FormControl(['a', 'b'], { updateOn: 'blur' });
    const { container, tag, fixture, user } = await renderControl(formControl);
    tag('a').focus();

    await user.keyboard('{Delete}');
    await fixture.whenStable();

    expect(tags(container)).toEqual(['b']);
    expect(formControl.value).toEqual(['a', 'b']);
    expect(formControl.touched).toBe(false);
  });

  it('stays untouched when Delete removes the focused last tag', async () => {
    const formControl = new FormControl(['a', 'b', 'c']);
    const { tag, fixture, user } = await renderControl(formControl);
    tag('c').focus();

    await user.keyboard('{Delete}');
    await fixture.whenStable();

    expect(formControl.value).toEqual(['a', 'b']);
    expect(tag('b')).toHaveFocus();
    expect(formControl.touched).toBe(false);
  });

  it('stays untouched when the mouse removes a tag before the focused last tag', async () => {
    const formControl = new FormControl(['a', 'b', 'c']);
    const { tag, fixture, user } = await renderControl(formControl);
    tag('c').focus();

    await user.click(tag('a').querySelector('button')!);
    await fixture.whenStable();

    expect(formControl.value).toEqual(['b', 'c']);
    expect(tag('c')).toHaveFocus();
    expect(formControl.touched).toBe(false);
  });

  it('stays untouched when Delete removes the only tag', async () => {
    const formControl = new FormControl(['a']);
    const { field, tag, fixture, user } = await renderControl(formControl);
    tag('a').focus();

    await user.keyboard('{Delete}');
    await fixture.whenStable();

    expect(formControl.value).toEqual([]);
    expect(field).toHaveFocus();
    expect(formControl.touched).toBe(false);
  });

  it('holds a value that updates on blur when Delete removes the focused last tag', async () => {
    const formControl = new FormControl(['a', 'b'], { updateOn: 'blur' });
    const { container, tag, fixture, user } = await renderControl(formControl);
    tag('b').focus();

    await user.keyboard('{Delete}');
    await fixture.whenStable();

    expect(tags(container)).toEqual(['a']);
    expect(formControl.value).toEqual(['a', 'b']);
    expect(formControl.touched).toBe(false);

    // from the tag to the field, and from the field out of the control
    await user.tab();
    await user.tab();

    expect(formControl.value).toEqual(['a']);
    expect(formControl.touched).toBe(true);
  });

  it('is touched at once when the field loses focus to nothing', async () => {
    const formControl = new FormControl(['a']);
    const { field } = await renderControl(formControl);
    field.focus();

    field.blur();

    expect(formControl.touched).toBe(true);
  });

  it('is touched when a tag loses focus to nothing', async () => {
    const formControl = new FormControl(['a']);
    const { tag, fixture } = await renderControl(formControl);
    tag('a').focus();

    tag('a').blur();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(formControl.touched).toBe(true);
  });

  it('is touched when the window loses focus while a tag has focus', async () => {
    const formControl = new FormControl(['a', 'b']);
    const { tag, fixture } = await renderControl(formControl);
    const hasFocus = vi.spyOn(document, 'hasFocus').mockReturnValue(false);

    try {
      tag('b').focus();
      // the events of a switch to another window: the tag stays the active element
      tag('b').dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }));
      fixture.detectChanges();
      await fixture.whenStable();

      expect(tag('b')).toHaveFocus();
      expect(formControl.touched).toBe(true);
    } finally {
      hasFocus.mockRestore();
    }
  });

  it('raises no error when it is destroyed while a tag has focus', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    try {
      const { tag, fixture } = await renderControl(new FormControl(['a']));
      tag('a').focus();

      fixture.destroy();

      expect(consoleError).not.toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
    }
  });

  it('stays untouched when a tag is typed inside a shadow root', async () => {
    @Component({
      selector: 'app-shadow-form',
      imports: [TagInputFixture, ReactiveFormsModule],
      encapsulation: ViewEncapsulation.ShadowDom,
      template: `
        <app-tag-input [formControl]="formControl" />
      `,
    })
    class ShadowForm {
      readonly formControl = new FormControl(['a']);
    }

    const { fixture } = await render(ShadowForm);
    const shadowRoot = (fixture.nativeElement as HTMLElement).shadowRoot as ShadowRoot;
    const field = shadowRoot.querySelector('input') as HTMLInputElement;
    await fixture.whenStable();

    // document.activeElement is the shadow host here, not the field
    field.focus();
    field.value = 'b';
    fireEvent.keyDown(field, { key: 'Enter' });
    await fixture.whenStable();

    expect(fixture.componentInstance.formControl.value).toEqual(['a', 'b']);
    expect(fixture.componentInstance.formControl.touched).toBe(false);
  });
});
