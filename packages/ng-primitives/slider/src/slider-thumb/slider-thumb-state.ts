import { FocusMonitor, FocusOrigin } from '@angular/cdk/a11y';
import { DOCUMENT } from '@angular/common';
import { computed, inject, Injector, Signal } from '@angular/core';
import { ngpInteractions } from 'ng-primitives/interactions';
import { injectElementRef } from 'ng-primitives/internal';
import {
  attrBinding,
  createPrimitive,
  dataBinding,
  listener,
  onDestroy,
  styleBinding,
} from 'ng-primitives/state';
import { injectSliderState } from '../slider/slider-state';
import { getGrabOffset } from '../utils';

type SliderKey = 'ArrowLeft' | 'ArrowDown' | 'ArrowRight' | 'ArrowUp' | 'Home' | 'End';

/**
 * Public state surface for the Slider Thumb primitive.
 */
export interface NgpSliderThumbState {
  /**
   * Whether the thumb is currently dragging.
   */
  readonly dragging: Signal<boolean>;
  /**
   * Focus the thumb element.
   */
  focus(origin?: FocusOrigin): void;
}

/**
 * Inputs for configuring the Slider Thumb primitive.
 */
export interface NgpSliderThumbProps {
  /**
   * Callback fired when dragging starts.
   */
  readonly onDragStart?: () => void;
  /**
   * Callback fired when dragging ends.
   */
  readonly onDragEnd?: () => void;
}

export const [
  NgpSliderThumbStateToken,
  ngpSliderThumb,
  injectSliderThumbState,
  provideSliderThumbState,
] = createPrimitive(
  'NgpSliderThumb',
  ({ onDragStart, onDragEnd }: NgpSliderThumbProps): NgpSliderThumbState => {
    const elementRef = injectElementRef<HTMLElement>();
    const slider = injectSliderState();
    const focusMonitor = inject(FocusMonitor);
    const injector = inject(Injector);
    const document = inject(DOCUMENT);

    let dragging = false;
    let activePointerId: number | null = null;
    let grabOffset = 0;
    let isRTL = false;
    let cleanupDocumentListeners: (() => void)[] = [];

    // aria-valuenow must stay within [min, max] even if the bound value is out of
    // range, so it never disagrees with the thumb position (ARIA slider pattern)
    const ariaValueNow = computed(() =>
      Math.min(slider().max(), Math.max(slider().min(), slider().value())),
    );
    const tabindex = computed(() => (slider().disabled() ? -1 : 0));

    // Host bindings
    attrBinding(elementRef, 'role', 'slider');
    attrBinding(elementRef, 'aria-valuemin', () => slider().min().toString());
    attrBinding(elementRef, 'aria-valuemax', () => slider().max().toString());
    attrBinding(elementRef, 'aria-valuenow', () => ariaValueNow().toString());
    attrBinding(elementRef, 'aria-orientation', () => slider().orientation());
    attrBinding(elementRef, 'tabindex', () => tabindex().toString());
    dataBinding(elementRef, 'data-orientation', () => slider().orientation());
    dataBinding(elementRef, 'data-disabled', () => slider().disabled());
    styleBinding(elementRef, 'inset-inline-start.%', () =>
      slider().orientation() === 'horizontal' ? slider().percentage() : null,
    );
    styleBinding(elementRef, 'inset-block-start.%', () =>
      slider().orientation() === 'vertical' ? 100 - slider().percentage() : null,
    );

    ngpInteractions({
      hover: true,
      focusVisible: true,
      press: true,
      disabled: slider().disabled,
    });

    // Register thumb with parent slider
    slider().setThumb(elementRef, startDrag);
    onDestroy(() => slider().setThumb(undefined));

    // Pointer interactions
    listener(elementRef, 'pointerdown', (event: PointerEvent) => {
      event.preventDefault();

      if (slider().disabled()) {
        return;
      }

      focus(event.pointerType === 'touch' ? 'touch' : 'mouse');
      startDrag(event, getGrabOffset(elementRef.nativeElement, event, slider().orientation()));
    });

    /**
     * Follow the pointer until it is released. Also used by the track so a drag
     * that starts there behaves like one that starts on the thumb.
     */
    function startDrag(event: PointerEvent, offset = 0): void {
      dragging = true;
      activePointerId = event.pointerId;
      grabOffset = offset;
      // the direction does not change during a drag, so read it once instead of on every move
      isRTL = getComputedStyle(elementRef.nativeElement).direction === 'rtl';
      onDragStart?.();

      // Clean up any existing listeners
      cleanupDocumentListeners.forEach(cleanup => cleanup());

      // Set up document-level listeners to handle pointer events anywhere
      const pointerMoveCleanup = listener(document, 'pointermove', onPointerMove, {
        config: false,
        injector,
      });

      const pointerUpCleanup = listener(document, 'pointerup', onPointerEnd, {
        config: false,
        injector,
      });

      const pointerCancelCleanup = listener(document, 'pointercancel', onPointerEnd, {
        config: false,
        injector,
      });

      cleanupDocumentListeners = [pointerMoveCleanup, pointerUpCleanup, pointerCancelCleanup];
    }

    function onPointerMove(event: PointerEvent): void {
      if (slider().disabled() || !dragging || event.pointerId !== activePointerId) {
        return;
      }

      const track = slider().track();
      const rect = track?.nativeElement.getBoundingClientRect();
      if (!rect) {
        return;
      }

      let percentage: number;
      if (slider().orientation() === 'horizontal') {
        const offsetX = isRTL
          ? rect.right - (event.clientX - grabOffset)
          : event.clientX - grabOffset - rect.left;
        percentage = offsetX / rect.width;
      } else {
        percentage = 1 - (event.clientY - grabOffset - rect.top) / rect.height;
      }

      const value =
        slider().min() + (slider().max() - slider().min()) * Math.max(0, Math.min(1, percentage));

      slider().setValue(value);
    }

    function onPointerEnd(event: PointerEvent): void {
      if (event.pointerId !== activePointerId) {
        return;
      }

      dragging = false;
      activePointerId = null;
      onDragEnd?.();
      cleanupDocumentListeners.forEach(cleanup => cleanup());
      cleanupDocumentListeners = [];
    }

    // Keyboard interactions
    listener(elementRef, 'keydown', (event: KeyboardEvent) => {
      if (slider().disabled()) {
        return;
      }

      const multiplier = event.shiftKey ? 10 : 1;
      const step = slider().step() * multiplier;
      const currentValue = slider().value();

      // determine the document direction
      const isRTL = getComputedStyle(elementRef.nativeElement).direction === 'rtl';

      let newValue: number;

      switch (event.key as SliderKey) {
        case 'ArrowLeft':
          newValue = isRTL
            ? Math.min(currentValue + step, slider().max())
            : Math.max(currentValue - step, slider().min());
          break;
        case 'ArrowDown':
          newValue = Math.max(currentValue - step, slider().min());
          break;
        case 'ArrowRight':
          newValue = isRTL
            ? Math.max(currentValue - step, slider().min())
            : Math.min(currentValue + step, slider().max());
          break;
        case 'ArrowUp':
          newValue = Math.min(currentValue + step, slider().max());
          break;
        case 'Home':
          // Home is value-based (first allowed value = minimum), not visual
          newValue = slider().min();
          break;
        case 'End':
          // End is value-based (last allowed value = maximum), not visual
          newValue = slider().max();
          break;
        default:
          return;
      }

      // prevent the default action to prevent the page from scrolling
      event.preventDefault();

      if (newValue === currentValue) {
        return;
      }

      slider().setValue(newValue);
    });

    /**
     * Moves keyboard focus to the host element without scrolling the page.
     */
    function focus(origin: FocusOrigin = 'program'): void {
      focusMonitor.focusVia(elementRef, origin, { preventScroll: true });
    }

    return {
      dragging: computed(() => dragging),
      focus,
    } satisfies NgpSliderThumbState;
  },
);
