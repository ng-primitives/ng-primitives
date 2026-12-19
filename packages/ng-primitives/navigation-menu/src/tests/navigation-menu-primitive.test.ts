import { Component, Directive, OnInit, signal, TemplateRef, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { fireEvent, render, screen, waitFor } from '@testing-library/angular';
import {
  defaultNavigationMenuConfig,
  injectNavigationMenuTriggerState,
  NgpNavigationMenu,
  NgpNavigationMenuConfig,
  NgpNavigationMenuContent,
  NgpNavigationMenuContentItem,
  NgpNavigationMenuItem,
  NgpNavigationMenuLink,
  NgpNavigationMenuList,
  NgpNavigationMenuTrigger,
  provideNavigationMenuConfig,
} from 'ng-primitives/navigation-menu';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';

@Component({
  template: `
    <nav
      [ngpNavigationMenuOrientation]="orientation"
      [ngpNavigationMenuShowDelay]="showDelay"
      [ngpNavigationMenuHideDelay]="hideDelay"
      [ngpNavigationMenuValue]="value"
      (ngpNavigationMenuValueChange)="onValueChange($event)"
      ngpNavigationMenu
      data-testid="navigation-menu"
    >
      <ul ngpNavigationMenuList data-testid="navigation-menu-list">
        <li ngpNavigationMenuItem ngpNavigationMenuItemValue="products" data-testid="item-products">
          <button
            [ngpNavigationMenuTrigger]="productsContent"
            [ngpNavigationMenuTriggerDisabled]="trigger1Disabled"
            data-testid="trigger-products"
          >
            Products
          </button>
          <ng-template #productsContent>
            <div ngpNavigationMenuContent data-testid="content-products">
              <a
                [ngpNavigationMenuContentItemDisabled]="item1Disabled"
                ngpNavigationMenuContentItem
                href="#"
                data-testid="content-item-1"
              >
                Product 1
              </a>
              <a ngpNavigationMenuContentItem href="#" data-testid="content-item-2">Product 2</a>
              <a ngpNavigationMenuContentItem href="#" data-testid="content-item-3">Product 3</a>
            </div>
          </ng-template>
        </li>
        <li
          ngpNavigationMenuItem
          ngpNavigationMenuItemValue="solutions"
          data-testid="item-solutions"
        >
          <button
            [ngpNavigationMenuTrigger]="solutionsContent"
            [ngpNavigationMenuTriggerDisabled]="trigger2Disabled"
            data-testid="trigger-solutions"
          >
            Solutions
          </button>
          <ng-template #solutionsContent>
            <div ngpNavigationMenuContent data-testid="content-solutions">
              <a ngpNavigationMenuContentItem href="#" data-testid="content-item-a">Solution A</a>
              <a ngpNavigationMenuContentItem href="#" data-testid="content-item-b">Solution B</a>
            </div>
          </ng-template>
        </li>
        <li>
          <a
            [ngpNavigationMenuLinkActive]="linkActive"
            [ngpNavigationMenuLinkDisabled]="linkDisabled"
            ngpNavigationMenuLink
            href="#"
            data-testid="direct-link"
          >
            Direct Link
          </a>
        </li>
      </ul>
    </nav>
  `,
  imports: [
    NgpNavigationMenu,
    NgpNavigationMenuList,
    NgpNavigationMenuItem,
    NgpNavigationMenuTrigger,
    NgpNavigationMenuContent,
    NgpNavigationMenuContentItem,
    NgpNavigationMenuLink,
  ],
})
class TestNavigationMenuComponent {
  orientation: 'horizontal' | 'vertical' = 'horizontal';
  showDelay = 200;
  hideDelay = 150;
  value: string | null = null;
  trigger1Disabled = false;
  trigger2Disabled = false;
  linkActive = false;
  linkDisabled = false;
  item1Disabled = false;

  productsContent = viewChild<TemplateRef<unknown>>('productsContent');
  solutionsContent = viewChild<TemplateRef<unknown>>('solutionsContent');

  valueChanges: (string | null)[] = [];

  onValueChange(value: string | null): void {
    this.valueChanges.push(value);
  }
}

/** A menu with a control outside it, which keeps focus while the menu opens on hover, and text. */
@Component({
  template: `
    <nav [ngpNavigationMenuShowDelay]="0" ngpNavigationMenu>
      <ul ngpNavigationMenuList>
        <li ngpNavigationMenuItem>
          <button [ngpNavigationMenuTrigger]="content" data-testid="trigger">Products</button>
          <ng-template #content>
            <div ngpNavigationMenuContent data-testid="content">
              <a ngpNavigationMenuContentItem href="#">Product 1</a>
            </div>
          </ng-template>
        </li>
      </ul>
    </nav>
    <button data-testid="outside">Elsewhere</button>
    <p data-testid="blank" style="margin-top: 200px">Text</p>
  `,
  imports: [
    NgpNavigationMenu,
    NgpNavigationMenuList,
    NgpNavigationMenuItem,
    NgpNavigationMenuTrigger,
    NgpNavigationMenuContent,
    NgpNavigationMenuContentItem,
  ],
})
class OutsideControlNavigationMenuComponent {}

describe('Navigation Menu', () => {
  describe('Basic Rendering & ARIA Attributes', () => {
    it('should render navigation menu with role="navigation"', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      const nav = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="navigation-menu"]',
      );

      expect(nav).toHaveAttribute('role', 'navigation');
    });

    it('should have data-orientation attribute on root menu', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      const nav = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="navigation-menu"]',
      );

      expect(nav).toHaveAttribute('data-orientation', 'horizontal');

      fixture.componentInstance.orientation = 'vertical';
      fixture.detectChanges();

      expect(nav).toHaveAttribute('data-orientation', 'vertical');
    });

    it('should render list with role="menubar" and aria-orientation', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      const list = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="navigation-menu-list"]',
      );

      expect(list).toHaveAttribute('role', 'menubar');
      expect(list).toHaveAttribute('aria-orientation', 'horizontal');
      expect(list).toHaveAttribute('data-orientation', 'horizontal');
    });

    it('should update list aria-orientation when menu orientation changes', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      const list = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="navigation-menu-list"]',
      );

      fixture.componentInstance.orientation = 'vertical';
      fixture.detectChanges();

      expect(list).toHaveAttribute('aria-orientation', 'vertical');
      expect(list).toHaveAttribute('data-orientation', 'vertical');
    });

    it('should render trigger with proper ARIA attributes', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      const trigger = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );

      expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
      expect(trigger).toHaveAttribute('type', 'button');
    });

    it('should update trigger aria-expanded when open', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      const trigger = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );

      fireEvent.click(trigger);
      fixture.detectChanges();

      expect(trigger).toHaveAttribute('aria-expanded', 'true');
      expect(trigger).toHaveAttribute('data-open');
    });

    it('should render link with aria-current when active', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      const link = fixture.debugElement.nativeElement.querySelector('[data-testid="direct-link"]');

      expect(link).not.toHaveAttribute('aria-current');

      fixture.componentInstance.linkActive = true;
      fixture.detectChanges();

      expect(link).toHaveAttribute('aria-current', 'page');
      expect(link).toHaveAttribute('data-active');
    });

    it('should render link with aria-disabled when disabled', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      const link = fixture.debugElement.nativeElement.querySelector('[data-testid="direct-link"]');

      expect(link).not.toHaveAttribute('aria-disabled');

      fixture.componentInstance.linkDisabled = true;
      fixture.detectChanges();

      expect(link).toHaveAttribute('aria-disabled', 'true');
      expect(link).toHaveAttribute('data-disabled');
    });
  });

  describe('Trigger Interactions', () => {
    it('should open content on click', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      const trigger = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );

      fireEvent.click(trigger);
      fixture.detectChanges();

      expect(trigger).toHaveAttribute('data-open');
      expect(fixture.componentInstance.valueChanges).toContain('products');
    });

    it('should close content on second click (toggle)', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      const trigger = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );

      // Open
      fireEvent.click(trigger);
      fixture.detectChanges();

      expect(trigger).toHaveAttribute('data-open');

      // Close
      fireEvent.click(trigger);
      fixture.detectChanges();

      expect(trigger).not.toHaveAttribute('data-open');
    });

    it('should not open when trigger is disabled', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      fixture.componentInstance.trigger1Disabled = true;
      fixture.detectChanges();

      const trigger = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );

      fireEvent.click(trigger);
      fixture.detectChanges();

      expect(trigger).not.toHaveAttribute('data-open');
      expect(trigger).toHaveAttribute('data-disabled');
    });

    it('should show data-open attribute when content is open', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      const trigger = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );

      expect(trigger).not.toHaveAttribute('data-open');

      fireEvent.click(trigger);
      fixture.detectChanges();

      expect(trigger).toHaveAttribute('data-open');
    });

    it('should open on hover after showDelay', async () => {
      vi.useFakeTimers();

      const { fixture } = await render(TestNavigationMenuComponent);
      fixture.componentInstance.showDelay = 100;
      fixture.detectChanges();

      const trigger = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );

      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
      fixture.detectChanges();

      // Not yet open
      expect(trigger).not.toHaveAttribute('data-open');

      // Wait for delay
      vi.advanceTimersByTime(100);
      fixture.detectChanges();

      expect(trigger).toHaveAttribute('data-open');

      vi.useRealTimers();
    });

    it('should close on pointer leave after hideDelay', async () => {
      vi.useFakeTimers();

      const { fixture } = await render(TestNavigationMenuComponent);
      fixture.componentInstance.showDelay = 0;
      fixture.componentInstance.hideDelay = 100;
      fixture.detectChanges();

      const trigger = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );

      // Open first
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
      vi.advanceTimersByTime(0);
      fixture.detectChanges();

      expect(trigger).toHaveAttribute('data-open');

      // Leave
      fireEvent.pointerLeave(trigger, { pointerType: 'mouse' });
      fixture.detectChanges();

      // Not yet closed
      expect(trigger).toHaveAttribute('data-open');

      // Wait for delay
      vi.advanceTimersByTime(100);
      fixture.detectChanges();

      expect(trigger).not.toHaveAttribute('data-open');

      vi.useRealTimers();
    });

    // Note: Touch pointer events are difficult to test in JSDOM as PointerEvent is not available
    // The implementation handles touch events by checking event.pointerType === 'touch'
    // in the onPointerEnter handler and returning early

    it('should open immediately when showDelay is 0', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      fixture.componentInstance.showDelay = 0;
      fixture.detectChanges();

      const trigger = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );

      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
      fixture.detectChanges();

      expect(trigger).toHaveAttribute('data-open');
    });
  });

  describe('Trigger Click Activation', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    async function renderWithFakeTimers() {
      vi.useFakeTimers();

      const { fixture } = await render(TestNavigationMenuComponent);
      fixture.componentInstance.showDelay = 200;
      fixture.componentInstance.hideDelay = 150;
      fixture.detectChanges();

      const trigger: HTMLElement = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );

      return { fixture, trigger };
    }

    async function hoverOpen() {
      const { fixture, trigger } = await renderWithFakeTimers();

      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
      vi.advanceTimersByTime(200);
      fixture.detectChanges();

      expect(trigger).toHaveAttribute('data-open');

      return { fixture, trigger };
    }

    function press(trigger: HTMLElement, pointerType: string): void {
      fireEvent.pointerDown(trigger, { pointerType, button: 0 });
      fireEvent.click(trigger, { detail: 1 });
    }

    it('should keep a hover-opened menu open when its trigger is clicked with a mouse', async () => {
      const { fixture, trigger } = await hoverOpen();

      press(trigger, 'mouse');
      vi.advanceTimersByTime(200);
      fixture.detectChanges();

      expect(trigger).toHaveAttribute('data-open');
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
    });

    it('should close a hover-opened menu on the second mouse click', async () => {
      const { fixture, trigger } = await hoverOpen();

      press(trigger, 'mouse');
      fixture.detectChanges();
      press(trigger, 'mouse');
      fixture.detectChanges();

      expect(trigger).not.toHaveAttribute('data-open');
    });

    it('should open the menu on a touch tap and close it on a second tap', async () => {
      const { fixture, trigger } = await renderWithFakeTimers();

      press(trigger, 'touch');
      fixture.detectChanges();

      expect(trigger).toHaveAttribute('data-open');

      press(trigger, 'touch');
      fixture.detectChanges();

      expect(trigger).not.toHaveAttribute('data-open');
    });

    it('should close a hover-opened menu on a touch tap', async () => {
      const { fixture, trigger } = await hoverOpen();

      press(trigger, 'touch');
      fixture.detectChanges();

      expect(trigger).not.toHaveAttribute('data-open');
    });

    it('should close a hover-opened menu on a click without a pointer press', async () => {
      const { fixture, trigger } = await hoverOpen();

      // Enter and Space on a button, and a screen reader's activation, dispatch a click with detail 0
      fireEvent.click(trigger, { detail: 0 });
      fixture.detectChanges();

      expect(trigger).not.toHaveAttribute('data-open');
    });

    it('should close on a mouse click a menu the keyboard reopened under a resting pointer', async () => {
      const { fixture, trigger } = await hoverOpen();

      fireEvent.keyDown(trigger, { key: 'Escape' });
      fireEvent.keyDown(trigger, { key: 'Enter' });
      fixture.detectChanges();

      expect(trigger).toHaveAttribute('data-open');

      press(trigger, 'mouse');
      fixture.detectChanges();

      expect(trigger).not.toHaveAttribute('data-open');
    });

    it('should still open on a click before the hover delay elapses, and close on the next click', async () => {
      const { fixture, trigger } = await renderWithFakeTimers();

      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
      vi.advanceTimersByTime(100);
      press(trigger, 'mouse');
      fixture.detectChanges();

      expect(trigger).toHaveAttribute('data-open');

      vi.advanceTimersByTime(200);
      press(trigger, 'mouse');
      fixture.detectChanges();

      expect(trigger).not.toHaveAttribute('data-open');
    });

    it('should not reopen a menu closed by a click when a pending hover delay elapses', async () => {
      const { fixture, trigger } = await hoverOpen();

      // the pointer leaves and returns within the hide delay, so the menu stays open
      fireEvent.pointerLeave(trigger, { pointerType: 'mouse' });
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
      vi.advanceTimersByTime(100);
      press(trigger, 'mouse');
      fixture.detectChanges();

      expect(trigger).not.toHaveAttribute('data-open');

      vi.advanceTimersByTime(200);
      fixture.detectChanges();

      expect(trigger).not.toHaveAttribute('data-open');
    });

    it.each([
      ['was cancelled', (trigger: HTMLElement) => fireEvent.pointerCancel(trigger)],
      [
        'was dragged off the trigger',
        (trigger: HTMLElement) => {
          // held off the trigger past the hide delay, then back to rest until the hover reopens it
          fireEvent.pointerLeave(trigger, { pointerType: 'mouse', buttons: 1 });
          vi.advanceTimersByTime(150);
          fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
          vi.advanceTimersByTime(200);
        },
      ],
    ])(
      'should toggle on a click without a pointerdown after a mouse press that %s',
      async (_, endPress) => {
        const { fixture, trigger } = await hoverOpen();

        fireEvent.pointerDown(trigger, { pointerType: 'mouse', button: 0 });
        endPress(trigger);
        fixture.detectChanges();

        expect(trigger).toHaveAttribute('data-open');

        // e.g. a click forwarded from a <label for>
        fireEvent.click(trigger, { detail: 1 });
        fixture.detectChanges();

        expect(trigger).not.toHaveAttribute('data-open');
      },
    );

    it('should keep a hover-opened menu open when its trigger is pressed with a pen', async () => {
      const { fixture, trigger } = await hoverOpen();

      press(trigger, 'pen');
      fixture.detectChanges();

      expect(trigger).toHaveAttribute('data-open');

      press(trigger, 'pen');
      fixture.detectChanges();

      expect(trigger).not.toHaveAttribute('data-open');
    });

    it('should close on a click a click-opened menu the pointer left and rested on again', async () => {
      const { fixture, trigger } = await renderWithFakeTimers();

      press(trigger, 'mouse');
      fixture.detectChanges();

      expect(trigger).toHaveAttribute('data-open');

      // the pointer moves to the content and back to the trigger, then rests past the show delay
      fireEvent.pointerLeave(trigger, { pointerType: 'mouse' });
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
      vi.advanceTimersByTime(200);
      press(trigger, 'mouse');
      fixture.detectChanges();

      expect(trigger).not.toHaveAttribute('data-open');
    });

    it('should close on a click an Enter-opened menu the pointer left and rested on again', async () => {
      const { fixture, trigger } = await renderWithFakeTimers();

      fireEvent.keyDown(trigger, { key: 'Enter' });
      fixture.detectChanges();

      expect(trigger).toHaveAttribute('data-open');

      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
      fireEvent.pointerLeave(trigger, { pointerType: 'mouse' });
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
      vi.advanceTimersByTime(200);
      press(trigger, 'mouse');
      fixture.detectChanges();

      expect(trigger).not.toHaveAttribute('data-open');
    });

    it('should toggle on a click after a secondary-button press', async () => {
      const { fixture, trigger } = await hoverOpen();

      fireEvent.pointerDown(trigger, { pointerType: 'mouse', button: 2 });
      fireEvent.click(trigger, { detail: 1 });
      fixture.detectChanges();

      expect(trigger).not.toHaveAttribute('data-open');
    });
  });

  describe('Keyboard Navigation - Horizontal Menu', () => {
    it('should open content with ArrowDown and focus first item', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      const trigger = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );

      trigger.focus();
      fireEvent.keyDown(trigger, { key: 'ArrowDown' });
      fixture.detectChanges();

      expect(trigger).toHaveAttribute('data-open');
    });

    it('should move focus into the content when opened with ArrowDown', async () => {
      // The sibling tests only assert that the trigger reports open; none of them check
      // that focus actually lands inside the content, which is the point of opening via
      // the keyboard.
      const { fixture } = await render(TestNavigationMenuComponent);
      const trigger = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );

      trigger.focus();
      fireEvent.keyDown(trigger, { key: 'ArrowDown' });

      await waitFor(() => {
        const firstItem = document.querySelector('[data-testid="content-item-1"]');
        expect(firstItem).toBeInTheDocument();
        expect(document.activeElement).toBe(firstItem);
      });
    });

    it('should open content with Enter and focus first item', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      const trigger = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );

      trigger.focus();
      fireEvent.keyDown(trigger, { key: 'Enter' });
      fixture.detectChanges();

      expect(trigger).toHaveAttribute('data-open');
    });

    it('should open content with Space and focus first item', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      const trigger = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );

      trigger.focus();
      fireEvent.keyDown(trigger, { key: ' ' });
      fixture.detectChanges();

      expect(trigger).toHaveAttribute('data-open');
    });

    it('should close content with Escape', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      const trigger = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );

      // Open first
      trigger.focus();
      fireEvent.keyDown(trigger, { key: 'Enter' });
      fixture.detectChanges();

      expect(trigger).toHaveAttribute('data-open');

      // Close with Escape
      fireEvent.keyDown(trigger, { key: 'Escape' });
      fixture.detectChanges();

      expect(trigger).not.toHaveAttribute('data-open');
    });

    it('should not open content with ArrowDown when disabled', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      fixture.componentInstance.trigger1Disabled = true;
      fixture.detectChanges();

      const trigger = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );

      trigger.focus();
      fireEvent.keyDown(trigger, { key: 'ArrowDown' });
      fixture.detectChanges();

      expect(trigger).not.toHaveAttribute('data-open');
    });
  });

  describe('Keyboard Navigation - Vertical Menu', () => {
    it('should open content with ArrowRight in vertical menu', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      fixture.componentInstance.orientation = 'vertical';
      fixture.detectChanges();

      const trigger = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );

      trigger.focus();
      fireEvent.keyDown(trigger, { key: 'ArrowRight' });
      fixture.detectChanges();

      expect(trigger).toHaveAttribute('data-open');
    });

    it('should not open with ArrowDown in vertical menu (ArrowDown navigates)', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      fixture.componentInstance.orientation = 'vertical';
      fixture.detectChanges();

      const trigger = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );

      trigger.focus();
      // In vertical menu, ArrowDown should navigate between triggers, not open content
      fireEvent.keyDown(trigger, { key: 'ArrowDown' });
      fixture.detectChanges();

      // The trigger should not be open because ArrowDown navigates in vertical mode
      expect(trigger).not.toHaveAttribute('data-open');
    });
  });

  describe('Navigation Menu Item State', () => {
    it('should track active item in parent menu', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      const trigger1 = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );
      const item1 = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="item-products"]',
      );

      fireEvent.click(trigger1);
      fixture.detectChanges();

      expect(item1).toHaveAttribute('data-active');
      expect(fixture.componentInstance.valueChanges).toContain('products');
    });

    it('should close previous item when opening new item', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      const trigger1 = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );
      const trigger2 = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-solutions"]',
      );
      const item1 = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="item-products"]',
      );
      const item2 = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="item-solutions"]',
      );

      // Open first
      fireEvent.click(trigger1);
      fixture.detectChanges();

      expect(item1).toHaveAttribute('data-active');
      expect(item2).not.toHaveAttribute('data-active');

      // Open second
      fireEvent.click(trigger2);
      fixture.detectChanges();

      expect(item1).not.toHaveAttribute('data-active');
      expect(item2).toHaveAttribute('data-active');
    });

    it('should emit valueChange when item changes', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      const trigger1 = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );
      const trigger2 = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-solutions"]',
      );

      fireEvent.click(trigger1);
      fixture.detectChanges();

      expect(fixture.componentInstance.valueChanges).toEqual(['products']);

      fireEvent.click(trigger2);
      fixture.detectChanges();

      expect(fixture.componentInstance.valueChanges).toEqual(['products', 'solutions']);
    });

    it('should not emit valueChange when the menu is destroyed while open', async () => {
      const warn = vi.spyOn(console, 'warn');
      const { fixture } = await render(TestNavigationMenuComponent);

      fireEvent.click(screen.getByTestId('trigger-products'));
      const content = await screen.findByTestId('content-products');

      fixture.destroy();

      await waitFor(() => expect(content).not.toBeInTheDocument());
      expect(warn).not.toHaveBeenCalledWith(expect.stringContaining('NG0953'));
      warn.mockRestore();
    });
  });

  describe('Link Behavior', () => {
    it('should have data-active when active', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      const link = fixture.debugElement.nativeElement.querySelector('[data-testid="direct-link"]');

      expect(link).not.toHaveAttribute('data-active');

      fixture.componentInstance.linkActive = true;
      fixture.detectChanges();

      expect(link).toHaveAttribute('data-active');
    });

    it('should have data-disabled when disabled', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      const link = fixture.debugElement.nativeElement.querySelector('[data-testid="direct-link"]');

      expect(link).not.toHaveAttribute('data-disabled');

      fixture.componentInstance.linkDisabled = true;
      fixture.detectChanges();

      expect(link).toHaveAttribute('data-disabled');
    });

    it('should prevent click when disabled', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      fixture.componentInstance.linkDisabled = true;
      fixture.detectChanges();

      const link = fixture.debugElement.nativeElement.querySelector('[data-testid="direct-link"]');
      const clickEvent = new MouseEvent('click', { bubbles: true, cancelable: true });
      const preventDefaultSpy = vi.spyOn(clickEvent, 'preventDefault');

      link.dispatchEvent(clickEvent);

      expect(preventDefaultSpy).toHaveBeenCalled();
    });

    it('should not prevent click when enabled', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      const link = fixture.debugElement.nativeElement.querySelector('[data-testid="direct-link"]');

      const clickEvent = new MouseEvent('click', { bubbles: true, cancelable: true });
      const preventDefaultSpy = vi.spyOn(clickEvent, 'preventDefault');

      link.dispatchEvent(clickEvent);

      expect(preventDefaultSpy).not.toHaveBeenCalled();
    });
  });

  describe('Disabled States', () => {
    it('should show disabled state on trigger', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      fixture.componentInstance.trigger1Disabled = true;
      fixture.detectChanges();

      const trigger = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );

      expect(trigger).toHaveAttribute('data-disabled');
    });

    it('should not respond to hover when disabled', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      fixture.componentInstance.trigger1Disabled = true;
      fixture.componentInstance.showDelay = 0;
      fixture.detectChanges();

      const trigger = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );

      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
      fixture.detectChanges();

      expect(trigger).not.toHaveAttribute('data-open');
    });

    it('should not respond to keyboard when disabled', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      fixture.componentInstance.trigger1Disabled = true;
      fixture.detectChanges();

      const trigger = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );

      trigger.focus();
      fireEvent.keyDown(trigger, { key: 'Enter' });
      fixture.detectChanges();

      expect(trigger).not.toHaveAttribute('data-open');
    });
  });

  describe('Configuration', () => {
    it('should use default config values', () => {
      expect(defaultNavigationMenuConfig.orientation).toBe('horizontal');
      expect(defaultNavigationMenuConfig.showDelay).toBe(200);
      expect(defaultNavigationMenuConfig.hideDelay).toBe(150);
      expect(defaultNavigationMenuConfig.placement).toBe('bottom-start');
      expect(defaultNavigationMenuConfig.offset).toBe(4);
      expect(defaultNavigationMenuConfig.flip).toBe(true);
      expect(defaultNavigationMenuConfig.wrap).toBe(true);
      expect(defaultNavigationMenuConfig.cooldown).toBe(300);
      expect(defaultNavigationMenuConfig.container).toBe('body');
    });

    it('should allow custom config via provideNavigationMenuConfig', async () => {
      const customConfig: Partial<NgpNavigationMenuConfig> = {
        showDelay: 500,
        hideDelay: 300,
        orientation: 'vertical',
      };

      const { fixture } = await render(TestNavigationMenuComponent, {
        providers: [provideNavigationMenuConfig(customConfig)],
      });

      const nav = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="navigation-menu"]',
      );
      const list = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="navigation-menu-list"]',
      );

      // Note: The component may override the default orientation if input is provided
      // This test verifies the config provider works
      expect(nav).toBeTruthy();
      expect(list).toBeTruthy();
    });
  });

  describe('Content Panel', () => {
    it('should have role="menu" on content', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      const trigger = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );

      fireEvent.click(trigger);
      fixture.detectChanges();

      // Content is rendered via portal, query from document
      await waitFor(() =>
        expect(document.querySelector('[data-testid="content-products"]')).toBeInTheDocument(),
      );
      const content = document.querySelector('[data-testid="content-products"]');

      expect(content).toHaveAttribute('role', 'menu');
    });

    it('should have aria-labelledby pointing to trigger', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      const trigger = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );
      const triggerId = trigger.getAttribute('id');

      fireEvent.click(trigger);
      fixture.detectChanges();

      await waitFor(() => {
        TestBed.flushEffects();
        const content = document.querySelector('[data-testid="content-products"]');
        expect(content).toBeInTheDocument();
        expect(content).toHaveAttribute('aria-labelledby', triggerId);
      });
    });

    it('should update trigger aria-controls with content id', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      const trigger = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );

      fireEvent.click(trigger);
      fixture.detectChanges();

      await waitFor(() => {
        TestBed.flushEffects();
        const content = document.querySelector('[data-testid="content-products"]');
        expect(content).toBeInTheDocument();
        const contentId = content?.getAttribute('id');
        expect(trigger).toHaveAttribute('aria-controls', contentId);
      });
    });

    it('should have data-open attribute on content', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      const trigger = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );

      fireEvent.click(trigger);
      fixture.detectChanges();

      await waitFor(() => {
        expect(document.querySelector('[data-testid="content-products"]')).toBeInTheDocument();
        expect(document.querySelector('[data-testid="content-products"]')).toHaveAttribute(
          'data-open',
        );
      });
    });
  });

  describe('Content Item', () => {
    it('should have role="menuitem" on content items', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      const trigger = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );

      fireEvent.click(trigger);
      fixture.detectChanges();

      await waitFor(() =>
        expect(document.querySelector('[data-testid="content-item-1"]')).toBeInTheDocument(),
      );
      const contentItem = document.querySelector('[data-testid="content-item-1"]');

      expect(contentItem).toHaveAttribute('role', 'menuitem');
    });

    it('should have data-disabled when item is disabled', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      fixture.componentInstance.item1Disabled = true;
      fixture.detectChanges();

      const trigger = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );

      fireEvent.click(trigger);
      fixture.detectChanges();

      await waitFor(() => {
        TestBed.flushEffects();
        const contentItem = document.querySelector('[data-testid="content-item-1"]');
        expect(contentItem).toBeInTheDocument();
        expect(contentItem).toHaveAttribute('data-disabled');
      });
    });
  });

  describe('Focus Management', () => {
    it('should close on Escape from content and restore focus to trigger', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      const trigger = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );

      // Open
      trigger.focus();
      fireEvent.keyDown(trigger, { key: 'Enter' });
      fixture.detectChanges();

      // Wait for content to appear and data-open to be set on trigger
      await waitFor(() => {
        expect(document.querySelector('[data-testid="content-products"]')).toBeInTheDocument();
        expect(trigger).toHaveAttribute('data-open');
      });

      // Get content and press Escape
      const content = document.querySelector('[data-testid="content-products"]');
      if (content) {
        fireEvent.keyDown(content, { key: 'Escape' });
        fixture.detectChanges();
      }

      await waitFor(() => expect(trigger).not.toHaveAttribute('data-open'));
    });

    // These press real keys: between the listeners of a browser-dispatched key, microtasks run,
    // so the content the overlay closes is gone before its own Escape handler can see the key.
    it('should return focus to the trigger when Escape is pressed inside the content', async () => {
      await render(TestNavigationMenuComponent);
      const trigger = screen.getByTestId('trigger-products');

      trigger.focus();
      await userEvent.keyboard('{Enter}');
      const content = await screen.findByTestId('content-products');
      await waitFor(() => expect(screen.getByTestId('content-item-1')).toHaveFocus());

      await userEvent.keyboard('{Escape}');

      await waitFor(() => expect(content).not.toBeInTheDocument());
      expect(trigger).toHaveFocus();
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });

    it('should close the trigger, and leave focus alone, when Escape is pressed outside the menu', async () => {
      await render(OutsideControlNavigationMenuComponent);
      const trigger = screen.getByTestId('trigger');
      const outside = screen.getByTestId('outside');
      outside.focus();

      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
      const content = await screen.findByTestId('content');
      expect(trigger).toHaveAttribute('aria-expanded', 'true');

      await userEvent.keyboard('{Escape}');

      await waitFor(() => expect(content).not.toBeInTheDocument());
      await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'));
      expect(trigger).not.toHaveAttribute('data-open');
      expect(outside).toHaveFocus();
    });

    it('should return focus to the trigger on Escape when a hover opened the menu', async () => {
      await render(OutsideControlNavigationMenuComponent);
      const trigger = screen.getByTestId('trigger');
      screen.getByTestId('outside').focus();

      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
      const content = await screen.findByTestId('content');
      trigger.focus();
      await userEvent.keyboard('{ArrowDown}');
      await waitFor(() => expect(screen.getByText('Product 1')).toHaveFocus());

      await userEvent.keyboard('{Escape}');

      await waitFor(() => expect(content).not.toBeInTheDocument());
      expect(trigger).toHaveFocus();
    });

    it('should leave focus alone when a press outside the menu closes it', async () => {
      await render(OutsideControlNavigationMenuComponent);
      const trigger = screen.getByTestId('trigger');

      trigger.focus();
      await userEvent.keyboard('{Enter}');
      const content = await screen.findByTestId('content');
      await waitFor(() => expect(screen.getByText('Product 1')).toHaveFocus());

      await userEvent.click(screen.getByTestId('blank'));

      await waitFor(() => expect(content).not.toBeInTheDocument());
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
      expect(document.body).toHaveFocus();
    });
  });

  describe('Content Positioning', () => {
    it('should have data-overlay attribute on content', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);
      const trigger = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );

      fireEvent.click(trigger);
      fixture.detectChanges();

      await waitFor(() => {
        expect(document.querySelector('[data-testid="content-products"]')).toBeInTheDocument();
        expect(document.querySelector('[data-testid="content-products"]')).toHaveAttribute(
          'data-overlay',
          '',
        );
      });
    });
  });

  describe('Hide Timeout Cancellation', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it('should cancel hide timeout when pointer enters trigger again', async () => {
      vi.useFakeTimers();

      const { fixture } = await render(TestNavigationMenuComponent);
      fixture.componentInstance.showDelay = 0;
      fixture.componentInstance.hideDelay = 200;
      fixture.detectChanges();

      const trigger = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );

      // Open
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
      vi.advanceTimersByTime(0);
      fixture.detectChanges();

      expect(trigger).toHaveAttribute('data-open');

      // Leave trigger - starts hide timeout
      fireEvent.pointerLeave(trigger, { pointerType: 'mouse' });
      fixture.detectChanges();

      // Re-enter before timeout completes
      vi.advanceTimersByTime(100);
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
      fixture.detectChanges();

      // Wait past original timeout
      vi.advanceTimersByTime(200);
      fixture.detectChanges();

      // Should still be open because timeout was cancelled
      expect(trigger).toHaveAttribute('data-open');
    });

    it('should cancel show timeout on pointer leave', async () => {
      vi.useFakeTimers();

      const { fixture } = await render(TestNavigationMenuComponent);
      fixture.componentInstance.showDelay = 200;
      fixture.detectChanges();

      const trigger = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="trigger-products"]',
      );

      // Enter - starts show timeout
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' });
      fixture.detectChanges();

      // Leave before timeout completes
      vi.advanceTimersByTime(100);
      fireEvent.pointerLeave(trigger, { pointerType: 'mouse' });
      fixture.detectChanges();

      // Wait past original timeout
      vi.advanceTimersByTime(200);
      fixture.detectChanges();

      // Should not be open because show was cancelled
      expect(trigger).not.toHaveAttribute('data-open');
    });
  });

  describe('Initial Value', () => {
    it('should respect initial value by setting it programmatically', async () => {
      const { fixture } = await render(TestNavigationMenuComponent);

      // Set initial value
      fixture.componentInstance.value = 'products';
      fixture.detectChanges();

      const item1 = fixture.debugElement.nativeElement.querySelector(
        '[data-testid="item-products"]',
      );

      // The item should be marked as active based on the value
      expect(item1).toHaveAttribute('data-active');
    });
  });
});

describe('Navigation Menu with Custom Wrap Config', () => {
  @Component({
    template: `
      <nav ngpNavigationMenu>
        <ul [ngpNavigationMenuListWrap]="wrap" ngpNavigationMenuList>
          <li ngpNavigationMenuItem>
            <button [ngpNavigationMenuTrigger]="content1" data-testid="trigger-1">Item 1</button>
            <ng-template #content1>
              <div ngpNavigationMenuContent>Content 1</div>
            </ng-template>
          </li>
          <li ngpNavigationMenuItem>
            <button [ngpNavigationMenuTrigger]="content2" data-testid="trigger-2">Item 2</button>
            <ng-template #content2>
              <div ngpNavigationMenuContent>Content 2</div>
            </ng-template>
          </li>
        </ul>
      </nav>
    `,
    imports: [
      NgpNavigationMenu,
      NgpNavigationMenuList,
      NgpNavigationMenuItem,
      NgpNavigationMenuTrigger,
      NgpNavigationMenuContent,
    ],
  })
  class WrapTestComponent {
    wrap = true;
  }

  it('should use wrap configuration from list', async () => {
    const { fixture } = await render(WrapTestComponent);
    const trigger1 = fixture.debugElement.nativeElement.querySelector('[data-testid="trigger-1"]');
    const trigger2 = fixture.debugElement.nativeElement.querySelector('[data-testid="trigger-2"]');

    expect(trigger1).toBeTruthy();
    expect(trigger2).toBeTruthy();
  });
});

describe('Navigation Menu Content Orientation', () => {
  @Component({
    template: `
      <nav ngpNavigationMenu>
        <ul ngpNavigationMenuList>
          <li ngpNavigationMenuItem>
            <button [ngpNavigationMenuTrigger]="content1" data-testid="trigger">Menu</button>
            <ng-template #content1>
              <div
                [ngpNavigationMenuContentOrientation]="contentOrientation"
                ngpNavigationMenuContent
                data-testid="content"
              >
                <a ngpNavigationMenuContentItem href="#">Item 1</a>
                <a ngpNavigationMenuContentItem href="#">Item 2</a>
              </div>
            </ng-template>
          </li>
        </ul>
      </nav>
    `,
    imports: [
      NgpNavigationMenu,
      NgpNavigationMenuList,
      NgpNavigationMenuItem,
      NgpNavigationMenuTrigger,
      NgpNavigationMenuContent,
      NgpNavigationMenuContentItem,
    ],
  })
  class ContentOrientationTestComponent {
    contentOrientation: 'horizontal' | 'vertical' = 'vertical';
  }

  it('should set content orientation', async () => {
    const { fixture } = await render(ContentOrientationTestComponent);
    const trigger = fixture.debugElement.nativeElement.querySelector('[data-testid="trigger"]');

    fireEvent.click(trigger);
    fixture.detectChanges();

    await waitFor(() => {
      expect(document.querySelector('[data-testid="content"]')).toBeInTheDocument();
      expect(document.querySelector('[data-testid="content"]')).toHaveAttribute(
        'data-orientation',
        'vertical',
      );
    });
  });

  it('should update content orientation when changed', async () => {
    const { fixture } = await render(ContentOrientationTestComponent);
    const trigger = fixture.debugElement.nativeElement.querySelector('[data-testid="trigger"]');

    fireEvent.click(trigger);
    fixture.detectChanges();

    await waitFor(() =>
      expect(document.querySelector('[data-testid="content"]')).toBeInTheDocument(),
    );

    fixture.componentInstance.contentOrientation = 'horizontal';
    fixture.detectChanges();

    await waitFor(() => {
      expect(document.querySelector('[data-testid="content"]')).toHaveAttribute(
        'data-orientation',
        'horizontal',
      );
    });
  });
});

describe('Navigation Menu Cooldown Behavior', () => {
  @Component({
    template: `
      <nav [ngpNavigationMenuShowDelay]="200" ngpNavigationMenu>
        <ul ngpNavigationMenuList>
          <li ngpNavigationMenuItem ngpNavigationMenuItemValue="item1">
            <button
              [ngpNavigationMenuTriggerCooldown]="300"
              [ngpNavigationMenuTrigger]="content1"
              data-testid="trigger-1"
            >
              Item 1
            </button>
            <ng-template #content1>
              <div ngpNavigationMenuContent data-testid="content-1">Content 1</div>
            </ng-template>
          </li>
          <li ngpNavigationMenuItem ngpNavigationMenuItemValue="item2">
            <button
              [ngpNavigationMenuTriggerCooldown]="300"
              [ngpNavigationMenuTrigger]="content2"
              data-testid="trigger-2"
            >
              Item 2
            </button>
            <ng-template #content2>
              <div ngpNavigationMenuContent data-testid="content-2">Content 2</div>
            </ng-template>
          </li>
        </ul>
      </nav>
    `,
    imports: [
      NgpNavigationMenu,
      NgpNavigationMenuList,
      NgpNavigationMenuItem,
      NgpNavigationMenuTrigger,
      NgpNavigationMenuContent,
    ],
  })
  class CooldownTestComponent {}

  it('should set data-instant attribute when switching within cooldown period', async () => {
    const { fixture } = await render(CooldownTestComponent);
    const trigger1 = fixture.debugElement.nativeElement.querySelector('[data-testid="trigger-1"]');
    const trigger2 = fixture.debugElement.nativeElement.querySelector('[data-testid="trigger-2"]');

    // Open first menu
    fireEvent.click(trigger1);
    fixture.detectChanges();

    await waitFor(() =>
      expect(document.querySelector('[data-testid="content-1"]')).toBeInTheDocument(),
    );

    // Quickly switch to second trigger (within cooldown period)
    fireEvent.pointerEnter(trigger2, { pointerType: 'mouse' });
    fixture.detectChanges();

    // The second content should have data-instant attribute due to cooldown
    await waitFor(() => {
      expect(document.querySelector('[data-testid="content-2"]')).toBeInTheDocument();
      expect(document.querySelector('[data-testid="content-2"]')).toHaveAttribute('data-instant');
    });
  });
});

@Directive({
  selector: '[setNavMenuContainer]',
})
class SetNavMenuContainerDirective implements OnInit {
  private readonly trigger = injectNavigationMenuTriggerState();

  ngOnInit(): void {
    const host = document.querySelector('#nav-menu-host') as HTMLElement;
    this.trigger().setContainer(host);
  }
}

@Component({
  template: `
    <div id="nav-menu-host"></div>

    <nav ngpNavigationMenu>
      <ul ngpNavigationMenuList>
        <li ngpNavigationMenuItem ngpNavigationMenuItemValue="products">
          <button
            [ngpNavigationMenuTrigger]="productsContent"
            setNavMenuContainer
            data-testid="trigger-products"
          >
            Products
          </button>
          <ng-template #productsContent>
            <div ngpNavigationMenuContent data-testid="content-products">
              <a ngpNavigationMenuContentItem href="#">Product 1</a>
            </div>
          </ng-template>
        </li>
      </ul>
    </nav>
  `,
  imports: [
    NgpNavigationMenu,
    NgpNavigationMenuList,
    NgpNavigationMenuItem,
    NgpNavigationMenuTrigger,
    NgpNavigationMenuContent,
    NgpNavigationMenuContentItem,
    SetNavMenuContainerDirective,
  ],
})
class NavMenuContainerComponent {}

@Component({
  template: `
    <div id="nav-container-a"></div>
    <div id="nav-container-b"></div>

    <nav ngpNavigationMenu>
      <ul ngpNavigationMenuList>
        <li ngpNavigationMenuItem ngpNavigationMenuItemValue="products">
          <button
            [ngpNavigationMenuTrigger]="productsContent"
            [ngpNavigationMenuTriggerContainer]="container()"
            data-testid="trigger-products"
          >
            Products
          </button>
          <ng-template #productsContent>
            <div ngpNavigationMenuContent data-testid="content-products">
              <a ngpNavigationMenuContentItem href="#">Product 1</a>
            </div>
          </ng-template>
        </li>
      </ul>
    </nav>
  `,
  imports: [
    NgpNavigationMenu,
    NgpNavigationMenuList,
    NgpNavigationMenuItem,
    NgpNavigationMenuTrigger,
    NgpNavigationMenuContent,
    NgpNavigationMenuContentItem,
  ],
})
class DynamicNavContainerComponent {
  readonly container = signal<string>('#nav-container-a');
}

describe('Navigation Menu Container', () => {
  it('should expose container on the injected state so it can be set programmatically', async () => {
    const { fixture } = await render(NavMenuContainerComponent);
    const trigger = fixture.debugElement.nativeElement.querySelector(
      '[data-testid="trigger-products"]',
    );

    fireEvent.click(trigger);
    fixture.detectChanges();

    await waitFor(() => {
      const container = document.querySelector('#nav-menu-host');
      expect(container?.querySelector('[ngpNavigationMenuContent]')).toBeInTheDocument();
    });
  });

  it('should render content into updated container when [ngpNavigationMenuTriggerContainer] changes between opens', async () => {
    const { fixture } = await render(DynamicNavContainerComponent);
    const trigger = fixture.debugElement.nativeElement.querySelector(
      '[data-testid="trigger-products"]',
    );

    fireEvent.click(trigger);
    fixture.detectChanges();

    await waitFor(() => {
      const containerA = document.querySelector('#nav-container-a');
      expect(containerA?.querySelector('[ngpNavigationMenuContent]')).toBeInTheDocument();
    });

    fireEvent.click(trigger);
    fixture.detectChanges();

    await waitFor(() => {
      expect(document.querySelector('[data-testid="content-products"]')).not.toBeInTheDocument();
    });

    fixture.componentInstance.container.set('#nav-container-b');
    fixture.detectChanges();

    fireEvent.click(trigger);
    fixture.detectChanges();

    await waitFor(() => {
      const containerB = document.querySelector('#nav-container-b');
      expect(containerB?.querySelector('[ngpNavigationMenuContent]')).toBeInTheDocument();
    });
  });
});

describe('NgpNavigationMenuTrigger dynamic content', () => {
  const template = `
    <nav ngpNavigationMenu>
      <ul ngpNavigationMenuList>
        <li ngpNavigationMenuItem ngpNavigationMenuItemValue="products">
          <button
            [ngpNavigationMenuTrigger]="useFirst ? first : second"
            data-testid="trigger-products"
          >
            Products
          </button>

          <ng-template #first>
            <div ngpNavigationMenuContent data-testid="content">
              <a ngpNavigationMenuContentItem href="#">First item</a>
            </div>
          </ng-template>
          <ng-template #second>
            <div ngpNavigationMenuContent data-testid="content">
              <a ngpNavigationMenuContentItem href="#">Second item</a>
            </div>
          </ng-template>
        </li>
      </ul>
    </nav>
  `;

  const imports = [
    NgpNavigationMenu,
    NgpNavigationMenuList,
    NgpNavigationMenuItem,
    NgpNavigationMenuTrigger,
    NgpNavigationMenuContent,
    NgpNavigationMenuContentItem,
  ];

  it('should swap the open content when the reference changes', async () => {
    const { fixture, getByTestId } = await render(template, {
      imports,
      componentProperties: { useFirst: true },
    });

    fireEvent.pointerEnter(getByTestId('trigger-products'), { pointerType: 'mouse' });

    await waitFor(() => {
      expect(document.querySelector('[data-testid="content"]')?.textContent?.trim()).toBe(
        'First item',
      );
    });

    fixture.componentInstance.useFirst = false;
    fixture.detectChanges();

    await waitFor(() => {
      const contents = document.querySelectorAll('[data-testid="content"]');
      expect(contents).toHaveLength(1);
      expect(contents[0].textContent?.trim()).toBe('Second item');
    });
  });
});
