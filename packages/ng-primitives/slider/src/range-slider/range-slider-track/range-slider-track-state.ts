import { injectElementRef } from 'ng-primitives/internal';
import { createPrimitive, dataBinding, listener } from 'ng-primitives/state';
import { injectRangeSliderState } from '../range-slider/range-slider-state';

/**
 * Public state surface for the RangeSliderTrack primitive.
 */
export interface NgpRangeSliderTrackState {}

/**
 * Inputs for configuring the RangeSliderTrack primitive.
 */
export interface NgpRangeSliderTrackProps {}

export const [
  NgpRangeSliderTrackStateToken,
  ngpRangeSliderTrack,
  injectRangeSliderTrackState,
  provideRangeSliderTrackState,
] = createPrimitive('NgpRangeSliderTrack', ({}: NgpRangeSliderTrackProps) => {
  const element = injectElementRef<HTMLElement>();
  const rangeSlider = injectRangeSliderState();

  // Host bindings
  dataBinding(element, 'data-orientation', () => rangeSlider().orientation());
  dataBinding(element, 'data-disabled', () => rangeSlider().disabled());

  /** The pointer position as a percentage (0-1) of the track, with vertical inverted so bottom = min. */
  function getPointerPercentage(event: PointerEvent): number {
    const isHorizontal = rangeSlider().orientation() === 'horizontal';
    const rect = element.nativeElement.getBoundingClientRect();
    // use the direction of the thumb as it may differ from the track direction
    const direction = getComputedStyle(
      (rangeSlider().thumbs()[0] ?? element).nativeElement,
    ).direction;
    const isRTL = isHorizontal && direction === 'rtl';
    const offsetX = isRTL ? rect.right - event.clientX : event.clientX - rect.left;
    const position = isHorizontal ? offsetX : event.clientY - rect.top;
    const size = isHorizontal ? rect.width : rect.height;
    const rawPercentage = size === 0 ? 0 : position / size;
    return isHorizontal ? rawPercentage : 1 - rawPercentage;
  }

  function setThumbValue(thumb: 'low' | 'high', percentage: number): void {
    const min = rangeSlider().min();
    const max = rangeSlider().max();
    const value = min + (max - min) * Math.max(0, Math.min(1, percentage));

    if (thumb === 'low') {
      rangeSlider().setLowValue(value);
    } else {
      rangeSlider().setHighValue(value);
    }
  }

  // Pressing the track jumps the nearest thumb to the pointer, then that thumb takes over the drag
  function handlePointerDown(event: PointerEvent): void {
    // only the primary button drags, so a right-click doesn't move the value
    if (rangeSlider().disabled() || event.button !== 0) {
      return;
    }

    // prevent text selection
    event.preventDefault();

    // a press on a thumb is dragged by the thumb itself; moving the nearest thumb
    // here as well would drag both when they overlap
    const target = event.target as Node;
    if (
      rangeSlider()
        .thumbs()
        .some(thumb => thumb.nativeElement.contains(target))
    ) {
      return;
    }

    const percentage = getPointerPercentage(event);
    const thumb = rangeSlider().getClosestThumb(percentage * 100);
    // start the drag first, so the jump to the pointer is part of it
    rangeSlider().focusThumb(thumb, event.pointerType === 'touch' ? 'touch' : 'mouse');
    rangeSlider().startThumbDrag(thumb, event);
    setThumbValue(thumb, percentage);
  }

  // Event listener
  listener(element, 'pointerdown', handlePointerDown);

  // Prevent mousedown default to stop the browser from stealing focus
  // from the thumb after a pointerdown-initiated focusVia call.
  listener(element, 'mousedown', (event: MouseEvent) => {
    if (!rangeSlider().disabled()) {
      event.preventDefault();
    }
  });

  // Register track with parent
  rangeSlider().setTrack(element);

  return {} satisfies NgpRangeSliderTrackState;
});
