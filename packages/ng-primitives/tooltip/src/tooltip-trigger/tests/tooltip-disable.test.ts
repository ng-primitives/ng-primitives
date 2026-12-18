import { afterNextRender, EnvironmentInjector, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { fireEvent, render, screen, waitFor } from '@testing-library/angular';
import { NgpTooltip, NgpTooltipTrigger, NgpTooltipTriggerStateToken } from 'ng-primitives/tooltip';
import { describe, expect, it } from 'vitest';

const tooltip = () => document.querySelector('[ngpTooltip]');

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function renderTooltip({ showDelay = 0, hideDelay = 0 } = {}) {
  const disabled = signal(false);
  const handler = { click: () => {} };
  const { fixture, getByRole } = await render(
    `
      <button
        [ngpTooltipTrigger]="content"
        [ngpTooltipTriggerDisabled]="disabled()"
        [ngpTooltipTriggerShowDelay]="showDelay"
        [ngpTooltipTriggerHideDelay]="hideDelay"
        ngpTooltipTriggerHoverableContent
        (click)="onClick()"
      >
        Trigger
      </button>

      <ng-template #content>
        <div ngpTooltip>Tooltip content</div>
      </ng-template>
    `,
    {
      imports: [NgpTooltipTrigger, NgpTooltip],
      componentProperties: { disabled, showDelay, hideDelay, onClick: () => handler.click() },
    },
  );
  const injector = fixture.debugElement.children[0].injector;

  return {
    trigger: getByRole('button'),
    directive: injector.get(NgpTooltipTrigger),
    state: injector.get(NgpTooltipTriggerStateToken)(),
    disabled,
    handler,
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

  // A bound `disabled` only arrives at the next change detection, so it cannot tell a `show()`
  // before it in the same handler from one after it. `show()` and then disabling keeps the
  // tooltip open; `setDisabled()` tells them apart.
  describe('together with show()', () => {
    it('opens when a handler disables the trigger and calls show()', async () => {
      const { trigger, directive, disabled, handler } = await renderTooltip();
      handler.click = () => {
        disabled.set(true);
        directive.show();
      };

      fireEvent.click(trigger);

      await wait(250);
      expect(tooltip()).toBeInTheDocument();
    });

    it('keeps an open tooltip when a handler disables the trigger and calls show()', async () => {
      const { trigger, directive, disabled, handler } = await renderTooltip();
      handler.click = () => {
        disabled.set(true);
        directive.show();
      };
      fireEvent.mouseEnter(trigger);
      await waitFor(() => expect(tooltip()).toBeInTheDocument());

      fireEvent.click(trigger);
      expect(disabled()).toBe(true);

      await wait(250);
      expect(tooltip()).toBeInTheDocument();
    });

    it('opens when show() follows setDisabled()', async () => {
      const { directive, state } = await renderTooltip();

      state.setDisabled(true);
      directive.show();

      await wait(250);
      expect(tooltip()).toBeInTheDocument();
    });

    it('stays closed when setDisabled() follows show()', async () => {
      const { directive, state } = await renderTooltip();

      directive.show();
      state.setDisabled(true);

      await wait(250);
      expect(tooltip()).not.toBeInTheDocument();
    });

    it('cancels an earlier show() that is still waiting for the show delay', async () => {
      const { directive, setDisabled } = await renderTooltip({ showDelay: 300 });
      directive.show();
      await wait(50);

      setDisabled(true);

      await wait(500);
      expect(tooltip()).not.toBeInTheDocument();
    });

    it('closes the tooltip the next time the trigger is disabled', async () => {
      const { trigger, directive, disabled, handler, setDisabled } = await renderTooltip();
      handler.click = () => {
        disabled.set(true);
        directive.show();
      };
      fireEvent.click(trigger);
      await waitFor(() => expect(tooltip()).toBeInTheDocument());

      setDisabled(false);
      setDisabled(true);

      await waitFor(() => expect(tooltip()).not.toBeInTheDocument());
    });

    it('closes on a later disable after show() on an open tooltip outside change detection', async () => {
      const { directive, setDisabled } = await renderTooltip();
      directive.show();
      await waitFor(() => expect(tooltip()).toBeInTheDocument());

      directive.show();
      await wait(100);
      setDisabled(true);

      await waitFor(() => expect(tooltip()).not.toBeInTheDocument());
    });

    it('keeps a show() that follows setDisabled() in a render hook that runs before an earlier show() is reset', async () => {
      const { state } = await renderTooltip();
      afterNextRender(
        () => {
          state.setDisabled(true);
          state.show();
        },
        { injector: TestBed.inject(EnvironmentInjector) },
      );
      state.show();

      await waitFor(() => {
        expect(state.disabled()).toBe(true);
        expect(tooltip()).toBeInTheDocument();
      });
      await wait(250);
      expect(tooltip()).toBeInTheDocument();
    });
  });
});
