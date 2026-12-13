import { injectElementRef } from 'ng-primitives/internal';
import { createPrimitive, dataBinding, listener } from 'ng-primitives/state';
import { injectSliderState } from '../slider/slider-state';

/**
 * Public state surface for the Slider Track primitive.
 */
export interface NgpSliderTrackState {}

/**
 * Inputs for configuring the Slider Track primitive.
 */
export interface NgpSliderTrackProps {}

export const [
  NgpSliderTrackStateToken,
  ngpSliderTrack,
  injectSliderTrackState,
  provideSliderTrackState,
] = createPrimitive('NgpSliderTrack', ({}: NgpSliderTrackProps): NgpSliderTrackState => {
  const element = injectElementRef<HTMLElement>();
  const slider = injectSliderState();

  // Host bindings
  dataBinding(element, 'data-orientation', () => slider().orientation());
  dataBinding(element, 'data-disabled', () => slider().disabled());

  // Register track for thumb measurements
  slider().setTrack(element);

  function setValueFromPointer(event: PointerEvent): void {
    const rect = element.nativeElement.getBoundingClientRect();
    const isHorizontal = slider().orientation() === 'horizontal';
    // use the direction of the thumb as it may differ from the track direction
    const direction = getComputedStyle((slider().thumb() ?? element).nativeElement).direction;
    const isRTL = isHorizontal && direction === 'rtl';
    const offsetX = isRTL ? rect.right - event.clientX : event.clientX - rect.left;
    const position = isHorizontal ? offsetX : event.clientY - rect.top;
    const size = isHorizontal ? rect.width : rect.height;
    const rawPercentage = size === 0 ? 0 : position / size;
    // Invert percentage for vertical sliders so bottom = min, top = max
    const percentage = isHorizontal ? rawPercentage : 1 - rawPercentage;
    const value =
      slider().min() + (slider().max() - slider().min()) * Math.max(0, Math.min(1, percentage));

    slider().setValue(value);
  }

  // Pressing the track jumps the thumb to the pointer, then the thumb takes over the drag
  listener(element, 'pointerdown', (event: PointerEvent) => {
    // only the primary button drags, so a right-click doesn't move the value
    if (slider().disabled() || event.button !== 0) {
      return;
    }

    // prevent text selection
    event.preventDefault();

    // a press on a nested thumb is dragged by the thumb itself
    if (
      slider()
        .thumb()
        ?.nativeElement.contains(event.target as Node)
    ) {
      return;
    }

    // start the drag first, so the jump to the pointer is part of it
    slider().focusThumb(event.pointerType === 'touch' ? 'touch' : 'mouse');
    slider().startThumbDrag(event);
    setValueFromPointer(event);
  });

  // Prevent mousedown default to stop the browser from stealing focus
  // from the thumb after a pointerdown-initiated focusVia call.
  listener(element, 'mousedown', (event: MouseEvent) => {
    if (!slider().disabled()) {
      event.preventDefault();
    }
  });

  return {} satisfies NgpSliderTrackState;
});
