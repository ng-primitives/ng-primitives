import { Directive } from '@angular/core';
import { provideRovingFocusGroupState } from 'ng-primitives/roving-focus';
import { ngpTagInputList, provideTagInputListState } from './tag-input-list-state';

/**
 * Apply the `ngpTagInputList` directive to the element that contains the tags. The arrow keys,
 * Home and End move between the tags, which share one tab stop.
 */
@Directive({
  selector: '[ngpTagInputList]',
  exportAs: 'ngpTagInputList',
  providers: [provideTagInputListState(), provideRovingFocusGroupState({ inherit: false })],
})
export class NgpTagInputList {
  protected readonly state = ngpTagInputList({});
}
