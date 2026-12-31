import { Component, signal } from '@angular/core';
import { render, screen, waitFor } from '@testing-library/angular';
import { NgpDialog, NgpDialogOverlay, NgpDialogTrigger } from 'ng-primitives/dialog';
import { NgpMenu, NgpMenuItem, NgpMenuTrigger } from 'ng-primitives/menu';
import {
  NgpNavigationMenu,
  NgpNavigationMenuContent,
  NgpNavigationMenuContentItem,
  NgpNavigationMenuItem,
  NgpNavigationMenuList,
  NgpNavigationMenuTrigger,
} from 'ng-primitives/navigation-menu';
import { NgpPopover, NgpPopoverTrigger } from 'ng-primitives/popover';
import { NgpTooltip, NgpTooltipTrigger } from 'ng-primitives/tooltip';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';

@Component({
  template: `
    <button
      [ngpDialogTrigger]="dialog"
      [ngpTooltipTrigger]="tooltip"
      ngpTooltipTriggerShowDelay="0"
      data-testid="dialog-trigger"
    >
      Launch dialog
    </button>
    <button
      [ngpPopoverTrigger]="popover"
      [ngpTooltipTrigger]="tooltip"
      ngpTooltipTriggerShowDelay="0"
      data-testid="popover-trigger"
    >
      Launch popover
    </button>
    <button data-testid="elsewhere">Elsewhere</button>

    <ng-template #tooltip>
      <div ngpTooltip>Tooltip</div>
    </ng-template>

    <ng-template #dialog let-close="close">
      <div ngpDialogOverlay>
        <div ngpDialog>
          <button (click)="close()" data-testid="close">Close</button>
        </div>
      </div>
    </ng-template>

    <ng-template #popover>
      <div ngpPopover>
        <button data-testid="popover-content">Popover content</button>
      </div>
    </ng-template>
  `,
  imports: [
    NgpDialogTrigger,
    NgpDialog,
    NgpDialogOverlay,
    NgpPopoverTrigger,
    NgpPopover,
    NgpTooltipTrigger,
    NgpTooltip,
  ],
})
class TooltipFocusComponent {}

@Component({
  template: `
    <button
      [ngpPopoverTrigger]="popover"
      [ngpTooltipTrigger]="tooltip"
      [ngpTooltipTriggerDisabled]="disabled()"
      ngpTooltipTriggerShowDelay="0"
      data-testid="popover-trigger"
    >
      Launch popover
    </button>

    <ng-template #tooltip>
      <div ngpTooltip>Tooltip</div>
    </ng-template>

    <ng-template #popover>
      <div ngpPopover>
        <button data-testid="popover-content">Popover content</button>
      </div>
    </ng-template>
  `,
  imports: [NgpPopoverTrigger, NgpPopover, NgpTooltipTrigger, NgpTooltip],
})
class DisabledTooltipFocusComponent {
  readonly disabled = signal(true);
}

@Component({
  template: `
    <button
      [ngpMenuTrigger]="menu"
      [ngpTooltipTrigger]="tooltip"
      ngpTooltipTriggerShowDelay="0"
      data-testid="menu-trigger"
    >
      Open menu
    </button>

    <ng-template #tooltip>
      <div ngpTooltip>Tooltip</div>
    </ng-template>

    <ng-template #menu>
      <div ngpMenu>
        <button ngpMenuItem data-testid="menu-item">Item</button>
      </div>
    </ng-template>
  `,
  imports: [NgpMenuTrigger, NgpMenu, NgpMenuItem, NgpTooltipTrigger, NgpTooltip],
})
class MenuTooltipFocusComponent {}

@Component({
  template: `
    <nav ngpNavigationMenu>
      <ul ngpNavigationMenuList>
        <li ngpNavigationMenuItem>
          <button
            [ngpNavigationMenuTrigger]="content"
            [ngpTooltipTrigger]="tooltip"
            ngpTooltipTriggerShowDelay="0"
            data-testid="navigation-menu-trigger"
          >
            Products
          </button>
        </li>
      </ul>
    </nav>

    <ng-template #tooltip>
      <div ngpTooltip>Tooltip</div>
    </ng-template>

    <ng-template #content>
      <div ngpNavigationMenuContent>
        <a ngpNavigationMenuContentItem href="#" data-testid="content-item">Product 1</a>
      </div>
    </ng-template>
  `,
  imports: [
    NgpNavigationMenu,
    NgpNavigationMenuList,
    NgpNavigationMenuItem,
    NgpNavigationMenuTrigger,
    NgpNavigationMenuContent,
    NgpNavigationMenuContentItem,
    NgpTooltipTrigger,
    NgpTooltip,
  ],
})
class NavigationMenuTooltipFocusComponent {}

@Component({
  template: `
    <button
      [ngpPopoverTrigger]="showContent() ? popover : undefined"
      [ngpTooltipTrigger]="tooltip"
      ngpTooltipTriggerShowDelay="0"
      data-testid="popover-trigger"
    >
      Launch popover
    </button>

    <ng-template #tooltip>
      <div ngpTooltip>Tooltip</div>
    </ng-template>

    <ng-template #popover>
      <div ngpPopover>
        <button data-testid="popover-content">Popover content</button>
      </div>
    </ng-template>
  `,
  imports: [NgpPopoverTrigger, NgpPopover, NgpTooltipTrigger, NgpTooltip],
})
class ClearedPopoverTooltipComponent {
  readonly showContent = signal(true);
}

const tooltip = () => document.querySelector('[ngpTooltip]');

/** Long enough for a tooltip with no show delay to have opened. */
const settle = () => new Promise(resolve => setTimeout(resolve, 100));

describe('NgpTooltipTrigger focus', () => {
  // The pointer keeps its position across test files: park it where nothing renders, so a
  // later file does not open something on hover.
  afterEach(async () => {
    const corner = document.body.appendChild(document.createElement('div'));
    corner.style.cssText = 'position: fixed; right: 0; bottom: 0; width: 4px; height: 4px;';
    await userEvent.hover(corner);
    corner.remove();
  });

  it('opens when the user tabs onto the trigger', async () => {
    const { getByTestId } = await render(TooltipFocusComponent);

    await userEvent.keyboard('{Tab}');

    expect(getByTestId('dialog-trigger')).toHaveFocus();
    await waitFor(() => expect(tooltip()).toBeInTheDocument());
  });

  it('stays closed when a dialog closed with Escape hands focus back', async () => {
    const { getByTestId } = await render(TooltipFocusComponent);
    const trigger = getByTestId('dialog-trigger');

    await userEvent.keyboard('{Tab}');
    await waitFor(() => expect(tooltip()).toBeInTheDocument());
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(document.querySelector('[ngpDialog]')).toBeInTheDocument());
    await waitFor(() => expect(tooltip()).not.toBeInTheDocument());

    await userEvent.keyboard('{Escape}');

    await waitFor(() => expect(trigger).toHaveFocus());
    await settle();
    expect(tooltip()).not.toBeInTheDocument();
  });

  it('stays closed when a dialog closed with its close button hands focus back', async () => {
    const { getByTestId } = await render(TooltipFocusComponent);
    const trigger = getByTestId('dialog-trigger');

    await userEvent.click(trigger);
    await waitFor(() => expect(document.querySelector('[ngpDialog]')).toBeInTheDocument());
    await waitFor(() => expect(tooltip()).not.toBeInTheDocument());

    await userEvent.click(screen.getByTestId('close'));
    await userEvent.hover(getByTestId('elsewhere'));

    await waitFor(() => expect(trigger).toHaveFocus());
    await settle();
    expect(tooltip()).not.toBeInTheDocument();
  });

  it('stays closed when a popover closed with Escape hands focus back', async () => {
    const { getByTestId } = await render(TooltipFocusComponent);
    const trigger = getByTestId('popover-trigger');

    await userEvent.keyboard('{Tab}');
    await userEvent.keyboard('{Tab}');
    expect(trigger).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(document.querySelector('[ngpPopover]')).toBeInTheDocument());
    await waitFor(() => expect(tooltip()).not.toBeInTheDocument());

    await userEvent.keyboard('{Escape}');

    await waitFor(() => expect(trigger).toHaveFocus());
    await settle();
    expect(tooltip()).not.toBeInTheDocument();
  });

  it('stays closed when a menu closed with Escape hands focus back', async () => {
    const { getByTestId } = await render(MenuTooltipFocusComponent);
    const trigger = getByTestId('menu-trigger');

    await userEvent.keyboard('{Tab}');
    expect(trigger).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(document.querySelector('[ngpMenu]')).toBeInTheDocument());
    await waitFor(() => expect(tooltip()).not.toBeInTheDocument());

    await userEvent.keyboard('{Escape}');

    await waitFor(() => expect(trigger).toHaveFocus());
    await settle();
    expect(tooltip()).not.toBeInTheDocument();
  });

  it('stays closed when a navigation menu closed with Escape hands focus back', async () => {
    const { getByTestId } = await render(NavigationMenuTooltipFocusComponent);
    const trigger = getByTestId('navigation-menu-trigger');

    await userEvent.keyboard('{Tab}');
    expect(trigger).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(screen.getByTestId('content-item')).toHaveFocus());
    await waitFor(() => expect(tooltip()).not.toBeInTheDocument());

    await userEvent.keyboard('{Escape}');

    await waitFor(() => expect(trigger).toHaveFocus());
    await settle();
    expect(tooltip()).not.toBeInTheDocument();
  });

  it('stays closed when a mouse pick from a menu hands focus back', async () => {
    const { getByTestId } = await render(MenuTooltipFocusComponent);
    const trigger = getByTestId('menu-trigger');

    // open with the keyboard, so the pointer never hovers the trigger
    await userEvent.keyboard('{Tab}');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(document.querySelector('[ngpMenu]')).toBeInTheDocument());
    await waitFor(() => expect(tooltip()).not.toBeInTheDocument());
    await userEvent.click(screen.getByTestId('menu-item'));

    await waitFor(() => expect(trigger).toHaveFocus());
    await settle();
    expect(tooltip()).not.toBeInTheDocument();
  });

  it('stays closed when a popover whose content is cleared hands focus back', async () => {
    const { fixture, getByTestId } = await render(ClearedPopoverTooltipComponent);
    const trigger = getByTestId('popover-trigger');

    await userEvent.keyboard('{Tab}');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(screen.getByTestId('popover-content')).toHaveFocus());
    await waitFor(() => expect(tooltip()).not.toBeInTheDocument());

    fixture.componentInstance.showContent.set(false);

    await waitFor(() => expect(trigger).toHaveFocus());
    await settle();
    expect(tooltip()).not.toBeInTheDocument();
  });

  it('opens on programmatic focus, as when a screen reader moves focus with no keydown', async () => {
    const { getByTestId } = await render(TooltipFocusComponent);
    const trigger = getByTestId('dialog-trigger');

    trigger.focus();

    expect(trigger).toHaveFocus();
    await waitFor(() => expect(tooltip()).toBeInTheDocument());
  });

  it('stays closed when re-enabled on focus a popover handed back while it was disabled', async () => {
    const { fixture, getByTestId } = await render(DisabledTooltipFocusComponent);
    const trigger = getByTestId('popover-trigger');

    await userEvent.keyboard('{Tab}');
    expect(trigger).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(document.querySelector('[ngpPopover]')).toBeInTheDocument());
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(trigger).toHaveFocus());

    fixture.componentInstance.disabled.set(false);
    fixture.detectChanges();

    await settle();
    expect(tooltip()).not.toBeInTheDocument();
  });

  it('opens when re-enabled on focus the user tabbed to while it was disabled', async () => {
    const { fixture, getByTestId } = await render(DisabledTooltipFocusComponent);

    await userEvent.keyboard('{Tab}');
    expect(getByTestId('popover-trigger')).toHaveFocus();

    fixture.componentInstance.disabled.set(false);
    fixture.detectChanges();

    await waitFor(() => expect(tooltip()).toBeInTheDocument());
  });
});
