import {
  afterNextRender,
  ApplicationRef,
  Component,
  Directive,
  ElementRef,
  ErrorHandler,
  inject,
  Injector,
  runInInjectionContext,
  signal,
  viewChild,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { render } from '@testing-library/angular';
import { attrBinding, dataBinding, styleBinding } from 'ng-primitives/state';
import { describe, expect, it, vi } from 'vitest';

describe('host element bindings', () => {
  it('should write each binding after the first render', async () => {
    const { host } = await renderBound();

    expect(host.getAttribute('aria-label')).toBe('first');
    expect(host.getAttribute('data-state')).toBe('closed');
    expect(host.style.width).toBe('10px');
  });

  it('should rewrite only the binding whose signals changed', async () => {
    const { fixture, host } = await renderBound();
    const setAttribute = vi.spyOn(host, 'setAttribute');

    fixture.componentInstance.label.set('second');
    await fixture.whenStable();

    expect(host.getAttribute('aria-label')).toBe('second');
    expect(setAttribute).toHaveBeenCalledTimes(1);
    expect(setAttribute).toHaveBeenCalledWith('aria-label', 'second');
  });

  it('should remove an attribute whose value becomes null', async () => {
    const { fixture, host } = await renderBound();

    fixture.componentInstance.label.set(null);
    await fixture.whenStable();

    expect(host.hasAttribute('aria-label')).toBe(false);
  });

  it('should write a binding added after the first render', async () => {
    const { fixture, host } = await renderBound();
    const injector = fixture.componentInstance.injector;

    runInInjectionContext(injector, () => {
      attrBinding(fixture.componentInstance.element, 'aria-describedby', () => 'later');
    });
    // the late binding must not wait for one of the earlier bindings to change
    injector.get(ApplicationRef).tick();
    await fixture.whenStable();

    expect(host.getAttribute('aria-describedby')).toBe('later');
  });

  it('should share the bindings of every directive on the same host element', async () => {
    @Directive({ selector: '[appExtra]' })
    class Extra {
      readonly state = signal('one');

      constructor() {
        dataBinding(inject<ElementRef<HTMLElement>>(ElementRef), 'data-extra', () => this.state());
      }
    }

    @Component({
      selector: 'app-host',
      template: '',
      hostDirectives: [Extra],
    })
    class Host {
      readonly extra = inject(Extra);
      readonly label = signal('host');

      constructor() {
        attrBinding(inject<ElementRef<HTMLElement>>(ElementRef), 'aria-label', () => this.label());
      }
    }

    const before = afterRenderSequenceCount();
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;

    expect(afterRenderSequenceCount() - before).toBe(1);

    fixture.componentInstance.extra.state.set('two');
    await fixture.whenStable();

    expect(host.getAttribute('data-extra')).toBe('two');
    expect(host.getAttribute('aria-label')).toBe('host');
  });

  it('should keep writing the other bindings when one throws, and report it once', async () => {
    const handleError = vi.fn();

    @Component({ selector: 'app-failing', template: '' })
    class Failing {
      readonly label = signal('ok');

      constructor() {
        const element = inject<ElementRef<HTMLElement>>(ElementRef);
        attrBinding(element, 'aria-busy', () => {
          throw new Error('broken binding');
        });
        attrBinding(element, 'aria-label', () => this.label());
      }
    }

    const { fixture } = await render(Failing, {
      providers: [{ provide: ErrorHandler, useValue: { handleError } }],
    });
    const host = fixture.nativeElement as HTMLElement;

    fixture.componentInstance.label.set('still updates');
    await fixture.whenStable();

    expect(handleError).toHaveBeenCalledTimes(1);
    expect(host.getAttribute('aria-label')).toBe('still updates');
  });

  it('should report every failure even when the error handler throws for one', async () => {
    const first = new Error('first');
    const second = new Error('second');
    const reported: unknown[] = [];

    @Component({ selector: 'app-two-failures', template: '' })
    class TwoFailures {
      constructor() {
        const element = inject<ElementRef<HTMLElement>>(ElementRef);
        attrBinding(element, 'aria-busy', () => {
          throw first;
        });
        attrBinding(element, 'aria-label', () => {
          throw second;
        });
      }
    }

    const fixture = TestBed.configureTestingModule({
      providers: [
        {
          provide: ErrorHandler,
          useValue: {
            handleError: (error: unknown) => {
              reported.push(error);
              if (error === first) {
                throw new Error('handler failed');
              }
            },
          },
        },
      ],
    }).createComponent(TwoFailures);

    try {
      fixture.detectChanges();
      TestBed.inject(ApplicationRef).tick();
    } catch {
      // the handler's own failure is rethrown, which is expected here
    }

    expect(reported.filter(error => error === first)).toHaveLength(1);
    expect(reported.filter(error => error === second)).toHaveLength(1);
  });

  it('should report a binding that throws undefined', async () => {
    const handleError = vi.fn();

    @Component({ selector: 'app-throws-undefined', template: '' })
    class ThrowsUndefined {
      constructor() {
        attrBinding(inject<ElementRef<HTMLElement>>(ElementRef), 'aria-busy', () => {
          throw undefined;
        });
      }
    }

    await render(ThrowsUndefined, {
      providers: [{ provide: ErrorHandler, useValue: { handleError } }],
    });

    expect(handleError).toHaveBeenCalledWith(undefined);
  });

  it('should write every binding even when the error handler throws', async () => {
    @Component({ selector: 'app-handler-throws', template: '' })
    class HandlerThrows {
      constructor() {
        const element = inject<ElementRef<HTMLElement>>(ElementRef);
        attrBinding(element, 'aria-busy', () => {
          throw new Error('broken binding');
        });
        attrBinding(element, 'aria-label', () => 'written');
      }
    }

    const fixture = TestBed.configureTestingModule({
      providers: [
        {
          provide: ErrorHandler,
          useValue: {
            handleError: () => {
              throw new Error('handler failed');
            },
          },
        },
      ],
    }).createComponent(HandlerThrows);
    const host = fixture.nativeElement as HTMLElement;

    try {
      fixture.detectChanges();
      TestBed.inject(ApplicationRef).tick();
    } catch {
      // the handler's own failure is not what this test is about
    }

    expect(host.getAttribute('aria-label')).toBe('written');
  });

  it('should report a failure again when its own signals change, even with the same error', async () => {
    const handleError = vi.fn();
    const failure = new Error('broken binding');

    @Component({ selector: 'app-same-failure', template: '' })
    class SameFailure {
      readonly revision = signal(0);

      constructor() {
        attrBinding(inject<ElementRef<HTMLElement>>(ElementRef), 'aria-busy', () => {
          this.revision();
          throw failure;
        });
      }
    }

    const { fixture } = await render(SameFailure, {
      providers: [{ provide: ErrorHandler, useValue: { handleError } }],
    });

    fixture.componentInstance.revision.set(1);
    await fixture.whenStable();

    expect(handleError).toHaveBeenCalledTimes(2);
  });

  it('should report a binding again when it fails after recovering', async () => {
    const handleError = vi.fn();
    const failure = new Error('broken binding');

    @Component({ selector: 'app-recovering', template: '' })
    class Recovering {
      readonly broken = signal(true);

      constructor() {
        attrBinding(inject<ElementRef<HTMLElement>>(ElementRef), 'aria-busy', () => {
          if (this.broken()) {
            throw failure;
          }
          return 'false';
        });
      }
    }

    const { fixture } = await render(Recovering, {
      providers: [{ provide: ErrorHandler, useValue: { handleError } }],
    });

    fixture.componentInstance.broken.set(false);
    await fixture.whenStable();
    fixture.componentInstance.broken.set(true);
    await fixture.whenStable();

    expect(handleError).toHaveBeenCalledTimes(2);
  });

  it('should bind an element other than the host', async () => {
    @Component({
      selector: 'app-child-target',
      template: '<span #target></span>',
    })
    class ChildTarget {
      readonly target = viewChild.required<ElementRef<HTMLElement>>('target');
      readonly label = signal('child');

      constructor() {
        const injector = inject(Injector);
        afterNextRender(() =>
          runInInjectionContext(injector, () =>
            attrBinding(this.target(), 'aria-label', () => this.label()),
          ),
        );
      }
    }

    const { fixture } = await render(ChildTarget);
    await fixture.whenStable();
    const span = (fixture.nativeElement as HTMLElement).querySelector('span')!;

    expect(span.getAttribute('aria-label')).toBe('child');
  });

  it('should stop writing once the host is destroyed', async () => {
    const { fixture, host } = await renderBound();
    const label = fixture.componentInstance.label;

    fixture.destroy();
    label.set('after destroy');
    TestBed.inject(ApplicationRef).tick();

    expect(host.getAttribute('aria-label')).toBe('first');
  });

  it('should register one after-render effect per host element, not one per binding', async () => {
    const before = afterRenderSequenceCount();
    const fixture = TestBed.createComponent(Bound);
    fixture.detectChanges();
    await fixture.whenStable();

    // three bindings on one host element; the count is read from Angular internals because
    // the cost being guarded against is the size of the list Angular walks on every render
    expect(afterRenderSequenceCount() - before).toBe(1);
  });
});

@Component({ selector: 'app-bound', template: '' })
class Bound {
  readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly injector = inject(Injector);
  readonly label = signal<string | null>('first');
  readonly state = signal<string | boolean | null>('closed');
  readonly width = signal<number | null>(10);

  constructor() {
    attrBinding(this.element, 'aria-label', () => this.label());
    dataBinding(this.element, 'data-state', () => this.state());
    styleBinding(this.element, 'width.px', () => this.width());
  }
}

async function renderBound() {
  const { fixture } = await render(Bound);
  return { fixture, host: fixture.nativeElement as HTMLElement };
}

function afterRenderSequenceCount(): number {
  const manager = (
    TestBed.inject(ApplicationRef) as unknown as {
      afterRenderManager: { impl: { sequences: Set<unknown> } | null };
    }
  ).afterRenderManager;
  return manager.impl?.sequences.size ?? 0;
}
