import { afterNextRender, Component, inject, Injector, signal } from '@angular/core';
import { render } from '@testing-library/angular';
import { describe, expect, it } from 'vitest';
import { overlayOpenBinding } from '../overlay-open-binding';

/** The host's starting state, read when it is created, before its first render. */
let initial: { open?: boolean; defaultOpen?: boolean; hasContent?: boolean } = {};

@Component({ template: '' })
class BindingHost {
  readonly injector = inject(Injector);
  readonly open = signal<boolean | undefined>(initial.open);
  readonly defaultOpen = signal(initial.defaultOpen ?? false);
  readonly hasContent = signal(initial.hasContent ?? true);
  readonly changes: boolean[] = [];
  readonly calls: string[] = [];

  readonly binding = overlayOpenBinding({
    open: this.open,
    defaultOpen: this.defaultOpen,
    hasContent: this.hasContent,
    onOpenChange: open => this.changes.push(open),
    openOverlay: answering => this.calls.push(answering ? 'open:answering' : 'open'),
    closeOverlay: answering => this.calls.push(answering ? 'close:answering' : 'close'),
  });
}

async function setup(state: typeof initial = {}) {
  initial = state;
  const { fixture } = await render(BindingHost);
  const host = fixture.componentInstance;
  await fixture.whenStable();
  return { host, settle: () => (fixture.detectChanges(), fixture.whenStable()) };
}

describe('overlayOpenBinding', () => {
  it('opens and closes with the binding', async () => {
    const { host, settle } = await setup();

    host.open.set(true);
    await settle();
    host.open.set(false);
    await settle();

    expect(host.calls).toEqual(['open', 'close']);
    expect(host.binding.isOpenControlled()).toBe(true);
  });

  it('is not controlled while open is undefined', async () => {
    const { host } = await setup();

    expect(host.binding.isOpenControlled()).toBe(false);
    expect(host.calls).toEqual([]);
  });

  it('applies defaultOpen on the first render that has content, and only once', async () => {
    const { host, settle } = await setup({ defaultOpen: true, hasContent: false });
    expect(host.calls).toEqual([]);

    host.hasContent.set(true);
    await settle();
    host.hasContent.set(false);
    await settle();
    host.hasContent.set(true);
    await settle();

    expect(host.calls).toEqual(['open']);
  });

  it('waits for content before opening for a binding already true', async () => {
    const { host, settle } = await setup({ open: true, hasContent: false });
    expect(host.calls).toEqual([]);

    host.hasContent.set(true);
    await settle();

    expect(host.calls).toEqual(['open']);
  });

  it('declines and reports a change that does not match the binding', async () => {
    const { host } = await setup({ open: false });

    expect(host.binding.requestOpenChange(true)).toBe(false);
    expect(host.binding.requestOpenChange(false)).toBe(true);
    expect(host.changes).toEqual([true]);
  });

  it('lets the open that answers a declined request take its press', async () => {
    const { host, settle } = await setup({ open: false });
    host.calls.length = 0;

    host.binding.requestOpenChange(true);
    host.open.set(true);
    await settle();

    expect(host.calls).toEqual(['open:answering']);
  });

  it('lets the close that answers a declined request take its press', async () => {
    const { host, settle } = await setup({ open: true });
    host.calls.length = 0;

    host.binding.requestOpenChange(false);
    host.open.set(false);
    await settle();

    expect(host.calls).toEqual(['close:answering']);
  });

  it('lets a declined close lapse when the binding does not answer it in the next render', async () => {
    const { host, settle } = await setup({ open: true });
    host.calls.length = 0;

    host.binding.requestOpenChange(false);
    await settle();
    host.open.set(false);
    await settle();

    expect(host.calls).toEqual(['close']);
  });

  it('lets a declined request lapse when the binding does not answer it in the next render', async () => {
    const { host, settle } = await setup({ open: false });
    host.calls.length = 0;

    host.binding.requestOpenChange(true);
    await settle();
    host.open.set(true);
    await settle();

    expect(host.calls).toEqual(['open']);
  });

  it('keeps a request made during the render in which an earlier one lapses', async () => {
    const { host, settle } = await setup({ open: false });
    host.calls.length = 0;

    host.binding.requestOpenChange(true);
    afterNextRender(
      () => {
        host.binding.requestOpenChange(true);
        host.open.set(true);
      },
      { injector: host.injector },
    );
    await settle();

    expect(host.calls).toEqual(['open:answering']);
  });

  it('reports every change while unbound, and only closes while bound', async () => {
    const { host, settle } = await setup();

    host.binding.announce(true);
    host.binding.announce(false);
    host.open.set(true);
    await settle();
    host.binding.announce(true);
    host.binding.announce(false);

    expect(host.changes).toEqual([true, false, false]);
  });
});
