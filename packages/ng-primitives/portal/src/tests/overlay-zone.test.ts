import {
  afterNextRender,
  ApplicationRef,
  Component,
  Directive,
  inject,
  NgZone,
  signal,
  TemplateRef,
  Type,
  viewChild,
} from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  NgpDialog,
  NgpDialogManager,
  NgpDialogOverlay,
  NgpDialogRef,
  NgpDialogTrigger,
} from 'ng-primitives/dialog';
import { injectPopoverTriggerState, NgpPopover, NgpPopoverTrigger } from 'ng-primitives/popover';
import { NgpTooltip, NgpTooltipTrigger } from 'ng-primitives/tooltip';
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';

let insideZone = false;
let createdInZone: boolean[] = [];

/**
 * The suite is zoneless and its files share a window, so loading zone.js here would patch every
 * file that runs after this one. This tracks which side of the zone code runs on instead, and
 * renders when the outermost `run()` ends, as a zone does.
 */
function trackZone(): void {
  const ngZone = TestBed.inject(NgZone);
  const appRef = TestBed.inject(ApplicationRef);
  insideZone = false;
  createdInZone = [];

  function callWith<T>(inside: boolean, fn: () => T): T {
    const previous = insideZone;
    insideZone = inside;
    try {
      return fn();
    } finally {
      insideZone = previous;
    }
  }

  vi.spyOn(ngZone, 'runOutsideAngular').mockImplementation(fn => callWith(false, fn));
  vi.spyOn(ngZone, 'run').mockImplementation(fn => {
    const result = callWith(true, () => fn());
    if (!insideZone) {
      callWith(true, () => appRef.tick());
    }
    return result;
  });
}

@Directive({ selector: '[appRecordZone]' })
class RecordZone {
  constructor() {
    createdInZone.push(insideZone);
  }
}

@Component({
  selector: 'app-content',
  imports: [RecordZone],
  template: `
    @if (true) {
      <p appRecordZone data-testid="content">Content</p>
    }
  `,
})
class Content {}

@Component({
  imports: [NgpPopover, NgpPopoverTrigger, Content],
  template: `
    <div data-testid="scroller" style="overflow: auto">
      <button [ngpPopoverTrigger]="popover" data-testid="trigger">Open</button>
    </div>
    <ng-template #popover>
      <div ngpPopover><app-content /></div>
    </ng-template>
  `,
})
class TemplatePopover {}

@Component({
  imports: [NgpPopover, NgpPopoverTrigger],
  template: `
    <div data-testid="scroller" style="overflow: auto">
      <button
        [ngpPopoverTrigger]="popover"
        ngpPopoverTriggerScrollBehavior="close"
        data-testid="trigger"
      >
        Open
      </button>
    </div>
    <ng-template #popover>
      <div ngpPopover data-testid="panel">Content</div>
    </ng-template>
  `,
})
class CloseOnScrollPopover {}

@Component({
  imports: [NgpPopoverTrigger],
  template: `
    <button [ngpPopoverTrigger]="content" data-testid="trigger">Open</button>
  `,
})
class ComponentPopover {
  readonly content = Content;
}

@Component({
  imports: [NgpDialog, NgpDialogOverlay, NgpDialogTrigger, Content],
  template: `
    <button [ngpDialogTrigger]="dialog" data-testid="trigger">Open</button>
    <ng-template #dialog>
      <div ngpDialogOverlay>
        <div ngpDialog><app-content /></div>
      </div>
    </ng-template>
  `,
})
class TemplateDialog {}

@Component({
  imports: [NgpTooltip, NgpTooltipTrigger, Content],
  template: `
    <button
      [ngpTooltipTrigger]="content() ?? first"
      ngpTooltipTriggerShowDelay="0"
      ngpTooltipTriggerHideDelay="0"
      data-testid="trigger"
    >
      Open
    </button>
    <ng-template #first><div ngpTooltip data-testid="first">First</div></ng-template>
    <ng-template #second>
      <div ngpTooltip><app-content /></div>
    </ng-template>
  `,
})
class SwappedTooltip {
  readonly second = viewChild.required<TemplateRef<void>>('second');
  readonly content = signal<TemplateRef<void> | null>(null);
}

@Component({ selector: 'app-closes-popover', template: 'Nothing to show' })
class ClosesPopover {
  constructor() {
    const trigger = injectPopoverTriggerState();
    createdInZone.push(insideZone);
    afterNextRender(() => trigger().hide());
  }
}

@Component({
  imports: [NgpPopover, NgpPopoverTrigger, ClosesPopover],
  template: `
    <button [ngpPopoverTrigger]="popover" data-testid="trigger">Open</button>
    <ng-template #popover>
      <div ngpPopover data-testid="panel"><app-closes-popover /></div>
    </ng-template>
  `,
})
class SelfClosingPopover {}

@Component({ selector: 'app-closes-dialog', template: 'Nothing to show' })
class ClosesDialog {
  constructor() {
    const dialogRef = inject(NgpDialogRef);
    createdInZone.push(insideZone);
    afterNextRender(() => dialogRef.close());
  }
}

@Component({
  imports: [NgpDialog, NgpDialogOverlay, NgpDialogTrigger, ClosesDialog],
  template: `
    <button [ngpDialogTrigger]="dialog" data-testid="trigger">Open</button>
    <ng-template #dialog>
      <div ngpDialogOverlay>
        <div ngpDialog data-testid="panel"><app-closes-dialog /></div>
      </div>
    </ng-template>
  `,
})
class SelfClosingDialog {}

function query(testId: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
}

let fixture: ComponentFixture<unknown> | null = null;

function setup<T>(host: Type<T>): T {
  const hostFixture = TestBed.createComponent(host);
  fixture = hostFixture;
  hostFixture.autoDetectChanges();
  trackZone();
  return hostFixture.componentInstance;
}

const overlaySelector = '[ngpPopover], [ngpDialogOverlay], [ngpTooltip]';

afterEach(async () => {
  TestBed.inject(NgpDialogManager).closeAll();
  fixture?.destroy();
  fixture = null;
  await vi.waitFor(() => expect(document.querySelector(overlaySelector)).toBeNull());
  vi.restoreAllMocks();
});

describe('overlay content and the Angular zone', () => {
  it.each([
    ['popover template', TemplatePopover],
    ['popover component', ComponentPopover],
    ['dialog template', TemplateDialog],
  ])('should create the content of a %s in the zone', async (_, host) => {
    setup(host);
    query('trigger')!.click();

    await vi.waitFor(() => expect(query('content')).toBeInTheDocument());
    expect(createdInZone).toEqual([true]);
  });

  it('should create content swapped in by an interrupted close in the zone', async () => {
    const style = document.head.appendChild(document.createElement('style'));
    style.textContent = `
      @keyframes test-exit { from { opacity: 1; } to { opacity: 0; } }
      [ngpTooltip][data-exit] { animation: test-exit 10s !important; }
    `;
    onTestFinished(() => style.remove());

    const host = setup(SwappedTooltip);
    query('trigger')!.dispatchEvent(new MouseEvent('mouseenter'));
    await vi.waitFor(() => expect(query('first')).toBeInTheDocument());

    query('trigger')!.dispatchEvent(new MouseEvent('mouseleave'));
    await vi.waitFor(() => expect(query('first')).toHaveAttribute('data-exit'));
    host.content.set(host.second());
    await TestBed.inject(ApplicationRef).whenStable();
    query('trigger')!.dispatchEvent(new MouseEvent('mouseenter'));

    await vi.waitFor(() => expect(query('content')).toBeInTheDocument());
    expect(createdInZone).toEqual([true]);
  });

  it.each([
    ['popover', SelfClosingPopover],
    ['dialog', SelfClosingDialog],
  ])('should close a %s whose content closes it once rendered', async (_, host) => {
    setup(host);
    query('trigger')!.click();

    await vi.waitFor(() => expect(createdInZone).toHaveLength(1));
    await vi.waitFor(() => expect(query('panel')).not.toBeInTheDocument());
    expect(TestBed.inject(NgpDialogManager).openDialogs).toHaveLength(0);
  });

  it('should listen for scroll outside the zone', async () => {
    setup(TemplatePopover);
    const addedInZone: boolean[] = [];
    vi.spyOn(query('scroller')!, 'addEventListener').mockImplementation(() => {
      addedInZone.push(insideZone);
    });
    query('trigger')!.click();

    await vi.waitFor(() => expect(addedInZone).not.toHaveLength(0));
    expect(addedInZone).not.toContain(true);
  });

  it('should listen for scroll outside the zone when scrolling closes the overlay', async () => {
    setup(CloseOnScrollPopover);
    const scroller = query('scroller')!;
    const addedInZone: boolean[] = [];
    const addEventListener = scroller.addEventListener.bind(scroller);
    vi.spyOn(scroller, 'addEventListener').mockImplementation((...args) => {
      addedInZone.push(insideZone);
      addEventListener(...args);
    });
    query('trigger')!.click();

    await vi.waitFor(() => expect(addedInZone).not.toHaveLength(0));
    expect(addedInZone).not.toContain(true);

    scroller.dispatchEvent(new Event('scroll'));
    await vi.waitFor(() => expect(query('panel')).not.toBeInTheDocument());
  });

  it("should observe the focus trap's mutations outside the zone", async () => {
    setup(TemplateDialog);
    const observedInZone: boolean[] = [];
    const NativeMutationObserver = window.MutationObserver;
    vi.spyOn(window, 'MutationObserver').mockImplementation(function (callback) {
      observedInZone.push(insideZone);
      return new NativeMutationObserver(callback);
    });
    query('trigger')!.click();

    await vi.waitFor(() => expect(query('content')).toBeInTheDocument());
    await vi.waitFor(() => expect(observedInZone).not.toHaveLength(0));
    expect(observedInZone).not.toContain(true);
  });
});
