import {
  Component,
  DoCheck,
  ElementRef,
  inject,
  Injector,
  OnDestroy,
  OnInit,
  signal,
  viewChild,
  ViewContainerRef,
} from '@angular/core';
import { render, screen, waitFor } from '@testing-library/angular';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createOverlay, NgpOverlay, NgpOverlayConfig, NgpOverlayContent } from '../overlay';

type Hook = (panel: Panel) => void;

/** A focusable panel whose lifecycle hooks each test sets. */
@Component({ template: '<button data-testid="panel">Panel</button>' })
class Panel implements OnInit, DoCheck, OnDestroy {
  static onCreate?: () => void;
  static onInit?: Hook;
  static onCheck?: Hook;
  static onDestroy?: Hook;

  readonly overlay = inject<NgpOverlay<unknown>>(NgpOverlay);
  readonly injector = inject(Injector);
  readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  constructor() {
    Panel.onCreate?.();
  }

  get button(): HTMLElement {
    return this.element.querySelector('button')!;
  }

  ngOnInit(): void {
    Panel.onInit?.(this);
  }

  ngDoCheck(): void {
    Panel.onCheck?.(this);
  }

  ngOnDestroy(): void {
    Panel.onDestroy?.(this);
  }
}

/** The panel other overlays open from, swap out or are rendered in. */
@Component({ template: '<button data-testid="base">Base</button><div data-testid="slot"></div>' })
class BasePanel implements OnDestroy {
  static latest?: BasePanel;
  static onDestroy?: (panel: BasePanel) => void;

  readonly overlay = inject<NgpOverlay<unknown>>(NgpOverlay);
  readonly injector = inject(Injector);

  constructor() {
    BasePanel.latest = this;
  }

  ngOnDestroy(): void {
    BasePanel.onDestroy?.(this);
  }
}

@Component({ template: '<button #trigger>Trigger</button><button #other>Other</button>' })
class Host {
  readonly trigger = viewChild.required<ElementRef<HTMLElement>>('trigger');
  readonly other = viewChild.required<ElementRef<HTMLElement>>('other');
  readonly injector = inject(Injector);
  readonly viewContainerRef = inject(ViewContainerRef);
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

describe('NgpOverlay attach lifecycle', () => {
  const overlays: NgpOverlay<unknown>[] = [];

  afterEach(() => {
    Panel.onCreate = Panel.onInit = Panel.onCheck = Panel.onDestroy = undefined;
    BasePanel.onDestroy = BasePanel.latest = undefined;
    overlays.splice(0).forEach(overlay => overlay.destroy());
    document.querySelectorAll('[data-testid="base"]').forEach(el => el.parentElement?.remove());
  });

  async function setup() {
    const { fixture } = await render(Host);
    fixture.autoDetectChanges(true);
    const host = fixture.componentInstance;
    const trigger = host.trigger().nativeElement;

    function create(config: Partial<NgpOverlayConfig<unknown>> = {}): NgpOverlay<unknown> {
      const overlay = createOverlay<unknown>({
        content: signal<NgpOverlayContent<unknown>>(BasePanel),
        triggerElement: trigger,
        injector: host.injector,
        viewContainerRef: host.viewContainerRef,
        ...config,
      });
      overlays.push(overlay);
      return overlay;
    }

    return { fixture, trigger, other: host.other().nativeElement, create };
  }

  it('keeps focus in an unrelated overlay rendered inside a closing child', async () => {
    const { create, trigger, other } = await setup();
    trigger.focus();
    const parent = create({ restoreFocus: true });
    await parent.show();

    const child = create({ triggerElement: screen.getByTestId('base') });
    await child.show();
    const childPanel = BasePanel.latest!;
    const childRoot = child.getElements()[0];

    const unrelated = create({
      content: signal(Panel),
      triggerElement: other,
      container: childRoot.querySelector<HTMLElement>('[data-testid="slot"]'),
    });
    await unrelated.show();
    screen.getByTestId('panel').focus();

    const exit = heldAnimation();
    childRoot.getAnimations = () => [exit.animation];
    childPanel.overlay.hide();
    await waitFor(() => expect(childRoot).toHaveAttribute('data-exit'));

    parent.hide({ immediate: true });

    expect(screen.getByTestId('panel')).toHaveFocus();
    exit.finish();
    await waitFor(() => expect(childRoot).not.toBeInTheDocument());
  });

  it('closes a child whose trigger is outside the panel when the content is swapped', async () => {
    const { create, other, fixture } = await setup();
    const content = signal<NgpOverlayContent<unknown>>(BasePanel);
    const parent = create({ content });
    await parent.show();
    const onClose = vi.fn();
    const child = create({
      triggerElement: other,
      injector: BasePanel.latest!.injector,
      onClose,
    });
    await child.show();
    expect(child.isOpen()).toBe(true);

    content.set(Panel);
    fixture.detectChanges();

    await waitFor(() => expect(screen.getByTestId('panel')).toBeInTheDocument());
    expect(parent.isOpen()).toBe(true);
    expect(child.isOpen()).toBe(false);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('closes once when a child closes its parent during a content swap', async () => {
    const { create, other, fixture } = await setup();
    const content = signal<NgpOverlayContent<unknown>>(BasePanel);
    const parentClosed = vi.fn();
    const parent = create({ content, onClose: parentClosed });
    await parent.show();
    const childClosed = vi.fn(() => parent.hideImmediate());
    const child = create({
      triggerElement: other,
      injector: BasePanel.latest!.injector,
      onClose: childClosed,
    });
    await child.show();

    content.set(Panel);
    fixture.detectChanges();

    await waitFor(() => expect(parent.isOpen()).toBe(false));
    expect(child.isOpen()).toBe(false);
    expect(childClosed).toHaveBeenCalled();
    expect(parentClosed).toHaveBeenCalledOnce();
    expect(screen.queryByTestId('panel')).not.toBeInTheDocument();
  });

  it('does not open a child while its kept-mounted parent is still waiting to show', async () => {
    const { create, other } = await setup();
    let showDelay = 0;
    const parent = create({ keepMounted: signal(true), showDelay: () => showDelay });
    await parent.show();
    const child = create({ triggerElement: other, injector: BasePanel.latest!.injector });
    parent.hideImmediate();
    await waitFor(() => expect(parent.isOpen()).toBe(false));

    showDelay = 100;
    void parent.show();
    await child.show();
    parent.hide();

    expect(child.isOpen()).toBe(false);
  });

  it('returns focus when a child that is still mounting closes its parent', async () => {
    const { create, trigger } = await setup();
    trigger.focus();
    const parent = create({ restoreFocus: true });
    await parent.show();
    Panel.onInit = panel => {
      panel.button.focus();
      expect(panel.button).toHaveFocus();
      parent.hide({ immediate: true });
    };

    const child = create({
      content: signal(Panel),
      triggerElement: screen.getByTestId('base'),
    });
    await child.show();

    expect(child.isOpen()).toBe(false);
    expect(trigger).toHaveFocus();
    await waitFor(() => expect(parent.isOpen()).toBe(false));
  });

  it('drops the final focus of swapped-out content before the new content mounts', async () => {
    const { create, trigger, fixture } = await setup();
    trigger.focus();
    const content = signal<NgpOverlayContent<unknown>>(BasePanel);
    const overlay = create({ content, restoreFocus: true });
    await overlay.show();
    overlay.setFinalFocus(false);
    BasePanel.onDestroy = panel => panel.overlay.removeFinalFocus();
    screen.getByTestId('base').focus();
    Panel.onInit = panel => panel.overlay.hide();

    content.set(Panel);
    fixture.detectChanges();

    await waitFor(() => expect(overlay.isOpen()).toBe(false));
    expect(trigger).toHaveFocus();
  });

  it('does not mount new content when discarding the kept-mounted view closes the overlay', async () => {
    const { create } = await setup();
    const content = signal<NgpOverlayContent<unknown>>(BasePanel);
    const overlay = create({ content, keepMounted: signal(true) });
    await overlay.show();
    overlay.hideImmediate();
    await waitFor(() => expect(overlay.isOpen()).toBe(false));
    BasePanel.onDestroy = panel => panel.overlay.hide();
    const onCreate = vi.fn();
    Panel.onCreate = onCreate;

    content.set(Panel);
    await overlay.show();

    expect(overlay.isOpen()).toBe(false);
    expect(onCreate).not.toHaveBeenCalled();
  });

  it('keeps a kept-mounted view when it closes the overlay while it is put back', async () => {
    const { create } = await setup();
    const onInit = vi.fn();
    Panel.onInit = onInit;
    const overlay = create({ content: signal(Panel), keepMounted: signal(true) });
    await overlay.show();
    overlay.hideImmediate();
    await waitFor(() => expect(overlay.isOpen()).toBe(false));

    Panel.onCheck = panel => panel.overlay.hide();
    await overlay.show();
    expect(overlay.isOpen()).toBe(false);
    expect(screen.queryByTestId('panel')).not.toBeInTheDocument();

    Panel.onCheck = undefined;
    await overlay.show();
    expect(overlay.isOpen()).toBe(true);
    expect(screen.getAllByTestId('panel')).toHaveLength(1);
    expect(onInit).toHaveBeenCalledOnce();
  });

  it('does not open from a trigger that moved into a closing panel during the show delay', async () => {
    const { create, other } = await setup();
    const panel = create();
    await panel.show();
    const root = panel.getElements()[0];

    const moved = create({ content: signal(Panel), triggerElement: other, showDelay: 50 });
    const opened = moved.show();

    const exit = heldAnimation();
    root.getAnimations = () => [exit.animation];
    panel.hide();
    await waitFor(() => expect(root).toHaveAttribute('data-exit'));
    root.append(other);
    await opened;

    expect(moved.isOpen()).toBe(false);
    exit.finish();
    await waitFor(() => expect(root).not.toBeInTheDocument());
  });

  it('opens from a trigger that is put into an open panel during the show delay', async () => {
    const { create, other } = await setup();
    const panel = create();
    await panel.show();

    const moved = create({ content: signal(Panel), triggerElement: other, showDelay: 50 });
    const opened = moved.show();
    panel.getElements()[0].append(other);
    await opened;

    expect(moved.isOpen()).toBe(true);
  });
});
