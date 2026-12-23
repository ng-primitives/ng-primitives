import { Directive, input } from '@angular/core';
import { injectTagInputConfig } from '../config/tag-input-config';
import {
  ngpTagInputItemRemove,
  provideTagInputItemRemoveState,
} from './tag-input-item-remove-state';

/**
 * Apply the `ngpTagInputItemRemove` directive to a `button` element inside an `ngpTagInputItem`
 * to remove its tag.
 */
@Directive({
  selector: 'button[ngpTagInputItemRemove]',
  exportAs: 'ngpTagInputItemRemove',
  providers: [provideTagInputItemRemoveState()],
})
export class NgpTagInputItemRemove {
  private readonly config = injectTagInputConfig();

  /**
   * Builds the accessible name of the button from its tag. It is not applied to a button that
   * has an `aria-label` or `aria-labelledby` attribute of its own.
   * @default tag => `Remove ${tag}`
   */
  readonly label = input<(tag: string) => string>(this.config.removeLabel, {
    alias: 'ngpTagInputItemRemoveLabel',
  });

  protected readonly state = ngpTagInputItemRemove({ label: this.label });
}
