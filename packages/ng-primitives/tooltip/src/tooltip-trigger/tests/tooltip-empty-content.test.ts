import { Component, Directive, signal, TemplateRef } from '@angular/core';
import { fireEvent, render, waitFor } from '@testing-library/angular';
import {
  NgpTooltip,
  NgpTooltipTrigger,
  ngpTooltipTrigger,
  provideTooltipTriggerState,
} from 'ng-primitives/tooltip';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const tooltip = () => document.querySelector('[ngpTooltip]');

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

@Component({
  template: `
    <button
      [ngpTooltipTrigger]="enabled() ? content : empty()"
      [ngpTooltipTriggerUseTextContent]="useTextContent()"
      ngpTooltipTriggerShowDelay="0"
      aria-label="Trigger"
    ></button>

    <ng-template #content>
      <div ngpTooltip>Tooltip content</div>
    </ng-template>
  `,
  imports: [NgpTooltipTrigger, NgpTooltip],
})
class OptionalTooltipComponent {
  readonly enabled = signal(false);
  readonly empty = signal<null | undefined>(null);
  readonly useTextContent = signal(false);
}

/** A wrapper that builds its trigger from the state function, with a text that can be empty. */
@Directive({
  selector: '[wrappedTooltip]',
  providers: [provideTooltipTriggerState({ inherit: false })],
})
class WrappedTooltipDirective {
  protected readonly state = ngpTooltipTrigger({
    tooltip: signal<TemplateRef<never> | null>(null),
    useTextContent: signal(false),
  });
}

describe('NgpTooltipTrigger without content', () => {
  const error = vi.spyOn(console, 'error');
  const warn = vi.spyOn(console, 'warn');

  beforeEach(() => {
    error.mockReset();
    warn.mockReset();
  });

  afterEach(() => {
    error.mockReset();
    warn.mockReset();
  });

  it.each([true, false])(
    'stays closed and silent for a tooltip set to null (useTextContent: %s)',
    async useTextContent => {
      const { fixture, getByRole } = await render(OptionalTooltipComponent);
      fixture.componentInstance.useTextContent.set(useTextContent);
      fixture.detectChanges();

      fireEvent.mouseEnter(getByRole('button'));

      await wait(100);
      expect(tooltip()).not.toBeInTheDocument();
      expect(error).not.toHaveBeenCalled();
      expect(warn).not.toHaveBeenCalled();
    },
  );

  it('stays silent for a wrapper that passes null to the state', async () => {
    const { getByRole } = await render(`<button wrappedTooltip>Trigger</button>`, {
      imports: [WrappedTooltipDirective],
    });

    fireEvent.mouseEnter(getByRole('button'));

    expect(error).not.toHaveBeenCalled();
  });

  it('opens once the tooltip is no longer null', async () => {
    const { fixture, getByRole } = await render(OptionalTooltipComponent);
    fireEvent.mouseEnter(getByRole('button'));
    fireEvent.mouseLeave(getByRole('button'));

    fixture.componentInstance.enabled.set(true);
    fixture.detectChanges();
    fireEvent.mouseEnter(getByRole('button'));

    await waitFor(() => expect(tooltip()).toBeInTheDocument());
  });

  it('still reports a tooltip that is undefined, as a template that was not found is', async () => {
    const { fixture, getByRole } = await render(OptionalTooltipComponent);
    fixture.componentInstance.empty.set(undefined);
    fixture.detectChanges();

    fireEvent.mouseEnter(getByRole('button'));

    expect(error).toHaveBeenCalledWith(expect.stringContaining('Tooltip must be a string'));
  });
});
