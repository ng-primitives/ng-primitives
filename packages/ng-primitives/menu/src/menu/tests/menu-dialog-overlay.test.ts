import { Dialog } from '@angular/cdk/dialog';
import { AfterViewInit, Component, inject, Injector, input, viewChild } from '@angular/core';
import { render, screen, waitFor } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { NgpFocusTrap } from 'ng-primitives/focus-trap';
import { NgpPopover, NgpPopoverTrigger } from 'ng-primitives/popover';
import { afterEach, describe, expect, it } from 'vitest';
import { NgpMenu, NgpMenuItem, NgpMenuTrigger } from '../../index';

@Component({
  imports: [NgpFocusTrap, NgpPopover, NgpPopoverTrigger],
  template: `
    <div ngpFocusTrap>
      <button data-testid="cancel">Cancel</button>
      <button [ngpPopoverTrigger]="popover" data-testid="popover-trigger">Details</button>
    </div>
    <ng-template #popover><div ngpPopover data-testid="popover">Popover</div></ng-template>
  `,
})
class DialogContent implements AfterViewInit {
  static openOnRender = false;

  readonly trigger = viewChild.required(NgpPopoverTrigger);

  ngAfterViewInit(): void {
    if (DialogContent.openOnRender) {
      void this.trigger().show();
    }
  }
}

@Component({
  selector: 'app-dialog-item',
  hostDirectives: [NgpMenuItem],
  host: { '(click)': 'open()' },
  template: 'Open dialog',
})
class DialogItem {
  private readonly dialog = inject(Dialog);
  // The dialog keeps this injector, and with it the menu, after the menu has closed.
  private readonly injector = inject(Injector);

  open(): void {
    this.dialog.open(DialogContent, { autoFocus: 'dialog', injector: this.injector });
  }
}

@Component({
  imports: [DialogItem, NgpMenu, NgpMenuTrigger],
  template: `
    <button [ngpMenuTrigger]="menu" data-testid="menu-trigger">Menu</button>
    <ng-template #menu>
      <div ngpMenu data-testid="menu"><app-dialog-item data-testid="item" /></div>
    </ng-template>
  `,
})
class MenuHost {
  readonly dialog = inject(Dialog);
}

/** Opens the dialog with the injector of the panel it is in, before that panel closes. */
@Component({
  selector: 'app-open-then-close',
  template: '<button (click)="open()" data-testid="open-then-close">Open dialog</button>',
})
class OpenThenClose {
  readonly close = input.required<() => void>();
  private readonly dialog = inject(Dialog);
  private readonly injector = inject(Injector);

  open(): void {
    this.dialog.open(DialogContent, { autoFocus: 'dialog', injector: this.injector });
    this.close()();
  }
}

@Component({
  imports: [NgpMenu, NgpMenuTrigger, NgpPopover, NgpPopoverTrigger, OpenThenClose],
  template: `
    <button #menuTrigger="ngpMenuTrigger" [ngpMenuTrigger]="menu" data-testid="menu">Menu</button>
    <ng-template #menu>
      <div ngpMenu data-testid="panel"><app-open-then-close [close]="hideMenu" /></div>
    </ng-template>

    <button #popoverTrigger="ngpPopoverTrigger" [ngpPopoverTrigger]="popover" data-testid="popover">
      Popover
    </button>
    <ng-template #popover>
      <div ngpPopover data-testid="panel"><app-open-then-close [close]="hidePopover" /></div>
    </ng-template>

    <ng-template #late>
      <div ngpPopover data-testid="panel"><app-open-then-close [close]="keepOpen" /></div>
    </ng-template>
    <button #lateTrigger="ngpPopoverTrigger" [ngpPopoverTrigger]="late" data-testid="late">
      Late
    </button>
  `,
})
class OpenThenCloseHost {
  readonly dialog = inject(Dialog);
  readonly menuTrigger = viewChild.required<NgpMenuTrigger>('menuTrigger');
  readonly popoverTrigger = viewChild.required<NgpPopoverTrigger>('popoverTrigger');
  readonly lateTrigger = viewChild.required<NgpPopoverTrigger>('lateTrigger');
  readonly hideMenu = () => this.menuTrigger().hide();
  readonly hidePopover = () => void this.popoverTrigger().hide();
  readonly keepOpen = () => undefined;
}

describe('focus trap in a CDK dialog that opens before the overlay it injects closes', () => {
  let host: OpenThenCloseHost;

  afterEach(() => host.dialog.closeAll());

  async function openDialogFrom(trigger: 'menu' | 'popover' | 'late') {
    const { fixture } = await render(OpenThenCloseHost);
    host = fixture.componentInstance;
    await userEvent.click(screen.getByTestId(trigger));
    await userEvent.click(await screen.findByTestId('open-then-close'));
  }

  async function expectWorkingTrap(outside: HTMLElement) {
    await waitFor(() => expect(screen.queryByTestId('panel')).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByTestId('cancel')).toHaveFocus());
    outside.focus();
    expect(screen.getByTestId('cancel')).toHaveFocus();
  }

  it.each(['menu', 'popover'] as const)('keeps focus inside when the %s closes', async trigger => {
    await openDialogFrom(trigger);

    await expectWorkingTrap(screen.getByTestId(trigger));
  });

  it('keeps focus inside when the popover closes later', async () => {
    await openDialogFrom('late');
    await waitFor(() => expect(screen.getByTestId('cancel')).toHaveFocus());

    void host.lateTrigger().hide();

    await expectWorkingTrap(screen.getByTestId('late'));
  });
});

describe('overlays in a CDK dialog opened from a menu item', () => {
  let host: MenuHost;

  afterEach(() => {
    DialogContent.openOnRender = false;
    host.dialog.closeAll();
  });

  async function openDialog() {
    const { fixture } = await render(MenuHost);
    host = fixture.componentInstance;
    await userEvent.click(screen.getByTestId('menu-trigger'));
    await userEvent.click(await screen.findByTestId('item'));
    await waitFor(() => expect(screen.queryByTestId('menu')).not.toBeInTheDocument());
  }

  it('opens a popover after the menu has closed', async () => {
    await openDialog();

    await userEvent.click(screen.getByTestId('popover-trigger'));

    expect(await screen.findByTestId('popover')).toBeInTheDocument();
  });

  it('moves focus into a focus trap in the dialog', async () => {
    await openDialog();

    await waitFor(() => expect(screen.getByTestId('cancel')).toHaveFocus());
  });

  it('opens a popover the dialog asks for while the menu closes', async () => {
    DialogContent.openOnRender = true;
    await openDialog();

    expect(await screen.findByTestId('popover')).toBeInTheDocument();
  });
});
