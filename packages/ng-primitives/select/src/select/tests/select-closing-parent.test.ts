import { Component, viewChild } from '@angular/core';
import { fireEvent, render, screen, waitFor } from '@testing-library/angular';
import { NgpPopover, NgpPopoverTrigger } from 'ng-primitives/popover';
import { describe, expect, it, onTestFinished } from 'vitest';
import { NgpSelect, NgpSelectDropdown, NgpSelectOption, NgpSelectPortal } from '../../index';

@Component({
  imports: [
    NgpPopover,
    NgpPopoverTrigger,
    NgpSelect,
    NgpSelectDropdown,
    NgpSelectOption,
    NgpSelectPortal,
  ],
  template: `
    <button [ngpPopoverTrigger]="popover" data-testid="popover-trigger">Popover</button>
    <ng-template #popover>
      <div ngpPopover data-testid="popover">
        <div (ngpSelectOpenChange)="changes.push($event)" ngpSelect data-testid="select">
          Pick one
          <div *ngpSelectPortal ngpSelectDropdown data-testid="dropdown">
            <div ngpSelectOption ngpSelectOptionValue="Apple">Apple</div>
          </div>
        </div>
      </div>
    </ng-template>
  `,
})
class SelectInPopover {
  readonly changes: boolean[] = [];
  readonly popover = viewChild.required(NgpPopoverTrigger);
}

/** Lets a cancelled open settle: its timer has run, and so have the promises behind it. */
const settle = () => new Promise(resolve => setTimeout(resolve, 20));

describe('NgpSelect in a popover that closes', () => {
  async function setup() {
    const { fixture } = await render(SelectInPopover);
    fireEvent.click(screen.getByTestId('popover-trigger'));
    const popover = await screen.findByTestId('popover');
    const exit = popover.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 100_000 });
    exit.pause();
    onTestFinished(() => exit.finish());
    return { changes: fixture.componentInstance.changes, exit, fixture, popover };
  }

  it('does not report an open while the popover animates out', async () => {
    const { changes, exit, popover } = await setup();
    fireEvent.click(screen.getByTestId('popover-trigger'));
    await waitFor(() => expect(popover).toHaveAttribute('data-exit'));

    fireEvent.click(screen.getByTestId('select'));
    await settle();

    expect(screen.queryByTestId('dropdown')).not.toBeInTheDocument();
    expect(changes).toEqual([]);
    exit.finish();
    await waitFor(() => expect(popover).not.toBeInTheDocument());
  });

  it('takes the report back when the popover closes before the dropdown is there', async () => {
    const { changes, exit, popover } = await setup();

    fireEvent.click(screen.getByTestId('select'));
    fireEvent.click(screen.getByTestId('popover-trigger'));
    await settle();

    expect(screen.queryByTestId('dropdown')).not.toBeInTheDocument();
    expect(changes).toEqual([true, false]);
    exit.finish();
    await waitFor(() => expect(popover).not.toBeInTheDocument());
  });

  it('keeps the report of an open that replaces a cancelled one', async () => {
    const { changes, fixture } = await setup();
    const popover = fixture.componentInstance.popover();

    fireEvent.click(screen.getByTestId('select'));
    popover.hide();
    void popover.show();
    fireEvent.click(screen.getByTestId('select'));
    await screen.findByTestId('dropdown');
    await settle();

    expect(changes).toEqual([true]);
    fireEvent.click(screen.getByTestId('select'));
    await waitFor(() => expect(screen.queryByTestId('dropdown')).not.toBeInTheDocument());
    expect(changes).toEqual([true, false]);
  });

  it('opens and closes with one report each', async () => {
    const { changes } = await setup();

    fireEvent.click(screen.getByTestId('select'));
    await screen.findByTestId('dropdown');
    expect(changes).toEqual([true]);

    fireEvent.click(screen.getByTestId('select'));
    await waitFor(() => expect(screen.queryByTestId('dropdown')).not.toBeInTheDocument());
    expect(changes).toEqual([true, false]);
  });

  it('settles quietly when it is destroyed before the dropdown is there', async () => {
    const { changes, fixture } = await setup();
    const errors: unknown[] = [];
    const onRejection = (event: PromiseRejectionEvent) => {
      event.preventDefault();
      errors.push(event.reason);
    };
    window.addEventListener('unhandledrejection', onRejection);
    onTestFinished(() => window.removeEventListener('unhandledrejection', onRejection));

    fireEvent.click(screen.getByTestId('select'));
    fixture.destroy();
    await settle();

    expect(errors).toEqual([]);
    expect(changes).toEqual([true]);
  });
});
