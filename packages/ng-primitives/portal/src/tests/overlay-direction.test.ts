import { Dir, Direction } from '@angular/cdk/bidi';
import { Component, input } from '@angular/core';
import { render, screen, waitFor } from '@testing-library/angular';
import { NgpMenu, NgpMenuItem, NgpMenuTrigger, NgpSubmenuTrigger } from 'ng-primitives/menu';
import { NgpPopover, NgpPopoverTrigger } from 'ng-primitives/popover';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';

@Component({
  template: `
    <div [dir]="dir()" style="padding: 0 300px">
      <button
        [ngpPopoverTrigger]="popover"
        [ngpPopoverTriggerKeepMounted]="keepMounted()"
        ngpPopoverTriggerPlacement="bottom-start"
        data-testid="trigger"
        style="width: 100px"
      >
        Open
      </button>
    </div>

    <ng-template #popover>
      <div
        [attr.dir]="contentDir()"
        ngpPopover
        data-testid="popover"
        style="position: absolute; width: 200px"
      >
        Content
      </div>
    </ng-template>
  `,
  imports: [Dir, NgpPopoverTrigger, NgpPopover],
})
class PopoverComponent {
  readonly dir = input<Direction>('ltr');
  readonly contentDir = input<Direction | null>(null);
  readonly keepMounted = input(false);
}

@Component({
  template: `
    <div dir="rtl">
      <button [ngpMenuTrigger]="menu" data-testid="trigger">Open</button>
    </div>

    <ng-template #menu>
      <div ngpMenu data-testid="menu">
        <button [ngpSubmenuTrigger]="submenu" ngpMenuItem data-testid="submenu-trigger">
          More
        </button>
      </div>
    </ng-template>

    <ng-template #submenu>
      <div ngpMenu data-testid="submenu">
        <button ngpMenuItem>Item</button>
      </div>
    </ng-template>
  `,
  imports: [NgpMenuTrigger, NgpSubmenuTrigger, NgpMenu, NgpMenuItem],
})
class SubmenuComponent {}

const directionOf = (element: HTMLElement) => getComputedStyle(element).direction;

async function toggle(): Promise<void> {
  await userEvent.click(screen.getByTestId('trigger'));
}

describe('NgpOverlay direction', () => {
  afterEach(() => document.documentElement.removeAttribute('dir'));

  it('should take the direction of a trigger in an RTL part of an LTR page', async () => {
    await render(PopoverComponent, { inputs: { dir: 'rtl' } });
    await toggle();

    const popover = await screen.findByTestId('popover');
    expect(directionOf(popover)).toBe('rtl');

    // the start of an RTL trigger is its right edge
    const trigger = screen.getByTestId('trigger').getBoundingClientRect();
    await waitFor(() =>
      expect(popover.getBoundingClientRect().right).toBeCloseTo(trigger.right, 0),
    );
  });

  it('should take the direction of a trigger in an LTR part of an RTL page', async () => {
    document.documentElement.dir = 'rtl';
    await render(PopoverComponent, { inputs: { dir: 'ltr' } });
    await toggle();

    expect(directionOf(await screen.findByTestId('popover'))).toBe('ltr');
  });

  it('should not add a dir attribute when the container already has the direction', async () => {
    await render(PopoverComponent);
    await toggle();

    expect(await screen.findByTestId('popover')).not.toHaveAttribute('dir');
  });

  it('should keep a dir set on the content', async () => {
    await render(PopoverComponent, { inputs: { dir: 'rtl', contentDir: 'ltr' } });
    await toggle();

    expect(directionOf(await screen.findByTestId('popover'))).toBe('ltr');
  });

  it('should follow a direction that changed while kept mounted content was closed', async () => {
    const { rerender } = await render(PopoverComponent, {
      inputs: { dir: 'rtl', keepMounted: true },
    });
    await toggle();
    expect(directionOf(await screen.findByTestId('popover'))).toBe('rtl');
    await toggle();
    await waitFor(() => expect(screen.queryByTestId('popover')).toBeNull());

    await rerender({ inputs: { dir: 'ltr', keepMounted: true } });
    await toggle();

    expect(await screen.findByTestId('popover')).not.toHaveAttribute('dir');
  });

  it('should keep a dir set on kept mounted content after it was open', async () => {
    const { rerender } = await render(PopoverComponent, {
      inputs: { dir: 'rtl', keepMounted: true },
    });
    await toggle();
    expect(directionOf(await screen.findByTestId('popover'))).toBe('rtl');
    await toggle();
    await waitFor(() => expect(screen.queryByTestId('popover')).toBeNull());

    await rerender({ inputs: { dir: 'rtl', contentDir: 'ltr', keepMounted: true } });
    await toggle();

    expect(directionOf(await screen.findByTestId('popover'))).toBe('ltr');
  });

  it('should pass the direction on to a submenu', async () => {
    await render(SubmenuComponent);
    await toggle();
    await userEvent.click(await screen.findByTestId('submenu-trigger'));

    expect(directionOf(await screen.findByTestId('submenu'))).toBe('rtl');
  });
});
