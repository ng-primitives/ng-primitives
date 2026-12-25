import {
  Component,
  Directive,
  ElementRef,
  forwardRef,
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
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createOverlay,
  NgpOverlay,
  NgpOverlayConfig,
  NgpOverlayContent,
  NgpOverlayTemplateContext,
} from '../overlay';

/** Throws from `ngOnInit` while `failNext` is set, then mounts normally. */
@Component({ template: '<button data-testid="failing">Content</button>' })
class FailingContent implements OnInit {
  static failNext = false;
  static beforeFailing?: (overlay: NgpOverlay<unknown>, element: HTMLElement) => void;

  private readonly overlay = inject<NgpOverlay<unknown>>(NgpOverlay);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  ngOnInit(): void {
    if (FailingContent.failNext) {
      FailingContent.failNext = false;
      FailingContent.beforeFailing?.(this.overlay, this.element);
      throw new Error('init failed');
    }
  }
}

@Component({ template: '<div data-testid="working">Content</div>' })
class WorkingContent {}

/** Destroys the view it is in while that view is still mounting. */
@Directive({ selector: '[clearContainer]' })
class ClearContainer implements OnInit {
  private readonly host = inject(Host);

  ngOnInit(): void {
    this.host.viewContainerRef.clear();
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

    <ng-template #clearing>
      <div clearContainer data-testid="clearing">Clearing</div>
    </ng-template>
  `,
  imports: [forwardRef(() => ClearContainer)],
})
class Host {
  readonly trigger = viewChild.required<ElementRef<HTMLElement>>('trigger');
  readonly outer = viewChild.required<TemplateRef<NgpOverlayTemplateContext<unknown>>>('outer');
  readonly inner = viewChild.required<TemplateRef<NgpOverlayTemplateContext<unknown>>>('inner');
  readonly leaf = viewChild.required<TemplateRef<NgpOverlayTemplateContext<unknown>>>('leaf');
  readonly clearing =
    viewChild.required<TemplateRef<NgpOverlayTemplateContext<unknown>>>('clearing');

  private readonly injector = inject(Injector);
  readonly viewContainerRef = inject(ViewContainerRef);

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
    FailingContent.beforeFailing = undefined;
  });

  async function setup(
    content: Signal<NgpOverlayContent<unknown>> | Signal<Type<unknown>>,
    config: Partial<NgpOverlayConfig<unknown>> = {},
  ) {
    const { fixture } = await render(Host);
    const host = fixture.componentInstance;
    const trigger = host.trigger().nativeElement;
    const overlay = host.create(content, trigger, config);
    overlays.push(overlay);
    return { fixture, host, trigger, overlay };
  }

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

  it('finishes a close requested before the content throws', async () => {
    const onClose = vi.fn();
    const { overlay, trigger } = await setup(signal(FailingContent), {
      onClose,
      restoreFocus: true,
    });
    trigger.focus();
    FailingContent.failNext = true;
    FailingContent.beforeFailing = (overlay, element) => {
      element.tabIndex = -1;
      element.focus();
      overlay.hide();
    };

    const errors = await catchingTimerErrors(async () => {
      await overlay.show();
      await new Promise(resolve => setTimeout(resolve));
    });

    expect(errors).toEqual([new Error('init failed')]);
    expect(onClose).toHaveBeenCalledOnce();
    expect(trigger).toHaveFocus();
    expect(screen.queryByTestId('failing')).toBeNull();
  });

  it('removes the failed panel when the close callback throws too', async () => {
    const { overlay } = await setup(signal(FailingContent), {
      onClose: () => {
        throw new Error('close failed');
      },
    });
    FailingContent.failNext = true;
    FailingContent.beforeFailing = overlay => overlay.hide();

    const errors = await catchingTimerErrors(async () => {
      await overlay.show();
      await new Promise(resolve => setTimeout(resolve));
    });

    expect(errors).toHaveLength(1);
    expect(overlay.isOpen()).toBe(false);
    expect(screen.queryByTestId('failing')).toBeNull();
  });

  it('keeps work captured by a failed mount cancelled when the retry opens', async () => {
    const { overlay } = await setup(signal(FailingContent));
    let isCurrent: (() => boolean) | undefined;
    FailingContent.failNext = true;
    FailingContent.beforeFailing = overlay => {
      isCurrent = overlay.captureOpenCycle();
      expect(isCurrent()).toBe(true);
    };

    await catchingTimerErrors(async () => {
      await overlay.show();
      await new Promise(resolve => setTimeout(resolve));
    });
    expect(isCurrent?.()).toBe(false);

    await overlay.show();
    expect(overlay.isOpen()).toBe(true);
    expect(isCurrent?.()).toBe(false);
  });

  it('closes when replacement content asks to close and then throws', async () => {
    const content = signal<Type<unknown>>(WorkingContent);
    const onClose = vi.fn();
    const { overlay, fixture } = await setup(content, { onClose, modal: true });
    await overlay.show();
    FailingContent.failNext = true;
    FailingContent.beforeFailing = overlay => overlay.hide({ immediate: true });

    content.set(FailingContent);
    expect(() => fixture.detectChanges()).toThrow('init failed');

    expect(overlay.isOpen()).toBe(false);
    expect(onClose).toHaveBeenCalledOnce();
    expect(document.querySelector('[inert], [aria-hidden="true"]')).toBeNull();

    await overlay.show();
    expect(screen.getAllByTestId('failing')).toHaveLength(1);
  });

  it('keeps a new open requested by replacement content that then throws', async () => {
    const content = signal<Type<unknown>>(WorkingContent);
    const { overlay, fixture } = await setup(content);
    await overlay.show();
    let reopened: Promise<void> | undefined;
    FailingContent.failNext = true;
    FailingContent.beforeFailing = overlay => {
      overlay.hide();
      reopened = overlay.show();
    };

    content.set(FailingContent);
    expect(() => fixture.detectChanges()).toThrow('init failed');
    expect(overlay.isOpen()).toBe(false);

    await reopened;
    expect(overlay.isOpen()).toBe(true);
    expect(screen.getAllByTestId('failing')).toHaveLength(1);
  });

  it('does not open when an init hook destroys the template view', async () => {
    const { fixture } = await render(Host);
    const host = fixture.componentInstance;
    const overlay = host.create(host.clearing, host.trigger().nativeElement);
    overlays.push(overlay);

    const errors = await catchingTimerErrors(async () => {
      await overlay.show();
      await new Promise(resolve => setTimeout(resolve));
    });

    expect(errors).toHaveLength(1);
    expect(overlay.isOpen()).toBe(false);
    expect(screen.queryByTestId('clearing')).toBeNull();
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
