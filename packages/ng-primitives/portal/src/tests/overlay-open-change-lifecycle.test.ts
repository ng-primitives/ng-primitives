import {
  Component,
  ElementRef,
  inject,
  Injector,
  signal,
  TemplateRef,
  viewChild,
  ViewContainerRef,
} from '@angular/core';
import { render, waitFor } from '@testing-library/angular';
import { NgpFocusTrap } from 'ng-primitives/focus-trap';
import { afterEach, describe, expect, it, onTestFinished } from 'vitest';
import { userEvent } from 'vitest/browser';
import { createOverlay, NgpOverlay, NgpOverlayConfig } from '../overlay';

@Component({
  template: `
    <button #trigger data-testid="trigger">Trigger</button>
    <button data-testid="after">After</button>

    <ng-template #content>
      <div ngpFocusTrap data-testid="overlay">
        <button data-testid="first">First</button>
        <button data-testid="last">Last</button>
      </div>
    </ng-template>

    <ng-template #replacement>
      <div data-testid="replacement">Replacement</div>
    </ng-template>
  `,
  imports: [NgpFocusTrap],
})
class OverlayHost {
  readonly trigger = viewChild.required<ElementRef<HTMLElement>>('trigger');
  readonly content = viewChild.required<TemplateRef<unknown>>('content');
  readonly replacement = viewChild.required<TemplateRef<unknown>>('replacement');
  private readonly injector = inject(Injector);
  private readonly viewContainerRef = inject(ViewContainerRef);

  create(
    requestOpenChange: (open: boolean) => boolean,
    config: Partial<NgpOverlayConfig<unknown>> = {},
  ): NgpOverlay<unknown> {
    return createOverlay<unknown>({
      content: this.content,
      triggerElement: this.trigger().nativeElement,
      injector: this.injector,
      viewContainerRef: this.viewContainerRef,
      restoreFocus: true,
      requestOpenChange,
      ...config,
    });
  }
}

const query = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/** Hold the overlay in its exit animation until the returned function is called. */
function holdExit(): () => void {
  const original = Element.prototype.getAnimations;
  let finish!: () => void;
  const finished = new Promise<void>(resolve => (finish = resolve));
  Element.prototype.getAnimations = function (this: Element) {
    return this.hasAttribute('data-exit')
      ? [
          {
            finished,
            cancel: () => undefined,
            finish: () => finish(),
            effect: { getComputedTiming: () => ({ iterations: 1, endTime: 100_000 }) },
          } as unknown as Animation,
        ]
      : [];
  };
  onTestFinished(() => {
    finish();
    Element.prototype.getAnimations = original;
  });
  return finish;
}

describe('NgpOverlay requestOpenChange and the open lifecycle', () => {
  let overlay: NgpOverlay<unknown> | null = null;

  afterEach(async () => {
    overlay?.destroy();
    overlay = null;
    await waitFor(() => expect(query('overlay')).toBeNull());
  });

  it('traps focus again when the owner reopens it during the exit animation', async () => {
    const { fixture } = await render(OverlayHost);
    holdExit();
    let open = true;
    overlay = fixture.componentInstance.create(next => next === open);
    await overlay.show();
    await waitFor(() => expect(query('first')).toHaveFocus());

    open = false;
    overlay.hide({ immediate: true });
    expect(overlay.isClosing()).toBe(true);
    query('trigger')?.focus();
    fixture.detectChanges();

    open = true;
    await overlay.show({ immediate: true, fromOwner: true });

    await waitFor(() => expect(query('first')).toHaveFocus());
    query('last')?.focus();
    await userEvent.tab();
    expect(query('first')).toHaveFocus();
  });

  it('leaves focus and the trap alone when a delayed close is declined', async () => {
    const { fixture } = await render(OverlayHost);
    overlay = fixture.componentInstance.create(open => open, { hideDelay: 40 });
    await overlay.show();
    await waitFor(() => expect(query('first')).toHaveFocus());
    query('last')?.focus();

    const isCurrent = overlay.captureOpenCycle();
    overlay.hide();
    fixture.detectChanges();
    expect(isCurrent()).toBe(true);
    await wait(80);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(overlay.isOpen()).toBe(true);
    expect(isCurrent()).toBe(true);
    expect(query('last')).toHaveFocus();
    await userEvent.tab();
    expect(query('first')).toHaveFocus();
  });

  it('opens when the owner answers from inside its handler', async () => {
    const { fixture } = await render(OverlayHost);
    let open = false;
    overlay = fixture.componentInstance.create(next => {
      if (next === open) {
        return true;
      }
      open = next;
      void overlay?.show({ immediate: true, fromOwner: true });
      return false;
    });

    await overlay.show({ fromTriggerPress: true });

    await waitFor(() => expect(overlay?.isOpen()).toBe(true));
    await waitFor(() => expect(query('first')).toHaveFocus());
  });

  it('finishes the exit when a reopen is declined', async () => {
    const { fixture } = await render(OverlayHost);
    const finish = holdExit();
    let open = true;
    overlay = fixture.componentInstance.create(next => next === open);
    await overlay.show();

    open = false;
    overlay.hide({ immediate: true });
    await overlay.show();
    expect(overlay.isClosing()).toBe(true);
    expect(overlay.activeOpenGeneration()).toBeNull();

    finish();
    await waitFor(() => expect(overlay?.isOpen()).toBe(false));
    expect(query('overlay')).toBeNull();
  });

  it('holds a content change back until a pending close is declined', async () => {
    const { fixture } = await render(OverlayHost);
    const host = fixture.componentInstance;
    const content = signal<TemplateRef<unknown>>(host.content());
    overlay = host.create(open => open, { content, hideDelay: 60 });
    await overlay.show();

    overlay.hide();
    content.set(host.replacement());
    fixture.detectChanges();
    expect(query('replacement')).toBeNull();

    await waitFor(() => expect(query('replacement')).not.toBeNull());
    expect(query('overlay')).toBeNull();
    expect(overlay.isOpen()).toBe(true);
  });
});
