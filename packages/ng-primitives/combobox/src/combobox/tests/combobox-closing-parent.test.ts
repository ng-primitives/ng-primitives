import { Component, Directive, input, OnInit, viewChild } from '@angular/core';
import { fireEvent, render, screen, waitFor } from '@testing-library/angular';
import { NgpPopover, NgpPopoverTrigger } from 'ng-primitives/popover';
import { injectOverlay, NgpOverlay } from 'ng-primitives/portal';
import { describe, expect, it, onTestFinished } from 'vitest';
import { NgpComboboxButton } from '../../combobox-button/combobox-button';
import { NgpComboboxDropdown } from '../../combobox-dropdown/combobox-dropdown';
import { NgpComboboxOption } from '../../combobox-option/combobox-option';
import { NgpComboboxPortal } from '../../combobox-portal/combobox-portal';
import { NgpCombobox } from '../combobox';

type MountHook = (overlay: NgpOverlay<unknown>) => void;

/** Runs a hook while the dropdown it sits in is still mounting. */
@Directive({ selector: '[mountHook]' })
class RunOnMount implements OnInit {
  readonly mountHook = input<MountHook>();
  private readonly overlay = injectOverlay();

  ngOnInit(): void {
    this.mountHook()?.(this.overlay);
  }
}

@Component({
  imports: [
    NgpCombobox,
    NgpComboboxButton,
    NgpComboboxDropdown,
    NgpComboboxOption,
    NgpComboboxPortal,
    NgpPopover,
    NgpPopoverTrigger,
    RunOnMount,
  ],
  template: `
    <button [ngpPopoverTrigger]="popover" data-testid="popover-trigger">Popover</button>
    <ng-template #popover>
      <div ngpPopover data-testid="popover">
        <div (ngpComboboxOpenChange)="report($event)" ngpCombobox>
          <button ngpComboboxButton data-testid="button">Toggle</button>
          <div *ngpComboboxPortal [mountHook]="onMount" ngpComboboxDropdown data-testid="dropdown">
            <div ngpComboboxOption ngpComboboxOptionValue="Apple">Apple</div>
          </div>
        </div>
      </div>
    </ng-template>
  `,
})
class ComboboxInPopover {
  readonly changes: boolean[] = [];
  readonly popover = viewChild.required(NgpPopoverTrigger);
  onMount?: MountHook;
  onReport?: (open: boolean) => void;

  report(open: boolean): void {
    this.changes.push(open);
    this.onReport?.(open);
  }
}

/** Lets a cancelled open settle: its timer has run, and so have the promises behind it. */
const settle = () => new Promise(resolve => setTimeout(resolve, 20));

describe('NgpCombobox in a popover that closes', () => {
  async function setup() {
    const { fixture } = await render(ComboboxInPopover);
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

    fireEvent.click(screen.getByTestId('button'));
    await settle();

    expect(screen.queryByTestId('dropdown')).not.toBeInTheDocument();
    expect(changes).toEqual([]);
    exit.finish();
    await waitFor(() => expect(popover).not.toBeInTheDocument());
  });

  it('takes the report back when the popover closes before the dropdown is there', async () => {
    const { changes, exit, popover } = await setup();

    fireEvent.click(screen.getByTestId('button'));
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

    fireEvent.click(screen.getByTestId('button'));
    popover.hide();
    void popover.show();
    fireEvent.click(screen.getByTestId('button'));
    await screen.findByTestId('dropdown');
    await settle();

    expect(changes).toEqual([true]);
    fireEvent.click(screen.getByTestId('button'));
    await waitFor(() => expect(screen.queryByTestId('dropdown')).not.toBeInTheDocument());
    expect(changes).toEqual([true, false]);
  });

  it('keeps the report of an open requested from the report of a close', async () => {
    const { changes, fixture } = await setup();
    const host = fixture.componentInstance;
    host.onMount = overlay => {
      host.onMount = undefined;
      overlay.hide();
    };
    host.onReport = open => {
      if (!open) {
        host.onReport = undefined;
        fireEvent.click(screen.getByTestId('button'));
      }
    };
    fixture.detectChanges();

    fireEvent.click(screen.getByTestId('button'));
    await screen.findByTestId('dropdown');
    await settle();

    expect(changes).toEqual([true, false, true]);
  });

  it('opens and closes with one report each', async () => {
    const { changes } = await setup();

    fireEvent.click(screen.getByTestId('button'));
    await screen.findByTestId('dropdown');
    expect(changes).toEqual([true]);

    fireEvent.click(screen.getByTestId('button'));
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

    fireEvent.click(screen.getByTestId('button'));
    fixture.destroy();
    await settle();

    expect(errors).toEqual([]);
    expect(changes).toEqual([true]);
  });
});
