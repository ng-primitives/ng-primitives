import { Component, signal } from '@angular/core';
import { FormField as SignalFormField, disabled, form, minLength } from '@angular/forms/signals';
import { fireEvent, render, screen } from '@testing-library/angular';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { TagInputFixture } from './tag-input-forms.fixture';

/** Read when the host is constructed, so a test can choose the field's starting value. */
let initialValue: string[] = [];

@Component({
  imports: [TagInputFixture, SignalFormField],
  template: `
    <app-tag-input [formField]="f.tags" />
  `,
})
class Host {
  readonly isDisabled = signal(false);
  readonly model = signal({ tags: initialValue });
  readonly f = form(this.model, path => {
    disabled(path.tags, () => this.isDisabled());
    // `required` treats only ''/false/null as empty, so an empty array needs minLength.
    minLength(path.tags, 1);
  });
}

async function renderHost(tags: string[] = []) {
  initialValue = tags;
  const view = await render(Host);
  await view.fixture.whenStable();

  return {
    ...view,
    host: view.fixture.componentInstance,
    field: screen.getByRole('textbox') as HTMLInputElement,
    tags: () =>
      Array.from(view.container.querySelectorAll<HTMLElement>('[ngpTagInputItem]')).map(
        item => item.dataset['tag'],
      ),
  };
}

describe('TagInput (reusable component) — signal forms', () => {
  it('reflects the initial field value', async () => {
    const { tags, host } = await renderHost(['a']);

    expect(tags()).toEqual(['a']);
    expect(host.f.tags().value()).toEqual(['a']);
  });

  it('updates the model when a tag is added', async () => {
    const { field, tags, host, fixture } = await renderHost(['a']);

    await userEvent.setup().type(field, 'b{Enter}');
    await fixture.whenStable();

    expect(host.model().tags).toEqual(['a', 'b']);
    expect(tags()).toEqual(['a', 'b']);
  });

  it('reflects the DOM when the model value is set', async () => {
    const { tags, host, fixture } = await renderHost(['a']);

    host.model.set({ tags: ['x', 'y'] });
    await fixture.whenStable();

    expect(tags()).toEqual(['x', 'y']);
  });

  it('reflects the disabled state from the field and adds nothing while disabled', async () => {
    const { field, host, fixture } = await renderHost(['a']);

    host.isDisabled.set(true);
    await fixture.whenStable();

    expect(field).toBeDisabled();

    field.value = 'b';
    fireEvent.keyDown(field, { key: 'Enter' });
    await fixture.whenStable();

    expect(host.model().tags).toEqual(['a']);
  });

  it('marks the field as touched on focusout', async () => {
    const { field, host, fixture } = await renderHost();

    expect(host.f.tags().touched()).toBe(false);

    fireEvent.focusOut(field);
    await fixture.whenStable();

    expect(host.f.tags().touched()).toBe(true);
  });

  it('reports validation errors from the field', async () => {
    const { field, host, fixture } = await renderHost();

    expect(host.f.tags().invalid()).toBe(true);
    expect(host.f.tags().errors()[0].kind).toBe('minLength');

    await userEvent.setup().type(field, 'a{Enter}');
    await fixture.whenStable();

    expect(host.f.tags().valid()).toBe(true);
  });
});
