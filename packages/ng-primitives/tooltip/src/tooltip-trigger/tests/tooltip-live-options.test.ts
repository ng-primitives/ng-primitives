import { signal } from '@angular/core';
import { fireEvent, render, waitFor } from '@testing-library/angular';
import { NgpOffset } from 'ng-primitives/portal';
import { NgpTooltip, NgpTooltipTrigger } from 'ng-primitives/tooltip';
import { describe, expect, it } from 'vitest';

const tooltip = () => document.querySelector('[ngpTooltip]');

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function renderTooltip() {
  const offset = signal<NgpOffset>(4);
  const showDelay = signal(0);
  const hideDelay = signal(0);
  const { fixture, getByRole } = await render(
    `
      <button
        [ngpTooltipTrigger]="content"
        [ngpTooltipTriggerOffset]="offset()"
        [ngpTooltipTriggerShowDelay]="showDelay()"
        [ngpTooltipTriggerHideDelay]="hideDelay()"
        ngpTooltipTriggerPlacement="bottom"
        ngpTooltipTriggerCooldown="0"
      >
        Trigger
      </button>

      <ng-template #content>
        <div ngpTooltip style="position: fixed">Tooltip content</div>
      </ng-template>
    `,
    {
      imports: [NgpTooltipTrigger, NgpTooltip],
      componentProperties: { offset, showDelay, hideDelay },
    },
  );
  const trigger = getByRole('button');

  const open = async () => {
    fireEvent.mouseEnter(trigger);
    await waitFor(() => expect(tooltip()).toBeInTheDocument());
  };
  const close = async () => {
    fireEvent.mouseLeave(trigger);
    await waitFor(() => expect(tooltip()).not.toBeInTheDocument());
  };
  /** The distance between the trigger and the tooltip below it. */
  const gap = () =>
    (tooltip()?.getBoundingClientRect().top ?? NaN) - trigger.getBoundingClientRect().bottom;

  return {
    trigger,
    offset,
    showDelay,
    hideDelay,
    open,
    close,
    gap,
    detectChanges: () => fixture.detectChanges(),
  };
}

describe('NgpTooltipTrigger options changed after the first open', () => {
  it('uses the new show delay', async () => {
    const { trigger, showDelay, open, close, detectChanges } = await renderTooltip();
    await open();
    await close();

    showDelay.set(500);
    detectChanges();
    fireEvent.mouseEnter(trigger);

    await wait(200);
    expect(tooltip()).not.toBeInTheDocument();
    await waitFor(() => expect(tooltip()).toBeInTheDocument());
  });

  it('uses the new hide delay, also when it changes while the tooltip is open', async () => {
    const { trigger, hideDelay, open, detectChanges } = await renderTooltip();
    await open();

    hideDelay.set(500);
    detectChanges();
    fireEvent.mouseLeave(trigger);

    await wait(200);
    expect(tooltip()).toBeInTheDocument();
    await waitFor(() => expect(tooltip()).not.toBeInTheDocument());
  });

  it('uses the new offset the next time it opens', async () => {
    const { offset, open, close, gap, detectChanges } = await renderTooltip();
    await open();
    await waitFor(() => expect(gap()).toBeCloseTo(4, 0));
    await close();

    offset.set(40);
    detectChanges();
    await open();

    await waitFor(() => expect(gap()).toBeCloseTo(40, 0));
  });

  it('moves an open tooltip to the new offset', async () => {
    const { offset, open, gap, detectChanges } = await renderTooltip();
    await open();
    await waitFor(() => expect(gap()).toBeCloseTo(4, 0));

    // Let the positioning that follows the open settle, so only the changed offset can move it.
    await wait(500);
    offset.set({ mainAxis: 40 });
    detectChanges();

    await waitFor(() => expect(gap()).toBeCloseTo(40, 0));
  });
});
