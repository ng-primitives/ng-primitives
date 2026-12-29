import { BooleanInput } from '@angular/cdk/coercion';
import { booleanAttribute, Directive, input } from '@angular/core';
import { provideButtonState } from 'ng-primitives/button';
import { ngpPaginationNext } from './pagination-next-state';

/**
 * The `NgpPaginationNext` directive is used to create a pagination button that navigates to the next page.
 */
@Directive({
  selector: '[ngpPaginationNext]',
  exportAs: 'ngpPaginationNext',
  providers: [provideButtonState({ inherit: false })],
})
export class NgpPaginationNext {
  /**
   * Whether the button is disabled.
   */
  readonly disabled = input<boolean, BooleanInput>(false, {
    alias: 'ngpPaginationNextDisabled',
    transform: booleanAttribute,
  });

  protected readonly state = ngpPaginationNext({
    disabled: this.disabled,
  });

  /**
   * Go to the next page.
   */
  goToNextPage(): void {
    return this.state.goToNextPage();
  }
}
