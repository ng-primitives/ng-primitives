import { Directive, OnInit } from '@angular/core';
import { fireEvent, render, screen, waitFor } from '@testing-library/angular';
import {
  NgpContextMenu,
  NgpContextMenuItem,
  NgpContextMenuTrigger,
} from 'ng-primitives/context-menu';
import { injectMenuTriggerState, NgpMenuTriggerState } from 'ng-primitives/menu';
import { describe, expect, it } from 'vitest';

async function openMenu(onInit?: (trigger: NgpMenuTriggerState<string>) => void) {
  let trigger!: NgpMenuTriggerState<string>;

  @Directive({ selector: '[readTrigger]' })
  class ReadTrigger implements OnInit {
    private readonly state = injectMenuTriggerState<string>();

    ngOnInit(): void {
      trigger = this.state();
      onInit?.(trigger);
    }
  }

  const { fixture } = await render(
    `
      <div data-testid="host"></div>
      <button [ngpContextMenuTrigger]="menu" data-testid="area">Right-click here</button>
      <ng-template #menu let-context>
        <div ngpContextMenu readTrigger data-testid="menu" style="position: absolute; width: 90px;">
          <span data-testid="context">{{ context() }}</span>
          <button ngpContextMenuItem>Copy</button>
        </div>
      </ng-template>
    `,
    { imports: [NgpContextMenuTrigger, NgpContextMenu, NgpContextMenuItem, ReadTrigger] },
  );

  const area = screen.getByTestId('area');
  fireEvent.contextMenu(area, { clientX: 120, clientY: 100 });
  await waitFor(() => expect(trigger).toBeDefined());
  return { area, trigger, fixture };
}

describe('injectMenuTriggerState inside a context menu', () => {
  it('uses the container set from the menu when it reopens', async () => {
    const { area, trigger } = await openMenu();
    const host = screen.getByTestId('host');
    trigger.setContainer(host);
    expect(trigger.container()).toBe(host);
    trigger.hide();
    await waitFor(() => expect(screen.queryByTestId('menu')).toBeNull());

    fireEvent.contextMenu(area);
    expect(host).toContainElement(await screen.findByTestId('menu'));
  });

  it('uses an explicit anchor and returns to the pointer when cleared', async () => {
    const { trigger, fixture } = await openMenu();
    const menu = await screen.findByTestId('menu');
    const anchor = screen.getByTestId('host');
    anchor.style.cssText = 'position: fixed; top: 160px; left: 60px; height: 20px; width: 50px;';
    expect(trigger.placement()).toBe('right-start');
    expect(trigger.anchor()).toBeNull();

    trigger.setOffset(0);
    trigger.setFlip(false);
    trigger.setPlacement('bottom-start');
    trigger.setAnchor(anchor);
    fixture.detectChanges();
    expect(trigger.anchor()).toBe(anchor);
    await waitFor(() =>
      expect(menu.getBoundingClientRect().top).toBeCloseTo(
        anchor.getBoundingClientRect().bottom,
        0,
      ),
    );

    trigger.setAnchor(null);
    fixture.detectChanges();
    await waitFor(() => expect(menu.getBoundingClientRect().top).toBeCloseTo(100, 0));
  });

  it('updates the context and closes when disabled', async () => {
    const { area, trigger, fixture } = await openMenu();
    trigger.setContext('selection');
    fixture.detectChanges();
    expect(screen.getByTestId('context')).toHaveTextContent('selection');
    trigger.setDisabled(true);
    await waitFor(() => expect(screen.queryByTestId('menu')).toBeNull());
    fireEvent.contextMenu(area);
    expect(trigger.open()).toBe(false);

    trigger.setDisabled(false);
    trigger.toggle(new MouseEvent('click'));
    expect(await screen.findByTestId('menu')).toBeInTheDocument();
    expect(trigger.openOrigin()).toBe('keyboard');
  });

  it('cancels a queued opening when disabled before the next task', async () => {
    const { trigger } = await openMenu();
    trigger.hide();
    await waitFor(() => expect(screen.queryByTestId('menu')).toBeNull());

    trigger.toggle(new MouseEvent('click'));
    trigger.setDisabled(true);
    await new Promise(resolve => setTimeout(resolve));
    expect(screen.queryByTestId('menu')).toBeNull();
  });

  it('closes when menu content disables its trigger during initialisation', async () => {
    const { trigger } = await openMenu(state => state.setDisabled(true));
    expect(trigger.disabled()).toBe(true);
    await waitFor(() => expect(screen.queryByTestId('menu')).toBeNull());
    expect(trigger.open()).toBe(false);
  });
});
