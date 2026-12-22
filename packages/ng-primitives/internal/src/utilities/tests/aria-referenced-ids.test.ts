import { ApplicationRef, Component, ElementRef, inject, signal, Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NgpFormControl } from 'ng-primitives/form-field';
import { NgpPopoverTrigger } from 'ng-primitives/popover';
import { attrBinding } from 'ng-primitives/state';
import { NgpTooltipTrigger } from 'ng-primitives/tooltip';
import { describe, expect, it } from 'vitest';
import { addAriaReferencedIds } from '../aria-referenced-ids';

describe('addAriaReferencedIds', () => {
  it("should share the after-render effect of the element's other bindings", async () => {
    @Component({ selector: 'app-described', template: '' })
    class Described {
      readonly labels = signal(['label']);
      readonly description = signal<string | null>('description');

      constructor() {
        const element = inject<ElementRef<HTMLElement>>(ElementRef);
        attrBinding(element, 'aria-invalid', () => 'true');
        addAriaReferencedIds(element, 'aria-labelledby', this.labels);
        addAriaReferencedIds(element, 'aria-describedby', this.description);
      }
    }

    const { fixture, sequences } = await countAfterRenderSequences(Described);
    const host = fixture.nativeElement as HTMLElement;

    expect(sequences).toBe(1);
    expect(host).toHaveAttribute('aria-labelledby', 'label');
    expect(host).toHaveAttribute('aria-describedby', 'description');

    fixture.componentInstance.labels.set(['first', 'second']);
    fixture.componentInstance.description.set(null);
    await fixture.whenStable();

    expect(host).toHaveAttribute('aria-labelledby', 'first second');
    expect(host).not.toHaveAttribute('aria-describedby');
  });

  it('should add no after-render effect to a form control', async () => {
    @Component({
      imports: [NgpFormControl],
      template: `
        <input ngpFormControl />
      `,
    })
    class Control {}

    // the element's bindings, and the hook that fills the form control status
    expect((await countAfterRenderSequences(Control)).sequences).toBe(2);
  });

  it('should add no after-render effect to a popover trigger', async () => {
    @Component({
      imports: [NgpPopoverTrigger],
      template: `
        <button [ngpPopoverTrigger]="content">Open</button>
        <ng-template #content />
      `,
    })
    class Popover {}

    expect((await countAfterRenderSequences(Popover)).sequences).toBe(1);
  });

  it('should add no after-render effect to a tooltip trigger', async () => {
    @Component({
      imports: [NgpTooltipTrigger],
      template: `
        <button [ngpTooltipTrigger]="content">Open</button>
        <ng-template #content />
      `,
    })
    class Tooltip {}

    expect((await countAfterRenderSequences(Tooltip)).sequences).toBe(1);
  });
});

/** Read from Angular internals: the list Angular walks on every render is the cost guarded here. */
async function countAfterRenderSequences<T>(component: Type<T>) {
  const manager = (
    TestBed.inject(ApplicationRef) as unknown as {
      afterRenderManager: { impl: { sequences: Set<unknown> } | null };
    }
  ).afterRenderManager;
  const before = manager.impl?.sequences.size ?? 0;
  const fixture = TestBed.createComponent(component);
  fixture.detectChanges();
  await fixture.whenStable();
  return { fixture, sequences: (manager.impl?.sequences.size ?? 0) - before };
}
