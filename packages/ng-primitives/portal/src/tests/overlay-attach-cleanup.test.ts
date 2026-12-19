import {
  Component,
  ElementRef,
  inject,
  Injector,
  OnInit,
  signal,
  Signal,
  TemplateRef,
  Type,
  viewChild,
  ViewContainerRef,
} from '@angular/core';
import { render, screen, waitFor } from '@testing-library/angular';
import { afterEach, describe, expect, it } from 'vitest';
import {
  createOverlay,
  NgpOverlay,
  NgpOverlayConfig,
  NgpOverlayContent,
  NgpOverlayTemplateContext,
} from '../overlay';

/** Throws from `ngOnInit` while `failNext` is set, then mounts normally. */
@Component({ template: '<div data-testid="failing">Content</div>' })
class FailingContent implements OnInit {
  static failNext = false;

  ngOnInit(): void {
    if (FailingContent.failNext) {
      FailingContent.failNext = false;
      throw new Error('init failed');
    }
  }
}

@Component({
  template: `
    <button #trigger>Trigger</button>

    <ng-template #outer>
      <div data-testid="outer"><div data-testid="inner-container"></div></div>
    </ng-template>

    <ng-template #inner>
      <div data-testid="inner"><button data-testid="inner-trigger">Open</button></div>
    </ng-template>

    <ng-template #leaf>
      <div data-testid="leaf">Leaf</div>
    </ng-template>
  `,
})
class Host {
  readonly trigger = viewChild.required<ElementRef<HTMLElement>>('trigger');
  readonly outer = viewChild.required<TemplateRef<NgpOverlayTemplateContext<unknown>>>('outer');
  readonly inner = viewChild.required<TemplateRef<NgpOverlayTemplateContext<unknown>>>('inner');
  readonly leaf = viewChild.required<TemplateRef<NgpOverlayTemplateContext<unknown>>>('leaf');

  private readonly injector = inject(Injector);
  private readonly viewContainerRef = inject(ViewContainerRef);

  create(
    content: Signal<NgpOverlayContent<unknown>> | Signal<Type<unknown>>,
    triggerElement: HTMLElement,
    config: Partial<NgpOverlayConfig<unknown>> = {},
  ): NgpOverlay<unknown> {
    return createOverlay<unknown>({
      content: content as Signal<NgpOverlayContent<unknown>>,
      triggerElement,
      injector: this.injector,
      viewContainerRef: this.viewContainerRef,
      ...config,
    });
  }
}

/** An exit animation the test ends by calling `finish`. */
function heldAnimation(): { animation: Animation; finish: () => void } {
  let finish!: () => void;
  const finished = new Promise<void>(resolve => (finish = resolve));
  const animation = {
    finished,
    cancel: () => undefined,
    finish: () => finish(),
    effect: { getComputedTiming: () => ({ iterations: 1, endTime: 100_000 }) },
  } as unknown as Animation;
  return { animation, finish };
}

/** Run `fn` with uncaught errors from its timers swallowed, returning the ones seen. */
async function catchingTimerErrors(fn: () => Promise<void>): Promise<unknown[]> {
  const errors: unknown[] = [];
  const onError = (event: ErrorEvent) => {
    errors.push(event.error);
    event.preventDefault();
  };
  window.addEventListener('error', onError);
  try {
    await fn();
  } finally {
    window.removeEventListener('error', onError);
  }
  return errors;
}

describe('NgpOverlay attach cleanup', () => {
  const overlays: NgpOverlay<unknown>[] = [];

  afterEach(() => {
    overlays.splice(0).forEach(overlay => overlay.destroy());
    FailingContent.failNext = false;
  });

  it('removes a panel whose content throws while mounting, so a retry renders one panel', async () => {
    const { fixture } = await render(Host);
    const host = fixture.componentInstance;
    const overlay = host.create(signal(FailingContent), host.trigger().nativeElement);
    overlays.push(overlay);

    FailingContent.failNext = true;
    const errors = await catchingTimerErrors(async () => {
      await overlay.show();
      await new Promise(resolve => setTimeout(resolve));
    });

    expect(errors).toHaveLength(1);
    expect(overlay.isOpen()).toBe(false);
    expect(screen.queryByTestId('failing')).toBeNull();

    await overlay.show();
    expect(screen.getAllByTestId('failing')).toHaveLength(1);
  });

  it('does not open a child from a nested panel that is animating out inside an open panel', async () => {
    const { fixture } = await render(Host);
    const host = fixture.componentInstance;

    const outer = host.create(host.outer, host.trigger().nativeElement);
    overlays.push(outer);
    await outer.show();

    // rendered inside the outer panel's DOM, so the outer panel contains its trigger too
    const inner = host.create(host.inner, host.trigger().nativeElement, {
      container: screen.getByTestId('inner-container'),
    });
    overlays.push(inner);
    await inner.show();

    const exit = heldAnimation();
    screen.getByTestId('inner').getAnimations = () => [exit.animation];
    inner.hide({ immediate: true });

    try {
      await waitFor(() => expect(screen.getByTestId('inner')).toHaveAttribute('data-exit'));

      const leaf = host.create(host.leaf, screen.getByTestId('inner-trigger'));
      overlays.push(leaf);
      await leaf.show();

      expect(leaf.isOpen()).toBe(false);
      expect(screen.queryByTestId('leaf')).toBeNull();
    } finally {
      exit.finish();
      await waitFor(() => expect(screen.queryByTestId('inner')).toBeNull());
    }
  });
});
