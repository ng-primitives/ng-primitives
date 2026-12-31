import { Directive, input } from '@angular/core';
import { provideRovingFocusItemState } from 'ng-primitives/roving-focus';
import { ngpTagInputItem, provideTagInputItemState } from './tag-input-item-state';

/**
 * Apply the `ngpTagInputItem` directive to an element that represents a tag. Delete or Backspace
 * removes a focused tag.
 */
@Directive({
  selector: '[ngpTagInputItem]',
  exportAs: 'ngpTagInputItem',
  providers: [provideTagInputItemState({ inherit: false }), provideRovingFocusItemState()],
})
export class NgpTagInputItem {
  /**
   * The tag the item shows.
   */
  readonly value = input.required<string>({ alias: 'ngpTagInputItemValue' });

  protected readonly state = ngpTagInputItem({ value: this.value });

  /**
   * Remove the tag.
   */
  remove(): void {
    this.state.remove();
  }
}
