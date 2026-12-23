import { Directive, input } from '@angular/core';
import { uniqueId } from 'ng-primitives/utils';
import { ngpTagInputField, provideTagInputFieldState } from './tag-input-field-state';

/**
 * Apply the `ngpTagInputField` directive to the `input` element new tags are typed into. It is a
 * complete input (form control, interactions, autofill), so it does not need to be combined with
 * `ngpInput`.
 */
@Directive({
  selector: 'input[ngpTagInputField]',
  exportAs: 'ngpTagInputField',
  providers: [provideTagInputFieldState()],
})
export class NgpTagInputField {
  /**
   * The id of the field.
   */
  readonly id = input<string>(uniqueId('ngp-tag-input-field'));

  protected readonly state = ngpTagInputField({ id: this.id });
}
