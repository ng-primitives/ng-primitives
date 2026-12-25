import { DOCUMENT } from '@angular/common';
import {
  ApplicationRef,
  Component,
  ComponentRef,
  inject,
  OnDestroy,
  PLATFORM_ID,
  signal,
  viewChild,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { fireEvent, render, waitFor } from '@testing-library/angular';
import {
  injectToastContext,
  NgpToast,
  NgpToastManager,
  NgpToastOptions,
  provideToastConfig,
} from 'ng-primitives/toast';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';

interface ToastContext {
  label: string;
}

/** Labels of the toasts whose view has been destroyed. */
const destroyedToasts: string[] = [];

@Component({
  selector: 'test-toast',
  hostDirectives: [NgpToast],
  template: `
    <span>{{ context.label }}</span>
    <button class="dismiss" (click)="dismiss()">Dismiss</button>
  `,
  styles: `
    :host {
      display: block;
      height: 40px;
    }
  `,
})
class TestToast implements OnDestroy {
  private readonly manager = inject(NgpToastManager);
  private readonly toast = inject(NgpToast);
  protected readonly context = injectToastContext<ToastContext>();

  dismiss(): void {
    this.manager.dismiss(this.toast);
  }

  ngOnDestroy(): void {
    destroyedToasts.push(this.context.label);
  }
}

@Component({
  selector: 'test-toast-host',
  template: ``,
})
class ToastHost {
  readonly manager = inject(NgpToastManager);

  show(label: string, options: NgpToastOptions = {}) {
    return this.manager.show(TestToast, { context: { label }, ...options });
  }
}

@Component({ selector: 'test-app-root', template: '' })
class TestAppRoot {}

@Component({ selector: 'test-scoped-toasts', template: '', providers: [NgpToastManager] })
class ScopedToasts {
  readonly manager = inject(NgpToastManager);
}

@Component({
  template: `
    @if (show()) {
      <test-scoped-toasts />
    }
  `,
  imports: [ScopedToasts],
})
class ScopedToastsHost {
  readonly show = signal(true);
  readonly scoped = viewChild.required(ScopedToasts);
}

async function renderHost(config: Parameters<typeof provideToastConfig>[0] = {}) {
  const view = await render(ToastHost, { providers: [provideToastConfig(config)] });
  return view.fixture.componentInstance;
}

function containers(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('[data-ngp-toast-container]'));
}

function toasts(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('test-toast'));
}

function toastWithLabel(label: string): HTMLElement {
  const toast = toasts().find(t => t.textContent?.includes(label));
  expect(toast).toBeTruthy();
  return toast!;
}

// The toasts only pause for keyboard focus, and Chromium counts a scripted focus as
// `:focus-visible` only after a key press, so a click left by an earlier test would otherwise
// make the focus look like pointer focus. Pressed before the toast's timer starts, as the
// round trip can outlast a short duration.
function useKeyboardModality(): Promise<void> {
  return userEvent.keyboard('{Shift}');
}

function wait(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

afterEach(() => {
  // Toasts are portaled to document.body and outlive the fixture in browser mode.
  containers().forEach(c => c.remove());
  vi.restoreAllMocks();
});

describe('NgpToastManager behaviour', () => {
  describe('config providers', () => {
    it('uses the configured placement when show() does not specify one', async () => {
      const host = await renderHost({ placement: 'bottom-center', persistent: true });
      host.show('A');

      await waitFor(() => {
        const container = document.querySelector('[data-ngp-toast-container="bottom-center"]');
        expect(container).toBeTruthy();
        const toast = container!.querySelector('test-toast');
        expect(toast).toHaveAttribute('data-position-x', 'center');
        expect(toast).toHaveAttribute('data-position-y', 'bottom');
      });
    });

    it('positions the container from the configured offsets and exposes the configured gap', async () => {
      const host = await renderHost({
        placement: 'top-end',
        offsetTop: 16,
        offsetRight: 20,
        gap: 12,
        persistent: true,
      });
      host.show('A');

      await waitFor(() => expect(toasts().length).toBe(1));
      const container = containers()[0];
      expect(container.style.top).toBe('16px');
      expect(container.style.right).toBe('20px');
      expect(container.style.getPropertyValue('--ngp-toast-gap')).toBe('12px');
      expect(toasts()[0].style.getPropertyValue('--ngp-toast-gap')).toBe('12px');
    });
  });

  describe('live regions', () => {
    it('adds a container for every placement before the first toast', async () => {
      await renderHost({ placement: 'bottom-start', ariaLive: 'polite' });

      expect(containers().map(c => c.dataset['ngpToastContainer'])).toEqual([
        'bottom-start',
        'top-start',
        'top-center',
        'top-end',
        'bottom-center',
        'bottom-end',
      ]);
      for (const container of containers()) {
        expect(container.parentElement).toBe(document.body);
        expect(container).toHaveAttribute('role', 'status');
        expect(container).toHaveAttribute('aria-live', 'polite');
        expect(container).toHaveAttribute('aria-label', 'Notifications (F6)');
        expect(container.children).toHaveLength(0);
      }
    });

    it('shows a toast in the container created ahead of it, whatever its placement', async () => {
      const host = await renderHost({ persistent: true });
      const container = document.querySelector('[data-ngp-toast-container="bottom-center"]')!;

      host.show('A', { placement: 'bottom-center' });

      await waitFor(() => expect(toasts().length).toBe(1));
      expect(container.contains(toasts()[0])).toBe(true);
      expect(containers()).toHaveLength(6);
    });

    it('removes the containers when the manager is destroyed', () => {
      TestBed.inject(NgpToastManager);
      expect(containers()).toHaveLength(6);

      TestBed.resetTestingModule();

      expect(containers()).toHaveLength(0);
    });

    describe('with a component-provided manager', () => {
      let root: ComponentRef<TestAppRoot> | undefined;

      afterEach(() => {
        root?.location.nativeElement.remove();
        root?.destroy();
        root = undefined;
      });

      async function renderScoped() {
        destroyedToasts.length = 0;
        const { fixture } = await render(ScopedToastsHost, {
          providers: [provideToastConfig({ persistent: true })],
        });
        // Toasts render in the root component's view container, which outlives the manager.
        const rootElement = document.createElement('test-app-root');
        document.body.appendChild(rootElement);
        root = TestBed.inject(ApplicationRef).bootstrap(TestAppRoot, rootElement);
        const manager = fixture.componentInstance.scoped().manager;
        const destroyManager = () => {
          fixture.componentInstance.show.set(false);
          fixture.detectChanges();
        };
        return { manager, destroyManager };
      }

      it('destroys the open toasts when the manager is destroyed', async () => {
        const { manager, destroyManager } = await renderScoped();
        manager.show(TestToast, { context: { label: 'A' } });
        await waitFor(() => expect(toasts().length).toBe(1));

        destroyManager();

        expect(destroyedToasts).toEqual(['A']);
      });

      it('destroys a closing toast right away when the manager is destroyed', async () => {
        const { manager, destroyManager } = await renderScoped();
        manager.show(TestToast, { context: { label: 'A' } });
        await waitFor(() => expect(toasts().length).toBe(1));

        // Not awaited: the toast is still waiting for its exit animation.
        void manager.dismiss(manager.toasts()[0].instance);
        destroyManager();

        expect(destroyedToasts).toEqual(['A']);
      });
    });

    it('waits for the first toast to add the containers when the document has no body yet', () => {
      const bodiless = document.implementation.createHTMLDocument('');
      bodiless.body.remove();
      TestBed.configureTestingModule({ providers: [{ provide: DOCUMENT, useValue: bodiless }] });

      const manager = TestBed.inject(NgpToastManager);
      expect(bodiless.querySelector('[data-ngp-toast-container]')).toBeNull();

      bodiless.documentElement.appendChild(bodiless.createElement('body'));
      manager.show(TestToast, { context: { label: 'A' }, placement: 'top-end', persistent: true });

      const created = bodiless.body.querySelectorAll('[data-ngp-toast-container]');
      expect(created).toHaveLength(6);
      const container = bodiless.body.querySelector('[data-ngp-toast-container="top-end"]');
      expect(container!.querySelector('test-toast')).not.toBeNull();
    });

    it('does not add the containers on the server', () => {
      TestBed.configureTestingModule({ providers: [{ provide: PLATFORM_ID, useValue: 'server' }] });
      TestBed.inject(NgpToastManager);

      expect(containers()).toHaveLength(0);
    });

    it('shows a toast on the server, where `:hover` is not supported', () => {
      // Domino, the server DOM, throws on `:hover`
      const matches = Element.prototype.matches;
      const spy = vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
        this: Element,
        selector: string,
      ) {
        if (selector.includes(':hover')) {
          throw new Error(':hover is not supported.');
        }
        return matches.call(this, selector);
      });

      try {
        TestBed.configureTestingModule({
          providers: [{ provide: PLATFORM_ID, useValue: 'server' }],
        });
        const manager = TestBed.inject(NgpToastManager);

        expect(() =>
          manager.show(TestToast, { context: { label: 'A' }, persistent: true }),
        ).not.toThrow();
      } finally {
        spy.mockRestore();
      }
    });
  });

  describe('auto-dismiss', () => {
    it('removes the toast after the configured duration', async () => {
      const host = await renderHost({ duration: 50 });
      host.show('A');

      await waitFor(() => expect(toasts().length).toBe(1));
      await waitFor(() => expect(toasts().length).toBe(0));
    });

    it('lets a per-call duration override the configured duration', async () => {
      const host = await renderHost({ duration: 60_000 });
      host.show('A', { duration: 50 });

      await waitFor(() => expect(toasts().length).toBe(1));
      await waitFor(() => expect(toasts().length).toBe(0));
    });

    it('does not auto-dismiss while the container is hovered and resumes on leave', async () => {
      const host = await renderHost({ duration: 60 });
      host.show('A');

      await waitFor(() => expect(toasts().length).toBe(1));
      const container = containers()[0];
      container.dispatchEvent(new MouseEvent('mouseenter'));
      await waitFor(() => expect(toasts()[0]).toHaveAttribute('data-paused'));

      await wait(200);
      expect(toasts().length).toBe(1);

      container.dispatchEvent(new MouseEvent('mouseleave'));
      await waitFor(() => expect(toasts().length).toBe(0));
    });

    it('does not auto-dismiss while focus is inside a toast and resumes once it leaves', async () => {
      const host = await renderHost({ duration: 60 });
      await useKeyboardModality();
      host.show('A');

      await waitFor(() => expect(toasts().length).toBe(1));
      const button = toasts()[0].querySelector<HTMLButtonElement>('.dismiss')!;
      button.focus();
      await waitFor(() => expect(toasts()[0]).toHaveAttribute('data-paused'));
      expect(toasts()[0]).toHaveAttribute('data-expanded', 'true');

      await wait(200);
      expect(toasts().length).toBe(1);

      button.blur();
      await waitFor(() => expect(toasts().length).toBe(0));
    });

    it('stays paused while focus is inside when the toast is updated, then runs the new duration', async () => {
      const host = await renderHost({ duration: 60_000 });
      await useKeyboardModality();
      const ref = host.show('A');

      await waitFor(() => expect(toasts().length).toBe(1));
      const button = toasts()[0].querySelector<HTMLButtonElement>('.dismiss')!;
      button.focus();
      await waitFor(() => expect(toasts()[0]).toHaveAttribute('data-paused'));

      ref.update({ duration: 50 });
      await wait(200);
      expect(toasts().length).toBe(1);
      expect(toasts()[0]).toHaveAttribute('data-paused');

      button.blur();
      await waitFor(() => expect(toasts().length).toBe(0));
    });

    it('keeps the timer paused while focus moves between toasts of the same container', async () => {
      const host = await renderHost({ duration: 60 });
      await useKeyboardModality();
      host.show('A');
      host.show('B');

      await waitFor(() => expect(toasts().length).toBe(2));
      toastWithLabel('A').querySelector<HTMLButtonElement>('.dismiss')!.focus();
      toastWithLabel('B').querySelector<HTMLButtonElement>('.dismiss')!.focus();

      await wait(200);
      expect(toasts().length).toBe(2);
      expect(toastWithLabel('A')).toHaveAttribute('data-paused');
    });

    it('stays paused when the pointer leaves while focus is still inside', async () => {
      const host = await renderHost({ duration: 60 });
      await useKeyboardModality();
      host.show('A');

      await waitFor(() => expect(toasts().length).toBe(1));
      const container = containers()[0];
      container.dispatchEvent(new MouseEvent('mouseenter'));
      toasts()[0].querySelector<HTMLButtonElement>('.dismiss')!.focus();
      container.dispatchEvent(new MouseEvent('mouseleave'));

      await wait(200);
      expect(toasts().length).toBe(1);
      expect(toasts()[0]).toHaveAttribute('data-paused');
    });

    it('resumes the other toasts when the focused one is removed without a focusout', async () => {
      // Safari and Firefox fire no focusout when the focused element is removed
      const swallow = (event: Event) => event.stopImmediatePropagation();
      window.addEventListener('focusout', swallow, { capture: true });

      try {
        const host = await renderHost({ duration: 100 });
        await useKeyboardModality();
        host.show('A', { persistent: true });
        host.show('B');

        await waitFor(() => expect(toasts().length).toBe(2));
        const toast = toastWithLabel('A');
        toast.querySelector<HTMLButtonElement>('.dismiss')!.focus();
        await waitFor(() => expect(toastWithLabel('B')).toHaveAttribute('data-paused'));

        // A swipe hands focus to no other toast, and focus entered from nowhere has nowhere to
        // return to, so it stays in A until A is removed.
        toast.setPointerCapture = vi.fn();
        fireEvent(toast, new PointerEvent('pointerdown', { button: 0, clientX: 0, pointerId: 1 }));
        fireEvent(toast, new PointerEvent('pointermove', { clientX: 200, pointerId: 1 }));
        fireEvent(toast, new PointerEvent('pointerup', { clientX: 200, pointerId: 1 }));

        await waitFor(() => expect(toasts().length).toBe(0));
      } finally {
        window.removeEventListener('focusout', swallow, { capture: true });
      }
    });

    it('collapses a hovered placement once its last toast is dismissed while another placement has toasts', async () => {
      const host = await renderHost({ persistent: true });
      host.show('A', { placement: 'top-end' });
      host.show('B', { placement: 'bottom-end' });

      await waitFor(() => expect(toasts().length).toBe(2));
      const topEnd = containers().find(c => c.dataset['ngpToastContainer'] === 'top-end')!;
      topEnd.dispatchEvent(new MouseEvent('mouseenter'));
      await waitFor(() => expect(toastWithLabel('A')).toHaveAttribute('data-expanded', 'true'));

      // An emptied container fires no mouseleave.
      toastWithLabel('A').querySelector<HTMLButtonElement>('.dismiss')!.click();
      await waitFor(() => expect(toasts().length).toBe(1));

      host.show('C', { placement: 'top-end' });
      await waitFor(() => expect(toastWithLabel('C')).toHaveAttribute('data-expanded', 'false'));
    });

    it('collapses the placement once its focused last toast is dismissed', async () => {
      const host = await renderHost({ persistent: true });
      await useKeyboardModality();
      host.show('A');

      await waitFor(() => expect(toasts().length).toBe(1));
      const button = toasts()[0].querySelector<HTMLButtonElement>('.dismiss')!;
      button.focus();
      await waitFor(() => expect(toasts()[0]).toHaveAttribute('data-expanded', 'true'));

      button.click();
      await waitFor(() => expect(toasts().length).toBe(0));

      host.show('B');
      await waitFor(() => expect(toastWithLabel('B')).toHaveAttribute('data-expanded', 'false'));
    });

    it('resumes once the pointer leaves a toast that a click focused', async () => {
      const corner = document.body.appendChild(document.createElement('div'));
      corner.style.cssText = 'position: fixed; left: 0; bottom: 0; width: 4px; height: 4px;';

      try {
        // long enough that a slow click still lands before the toast times out
        const host = await renderHost({ duration: 1000 });
        host.show('A');
        await waitFor(() => expect(toasts().length).toBe(1));

        // the click focuses the container, which has tabindex -1
        await userEvent.click(toastWithLabel('A').querySelector('span')!);
        expect(containers()[0].contains(document.activeElement)).toBe(true);

        await userEvent.hover(corner);
        await waitFor(() => expect(toasts().length).toBe(0), { timeout: 3000 });
      } finally {
        corner.remove();
      }
    });

    it('stays paused while the window loses focus with focus inside a toast', async () => {
      const host = await renderHost({ duration: 60 });
      await useKeyboardModality();
      host.show('A');

      await waitFor(() => expect(toasts().length).toBe(1));
      const button = toasts()[0].querySelector<HTMLButtonElement>('.dismiss')!;
      button.focus();
      await waitFor(() => expect(toasts()[0]).toHaveAttribute('data-paused'));

      // what the browser dispatches when the user switches to another app
      const hasFocus = vi.spyOn(document, 'hasFocus').mockReturnValue(false);
      try {
        button.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }));

        await wait(200);
        expect(toasts().length).toBe(1);
        expect(toasts()[0]).toHaveAttribute('data-paused');
      } finally {
        hasFocus.mockRestore();
      }
    });
  });

  describe('stacking', () => {
    it('marks toasts beyond maxToasts as not visible', async () => {
      const host = await renderHost({ maxToasts: 2, persistent: true });
      host.show('First');
      host.show('Second');
      host.show('Third');

      await waitFor(() => {
        expect(toasts().length).toBe(3);
        expect(toastWithLabel('Third')).toHaveAttribute('data-visible', 'true');
        expect(toastWithLabel('Second')).toHaveAttribute('data-visible', 'true');
        expect(toastWithLabel('First')).toHaveAttribute('data-visible', 'false');
      });
    });

    it('exposes the stack index, offset and front toast height as custom properties', async () => {
      const host = await renderHost({ gap: 10, persistent: true });
      host.show('Back');
      host.show('Front');

      await waitFor(() => {
        const front = toastWithLabel('Front');
        const back = toastWithLabel('Back');
        expect(front.style.getPropertyValue('--ngp-toasts-before')).toBe('0');
        expect(back.style.getPropertyValue('--ngp-toasts-before')).toBe('1');
        expect(front.style.getPropertyValue('--ngp-toast-offset')).toBe('0px');
        expect(back.style.getPropertyValue('--ngp-toast-offset')).toBe('50px');
        expect(front.style.getPropertyValue('--ngp-toast-front-height')).toBe('40px');
        expect(back.style.getPropertyValue('--ngp-toast-front-height')).toBe('40px');
      });
    });

    it('collapses the placement once its last toast is dismissed while hovered', async () => {
      const host = await renderHost({ persistent: true });
      host.show('A');

      await waitFor(() => expect(toasts().length).toBe(1));
      containers()[0].dispatchEvent(new MouseEvent('mouseenter'));
      await waitFor(() => expect(toasts()[0]).toHaveAttribute('data-expanded', 'true'));

      toasts()[0].querySelector<HTMLButtonElement>('.dismiss')!.click();
      await waitFor(() => expect(toasts().length).toBe(0));

      host.show('B');
      await waitFor(() => expect(toastWithLabel('B')).toHaveAttribute('data-expanded', 'false'));
    });

    it('keeps a placement expanded when its next toast appears under a pointer still over it', async () => {
      // styled to keep its size once empty, so the pointer never leaves it (only WebKit then fires no mouseenter)
      const style = document.head.appendChild(document.createElement('style'));
      style.textContent =
        '[data-ngp-toast-container="top-end"] { min-width: 200px; min-height: 80px; }';
      const corner = document.body.appendChild(document.createElement('div'));
      corner.style.cssText = 'position: fixed; left: 0; bottom: 0; width: 4px; height: 4px;';

      try {
        const host = await renderHost({ persistent: true });
        host.show('A');
        await waitFor(() => expect(toasts().length).toBe(1));
        await userEvent.hover(containers()[0]);
        await waitFor(() => expect(toastWithLabel('A')).toHaveAttribute('data-expanded', 'true'));

        toastWithLabel('A').querySelector<HTMLButtonElement>('.dismiss')!.click();
        await waitFor(() => expect(toasts().length).toBe(0));

        host.show('B');
        await waitFor(() => expect(toastWithLabel('B')).toHaveAttribute('data-expanded', 'true'));
      } finally {
        // the pointer keeps its position across test files: park it where nothing renders
        await userEvent.hover(corner);
        corner.remove();
        style.remove();
      }
    });
  });

  describe('enter and exit animation', () => {
    it('marks a shown toast with data-enter', async () => {
      const host = await renderHost({ persistent: true });
      host.show('A');

      await waitFor(() => expect(toasts()[0]).toHaveAttribute('data-enter'));
    });

    it('keeps the toast mounted with data-exit until its exit animation ends, then resolves dismiss', async () => {
      const host = await renderHost({ persistent: true });
      const ref = host.show('A');

      const toast = await waitFor(() => {
        expect(toasts()[0]).toHaveAttribute('data-enter');
        return toasts()[0];
      });

      // The global test setup zeroes animation durations, so stand in a pending animation.
      let finishAnimation!: () => void;
      const finished = new Promise<void>(resolve => (finishAnimation = resolve));
      toast.getAnimations = () => [
        {
          finished,
          cancel: () => undefined,
          effect: { getComputedTiming: () => ({ iterations: 1, endTime: 100_000 }) },
        } as unknown as Animation,
      ];

      let resolved = false;
      const dismissed = ref.dismiss().then(() => (resolved = true));

      try {
        await waitFor(() => expect(toast).toHaveAttribute('data-exit'));
        expect(toast).not.toHaveAttribute('data-enter');
        await wait(20);
        expect(toast.isConnected).toBe(true);
        expect(resolved).toBe(false);
      } finally {
        finishAnimation();
      }
      await dismissed;
      expect(toast.isConnected).toBe(false);
    });
  });

  describe('swipe', () => {
    function startSwipe(target: HTMLElement, toX: number) {
      target.setPointerCapture = vi.fn();
      fireEvent(
        target,
        new PointerEvent('pointerdown', {
          button: 0,
          clientX: 0,
          clientY: 0,
          pointerId: 1,
          bubbles: true,
        }),
      );
      fireEvent(
        target,
        new PointerEvent('pointermove', { clientX: toX, clientY: 0, pointerId: 1, bubbles: true }),
      );
    }

    it('exposes the raw swipe distance and direction while swiping left', async () => {
      const host = await renderHost({ persistent: true });
      host.show('A');

      await waitFor(() => expect(toasts().length).toBe(1));
      const toast = toasts()[0];
      startSwipe(toast, -30);

      await waitFor(() => {
        expect(toast).toHaveAttribute('data-swiping', 'true');
        expect(toast).toHaveAttribute('data-swipe-direction', 'left');
        expect(toast.style.getPropertyValue('--ngp-toast-swipe-x')).toBe('-30');
      });
    });

    it('disables swiping when show() passes dismissible: false', async () => {
      const host = await renderHost({ dismissible: true, persistent: true });
      host.show('A', { dismissible: false });

      await waitFor(() => expect(toasts().length).toBe(1));
      const toast = toasts()[0];
      startSwipe(toast, 60);

      await wait(50);
      expect(toast).toHaveAttribute('data-swiping', 'false');
    });

    it('does not start a swipe when the pointer goes down on an interactive child', async () => {
      const host = await renderHost({ persistent: true });
      host.show('A');

      await waitFor(() => expect(toasts().length).toBe(1));
      const toast = toasts()[0];
      startSwipe(toast.querySelector<HTMLButtonElement>('.dismiss')!, 60);

      await wait(50);
      expect(toast).toHaveAttribute('data-swiping', 'false');
    });
  });
});
