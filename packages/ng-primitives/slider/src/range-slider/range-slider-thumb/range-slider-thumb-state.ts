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
import { getGrabOffset } from '../../utils';
import { injectRangeSliderState } from '../range-slider/range-slider-state';

/**
 * Public state surface for the RangeSliderThumb primitive.
 */
export interface NgpRangeSliderThumbState {
  /**
   * Which value this thumb controls ('low' or 'high').
   */
  readonly thumb: Signal<'low' | 'high'>;
  /**
   * The current value for this thumb.
   */
  readonly value: Signal<number>;
  /**
   * The current percentage for this thumb.
   */
  readonly percentage: Signal<number>;
}

/**
 * Inputs for configuring the RangeSliderThumb primitive.
 */
export interface NgpRangeSliderThumbProps {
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
  NgpRangeSliderThumbStateToken,
  ngpRangeSliderThumb,
  injectRangeSliderThumbState,
  provideRangeSliderThumbState,
] = createPrimitive(
  'NgpRangeSliderThumb',
  ({ onDragStart, onDragEnd }: NgpRangeSliderThumbProps) => {
    const element = injectElementRef();
    const rangeSlider = injectRangeSliderState();
    const focusMonitor = inject(FocusMonitor);
    const injector = inject(Injector);
    const document = inject(DOCUMENT);

    // Store dragging state
    let dragging = false;
    let activePointerId: number | null = null;
    let grabOffset = 0;
    let isRTL = false;
    let stackedAtPress = false;
    // checked on the first move, once a track press has moved its thumb to the pointer
    let checkStackedOnMove = false;
    let cleanupDocumentListeners: (() => void)[] = [];

    // Determine which thumb this is based on registration order
    const thumb = computed(() => (rangeSlider().thumbs().indexOf(element) === 0 ? 'low' : 'high'));

    const value = computed(() => (thumb() === 'low' ? rangeSlider().low() : rangeSlider().high()));

    const percentage = computed(() =>
      thumb() === 'low' ? rangeSlider().lowPercentage() : rangeSlider().highPercentage(),
    );

    // Setup interactions
    ngpInteractions({
      hover: true,
      focusVisible: true,
      press: true,
      disabled: rangeSlider().disabled,
    });

    // Host bindings
    attrBinding(element, 'role', 'slider');
    attrBinding(element, 'aria-valuemin', () => rangeSlider().min());
    attrBinding(element, 'aria-valuemax', () => rangeSlider().max());
    attrBinding(element, 'aria-valuenow', value);
    attrBinding(element, 'aria-orientation', () => rangeSlider().orientation());
    attrBinding(element, 'tabindex', () => (rangeSlider().disabled() ? -1 : 0));
    dataBinding(element, 'data-orientation', () => rangeSlider().orientation());
    dataBinding(element, 'data-disabled', () => rangeSlider().disabled());
    dataBinding(element, 'data-thumb', thumb);
    styleBinding(element, 'inset-inline-start.%', () =>
      rangeSlider().orientation() === 'horizontal' ? percentage() : null,
    );
    styleBinding(element, 'inset-block-start.%', () =>
      rangeSlider().orientation() === 'vertical' ? 100 - percentage() : null,
    );

    function handlePointerDown(event: PointerEvent): void {
      event.preventDefault();

      if (rangeSlider().disabled()) {
        return;
      }

      const origin = event.pointerType === 'touch' ? 'touch' : 'mouse';
      const offset = getGrabOffset(element.nativeElement, event, rangeSlider().orientation());

      // Stacked thumbs at an end leave the top one unable to move either way, so hand the
      // drag to the one underneath, which can move away from that end.
      const other = thumb() === 'low' ? 'high' : 'low';
      if (isPinned()) {
        rangeSlider().focusThumb(other, origin);
        rangeSlider().startThumbDrag(other, event, offset);
        return;
      }

      focus(origin);
      startDrag(event, offset);
    }

    function isPinned(): boolean {
      const { low, high, min, max } = rangeSlider();
      // a zero-width range draws the thumbs at opposite ends, so they are not stacked
      if (low() !== high() || min() === max()) {
        return false;
      }
      return thumb() === 'high' ? high() === max() : low() === min();
    }

    /**
     * Follow the pointer until it is released. Also used by the track so a drag
     * that starts there behaves like one that starts on the thumb.
     */
    function startDrag(event: PointerEvent, offset = 0): void {
      dragging = true;
      activePointerId = event.pointerId;
      grabOffset = offset;
      // the direction does not change during a drag, so read it once instead of on every move
      isRTL = getComputedStyle(element.nativeElement).direction === 'rtl';
      // a drag handed over mid-move already chose its thumb, so only a press picks one
      stackedAtPress = false;
      checkStackedOnMove = event.type === 'pointerdown';
      onDragStart?.();

      // Clean up any existing listeners
      cleanupDocumentListeners.forEach(cleanup => cleanup());

      // Set up document-level listeners to handle pointer events anywhere
      const pointerMoveCleanup = listener(document, 'pointermove', handlePointerMove, {
        config: false,
        injector,
      });

      const pointerUpCleanup = listener(document, 'pointerup', handlePointerEnd, {
        config: false,
        injector,
      });

      const pointerCancelCleanup = listener(document, 'pointercancel', handlePointerEnd, {
        config: false,
        injector,
      });

      cleanupDocumentListeners = [pointerMoveCleanup, pointerUpCleanup, pointerCancelCleanup];
    }

    function handlePointerEnd(event: PointerEvent): void {
      if (event.pointerId === activePointerId) {
        stopDrag();
      }
    }

    function stopDrag(): void {
      dragging = false;
      activePointerId = null;
      onDragEnd?.();
      cleanupDocumentListeners.forEach(cleanup => cleanup());
      cleanupDocumentListeners = [];
    }

    /**
     * Update the thumb's value from a pointer event while dragging.
     *
     * Computes the pointer position relative to the slider track (inverting vertical coordinates so bottom = 0%, top = 100%), clamps it to [0, 100], maps it into the slider's value range, and sets the corresponding low or high value on the parent slider.
     *
     * @param event - The pointer event used to compute the new thumb position and value
     */
    function handlePointerMove(event: PointerEvent): void {
      if (rangeSlider().disabled() || !dragging || event.pointerId !== activePointerId) {
        return;
      }

      const track = rangeSlider().track();
      if (!track) {
        return;
      }

      const rect = track.nativeElement.getBoundingClientRect();

      // Calculate the pointer position as a percentage of the track
      // p.ex. for horizontal: (pointerX - trackLeft) / trackWidth
      // For horizontal RTL: (trackRight - pointerX) / trackWidth
      // For vertical, invert so bottom = 0%, top = 100%
      const isHorizontal = rangeSlider().orientation() === 'horizontal';
      let percentage: number;
      if (isHorizontal) {
        const offsetX = isRTL
          ? rect.right - (event.clientX - grabOffset)
          : event.clientX - grabOffset - rect.left;
        percentage = (offsetX / rect.width) * 100;
      } else {
        percentage = 100 - ((event.clientY - grabOffset - rect.top) / rect.height) * 100;
      }

      const min = rangeSlider().min();
      const max = rangeSlider().max();
      const rangeSize = max - min;

      const clampedPercentage = Math.max(0, Math.min(100, percentage));
      const computedValue = min + rangeSize * (clampedPercentage / 100);

      if (checkStackedOnMove) {
        checkStackedOnMove = false;
        stackedAtPress = rangeSlider().low() === rangeSlider().high();
      }

      if (stackedAtPress && handOffStackedDrag(event, computedValue)) {
        return;
      }

      // Update the appropriate value based on thumb type
      if (thumb() === 'low') {
        rangeSlider().setLowValue(computedValue);
      } else {
        rangeSlider().setHighValue(computedValue);
      }
    }

    /**
     * Stacked thumbs can only separate one way each, so the first real move decides which
     * thumb follows: if it heads where this thumb cannot go, the other thumb takes over.
     * Returns whether this move was handled.
     */
    function handOffStackedDrag(event: PointerEvent, computedValue: number): boolean {
      const delta = computedValue - value();
      // ignore jitter that would not change the stepped value
      if (Math.abs(delta) < rangeSlider().step() / 2) {
        return true;
      }
      stackedAtPress = false;

      const movingDown = delta < 0;
      if (movingDown !== (thumb() === 'high')) {
        return false;
      }

      const other = thumb() === 'low' ? 'high' : 'low';
      const offset = grabOffset;
      stopDrag();
      rangeSlider().focusThumb(other, event.pointerType === 'touch' ? 'touch' : 'mouse');
      rangeSlider().startThumbDrag(other, event, offset);
      // the other thumb's listeners attach mid-dispatch, so apply this move for it
      if (other === 'low') {
        rangeSlider().setLowValue(computedValue);
      } else {
        rangeSlider().setHighValue(computedValue);
      }
      return true;
    }

    function handleKeydown(event: KeyboardEvent): void {
      if (rangeSlider().disabled()) {
        return;
      }

      const multiplier = event.shiftKey ? 10 : 1;
      const currentValue = value();
      const step = rangeSlider().step() * multiplier;

      // determine the document direction
      const isRTL = getComputedStyle(element.nativeElement).direction === 'rtl';

      let newValue: number;

      switch (event.key) {
        case 'ArrowLeft':
          // in RTL the max end is on the left, so ArrowLeft increases the value
          newValue = isRTL
            ? Math.min(currentValue + step, rangeSlider().max())
            : Math.max(currentValue - step, rangeSlider().min());
          break;
        case 'ArrowDown':
          newValue = Math.max(currentValue - step, rangeSlider().min());
          break;
        case 'ArrowRight':
          // in RTL the min end is on the right, so ArrowRight decreases the value
          newValue = isRTL
            ? Math.max(currentValue - step, rangeSlider().min())
            : Math.min(currentValue + step, rangeSlider().max());
          break;
        case 'ArrowUp':
          newValue = Math.min(currentValue + step, rangeSlider().max());
          break;
        case 'Home':
          // Home is value-based (first allowed value = minimum), not visual
          newValue = rangeSlider().min();
          break;
        case 'End':
          // End is value-based (last allowed value = maximum), not visual
          newValue = rangeSlider().max();
          break;
        default:
          return;
      }

      // Update the appropriate value based on thumb type
      if (thumb() === 'low') {
        rangeSlider().setLowValue(newValue);
      } else {
        rangeSlider().setHighValue(newValue);
      }

      event.preventDefault();
    }

    function focus(origin: FocusOrigin = 'program'): void {
      focusMonitor.focusVia(element, origin, { preventScroll: true });
    }

    // Event listeners
    listener(element, 'pointerdown', handlePointerDown);
    listener(element, 'keydown', handleKeydown);

    // Register thumb with parent
    rangeSlider().addThumb(element, startDrag);

    // Cleanup on destroy
    onDestroy(() => rangeSlider().removeThumb(element));

    return {
      thumb,
      value,
      percentage,
    } satisfies NgpRangeSliderThumbState;
  },
);
