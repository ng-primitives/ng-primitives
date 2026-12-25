import { Directive } from '@angular/core';
import { ngpTagInputItemCell, provideTagInputItemCellState } from './tag-input-item-cell-state';

/**
 * Apply the `ngpTagInputItemCell` directive to the element inside a tag that holds its content
 * and its remove button. A tag is a row of the grid, and a row needs a cell.
 */
@Directive({
  selector: '[ngpTagInputItemCell]',
  exportAs: 'ngpTagInputItemCell',
  providers: [provideTagInputItemCellState()],
})
export class NgpTagInputItemCell {
  protected readonly state = ngpTagInputItemCell({});
}
