import { Directionality } from '@angular/cdk/bidi';
import { afterRenderEffect, ElementRef, inject, Signal, signal } from '@angular/core';

/**
 * Whether the element is laid out right to left.
 * CSS gradients have no logical direction, so painting one needs the resolved direction.
 */
export function injectIsRtl(element: ElementRef<HTMLElement>): Signal<boolean> {
  const directionality = inject(Directionality);
  const isRtl = signal(directionality.value === 'rtl');

  afterRenderEffect({
    read: () => {
      // read again when the ambient direction changes
      directionality.valueSignal();
      isRtl.set(getComputedStyle(element.nativeElement).direction === 'rtl');
    },
  });

  return isRtl.asReadonly();
}
