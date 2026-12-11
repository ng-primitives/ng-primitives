import { BooleanInput } from '@angular/cdk/coercion';
import { booleanAttribute, Directive, input } from '@angular/core';
import { uniqueId } from 'ng-primitives/utils';
import { ngpAccordionContent } from './accordion-content-state';

/**
 * Apply the `ngpAccordionContent` directive to an element that represents the content of an accordion item.
 */
@Directive({
  selector: '[ngpAccordionContent]',
  exportAs: 'ngpAccordionContent',
})
export class NgpAccordionContent {
  /**
   * The id of the content region
   */
  readonly id = input<string>(uniqueId('ngp-accordion-content'));

  /**
   * Whether the content sets `role="region"` and an `aria-labelledby` naming its trigger.
   * @default true
   */
  readonly region = input<boolean, BooleanInput>(true, {
    alias: 'ngpAccordionContentRegion',
    transform: booleanAttribute,
  });

  constructor() {
    ngpAccordionContent({ id: this.id, region: this.region });
  }
}
