import { injectElementRef } from 'ng-primitives/internal';
import { attrBinding, createPrimitive } from 'ng-primitives/state';

/**
 * Public state surface for the TagInputItemCell primitive.
 */
export interface NgpTagInputItemCellState {}

/**
 * Inputs for configuring the TagInputItemCell primitive.
 */
export interface NgpTagInputItemCellProps {}

export const [
  NgpTagInputItemCellStateToken,
  ngpTagInputItemCell,
  injectTagInputItemCellState,
  provideTagInputItemCellState,
] = createPrimitive(
  'NgpTagInputItemCell',
  ({}: NgpTagInputItemCellProps): NgpTagInputItemCellState => {
    const element = injectElementRef();

    attrBinding(element, 'role', 'gridcell');

    return {} satisfies NgpTagInputItemCellState;
  },
);
