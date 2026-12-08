import { NgpOrientation } from 'ng-primitives/common';

/**
 * How far along the slider axis the pointer is from the thumb's centre, so a drag can keep
 * the grabbed point under the pointer instead of snapping the thumb's centre to it.
 */
export function getGrabOffset(
  thumb: HTMLElement,
  event: PointerEvent,
  orientation: NgpOrientation,
): number {
  const rect = thumb.getBoundingClientRect();
  return orientation === 'horizontal'
    ? event.clientX - (rect.left + rect.width / 2)
    : event.clientY - (rect.top + rect.height / 2);
}
