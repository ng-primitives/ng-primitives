import { BooleanInput } from '@angular/cdk/coercion';
import { booleanAttribute, Directive, input } from '@angular/core';
import { provideButtonState } from 'ng-primitives/button';
import { ngpPaginationFirst } from './pagination-first-state';

/**
 * The `NgpPaginationFirst` directive is used to create a pagination button that navigates to the first page.
 */
@Directive({
  selector: '[ngpPaginationFirst]',
  exportAs: 'ngpPaginationFirst',
  providers: [provideButtonState({ inherit: false })],
})
export class NgpPaginationFirst {
  /**
   * Whether the button is disabled.
   */
  readonly disabled = input<boolean, BooleanInput>(false, {
    alias: 'ngpPaginationFirstDisabled',
    transform: booleanAttribute,
  });

  protected readonly state = ngpPaginationFirst({
    disabled: this.disabled,
  });

  /**
   * Go to the first page.
   */
  goToFirstPage() {
    return this.state.goToFirstPage();
  }
}
