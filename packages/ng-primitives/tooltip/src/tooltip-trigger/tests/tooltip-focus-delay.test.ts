import { signal } from '@angular/core';
import { fireEvent, render, waitFor } from '@testing-library/angular';
import { NgpTooltip, NgpTooltipTrigger } from 'ng-primitives/tooltip';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';

const tooltip = () => document.querySelector('[ngpTooltip]');

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/** Renders a trigger whose show delay is, by default, longer than `waitFor` waits. */
async function renderTooltip({ isDisabled = false, showDelay = 5000 } = {}) {
  const disabled = signal(isDisabled);
  const { fixture, getByRole } = await render(
    `
      <button
        [ngpTooltipTrigger]="content"
        [ngpTooltipTriggerDisabled]="disabled()"
        [ngpTooltipTriggerShowDelay]="showDelay"
      >
        Trigger
      </button>

      <ng-template #content>
        <div ngpTooltip>Tooltip content</div>
      </ng-template>
    `,
    { imports: [NgpTooltipTrigger, NgpTooltip], componentProperties: { disabled, showDelay } },
  );

  return {
    trigger: getByRole('button'),
    directive: fixture.debugElement.children[0].injector.get(NgpTooltipTrigger),
    enable: () => {
      disabled.set(false);
      fixture.detectChanges();
    },
  };
}

describe('NgpTooltipTrigger show delay', () => {
  it('opens at once on keyboard focus', async () => {
    const { trigger } = await renderTooltip();

    await userEvent.keyboard('{Tab}');

    expect(trigger).toHaveFocus();
    await waitFor(() => expect(tooltip()).toBeInTheDocument());
  });

  it('opens at once on programmatic focus, as when a screen reader moves it', async () => {
    const { trigger } = await renderTooltip();

    trigger.focus();

    await waitFor(() => expect(tooltip()).toBeInTheDocument());
  });

  it('opens at once on keyboard focus while a hover is waiting for the delay', async () => {
    const { trigger } = await renderTooltip();
    fireEvent.mouseEnter(trigger);

    await userEvent.keyboard('{Tab}');

    await waitFor(() => expect(tooltip()).toBeInTheDocument());
  });

  it('opens at once when re-enabled under keyboard focus', async () => {
    const { enable } = await renderTooltip({ isDisabled: true });
    await userEvent.keyboard('{Tab}');

    enable();

    await waitFor(() => expect(tooltip()).toBeInTheDocument());
  });

  it('waits for the delay on hover', async () => {
    const { trigger } = await renderTooltip({ showDelay: 300 });

    fireEvent.mouseEnter(trigger);

    await wait(150);
    expect(tooltip()).not.toBeInTheDocument();
    await waitFor(() => expect(tooltip()).toBeInTheDocument());
  });

  it('waits for the delay in show()', async () => {
    const { directive } = await renderTooltip({ showDelay: 300 });

    directive.show();

    await wait(150);
    expect(tooltip()).not.toBeInTheDocument();
    await waitFor(() => expect(tooltip()).toBeInTheDocument());
  });

  it('skips the delay in show(true), also while a hover is waiting for it', async () => {
    const { trigger, directive } = await renderTooltip();
    fireEvent.mouseEnter(trigger);

    directive.show(true);

    await waitFor(() => expect(tooltip()).toBeInTheDocument());
  });
});
