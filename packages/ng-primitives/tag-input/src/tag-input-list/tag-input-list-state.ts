import { signal } from '@angular/core';
import { injectElementRef } from 'ng-primitives/internal';
import { ngpRovingFocusGroup } from 'ng-primitives/roving-focus';
import { attrBinding, createPrimitive } from 'ng-primitives/state';
import { injectTagInputState } from '../tag-input/tag-input-state';

/**
 * Public state surface for the TagInputList primitive.
 */
export interface NgpTagInputListState {}

/**
 * Inputs for configuring the TagInputList primitive.
 */
export interface NgpTagInputListProps {}

export const [
  NgpTagInputListStateToken,
  ngpTagInputList,
  injectTagInputListState,
  provideTagInputListState,
] = createPrimitive('NgpTagInputList', ({}: NgpTagInputListProps): NgpTagInputListState => {
  const element = injectElementRef();
  const tagInput = injectTagInputState();

  // The tags share one tab stop. Wrapping stays off, because the arrow key that leaves the last
  // tag moves on to the field.
  ngpRovingFocusGroup({
    orientation: signal('horizontal'),
    disabled: tagInput().disabled,
    inherit: false,
  });

  attrBinding(element, 'role', 'list');

  return {} satisfies NgpTagInputListState;
});
