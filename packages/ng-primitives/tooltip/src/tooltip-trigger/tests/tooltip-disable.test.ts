import { signal } from '@angular/core';
import { fireEvent, render, screen, waitFor } from '@testing-library/angular';
import { NgpTooltip, NgpTooltipTrigger } from 'ng-primitives/tooltip';
import { describe, expect, it } from 'vitest';

const tooltip = () => document.querySelector('[ngpTooltip]');

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function renderTooltip({ showDelay = 0, hideDelay = 0 } = {}) {
  const disabled = signal(false);
  const { fixture, getByRole } = await render(
    `
      <button
        [ngpTooltipTrigger]="content"
        [ngpTooltipTriggerDisabled]="disabled()"
        [ngpTooltipTriggerShowDelay]="showDelay"
        [ngpTooltipTriggerHideDelay]="hideDelay"
        ngpTooltipTriggerHoverableContent
      >
        Trigger
      </button>

      <ng-template #content>
        <div ngpTooltip>Tooltip content</div>
      </ng-template>
    `,
    {
      imports: [NgpTooltipTrigger, NgpTooltip],
      componentProperties: { disabled, showDelay, hideDelay },
    },
  );

  return {
    trigger: getByRole('button'),
    directive: fixture.debugElement.children[0].injector.get(NgpTooltipTrigger),
    setDisabled: (isDisabled: boolean) => {
      disabled.set(isDisabled);
      fixture.detectChanges();
    },
  };
}

describe('NgpTooltipTrigger disabled while in use', () => {
  it('closes an open tooltip at once, without waiting for the hide delay', async () => {
    const { trigger, setDisabled } = await renderTooltip({ hideDelay: 5000 });
    fireEvent.mouseEnter(trigger);
    await waitFor(() => expect(tooltip()).toBeInTheDocument());

    setDisabled(true);

    await waitFor(() => expect(tooltip()).not.toBeInTheDocument());
    expect(trigger).not.toHaveAttribute('aria-describedby');
  });

  it('cancels a tooltip that is still waiting for the show delay', async () => {
    const { trigger, setDisabled } = await renderTooltip({ showDelay: 100 });
    fireEvent.mouseEnter(trigger);

    setDisabled(true);

    await wait(250);
    expect(tooltip()).not.toBeInTheDocument();
  });

  it('forgets the pointer, so a later tooltip still closes when the pointer leaves its content', async () => {
    const { trigger, directive, setDisabled } = await renderTooltip();
    fireEvent.mouseEnter(trigger);
    await waitFor(() => expect(tooltip()).toBeInTheDocument());

    setDisabled(true);
    fireEvent.mouseLeave(trigger);
    await waitFor(() => expect(tooltip()).not.toBeInTheDocument());
    setDisabled(false);

    directive.show();
    const content = await screen.findByRole('tooltip');
    fireEvent.mouseEnter(content);
    fireEvent.mouseLeave(content);

    await waitFor(() => expect(tooltip()).not.toBeInTheDocument());
  });

  it('closes a tooltip that was shown programmatically before', async () => {
    const { directive, setDisabled } = await renderTooltip();
    directive.show();
    await waitFor(() => expect(tooltip()).toBeInTheDocument());

    setDisabled(true);

    await waitFor(() => expect(tooltip()).not.toBeInTheDocument());
  });

  it('keeps a tooltip that is shown programmatically while disabled', async () => {
    const { directive, setDisabled } = await renderTooltip();
    setDisabled(true);

    directive.show();

    await waitFor(() => expect(tooltip()).toBeInTheDocument());
    await wait(100);
    expect(tooltip()).toBeInTheDocument();
  });
});
