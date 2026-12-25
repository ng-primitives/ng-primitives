import { afterNextRender, Component, ElementRef, inject, Injector, input } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ControlValueAccessor } from '@angular/forms';
import {
  injectTagInputState,
  NgpTagInput,
  NgpTagInputField,
  NgpTagInputItem,
  NgpTagInputItemCell,
  NgpTagInputItemRemove,
  NgpTagInputList,
} from 'ng-primitives/tag-input';
import { ChangeFn, provideValueAccessor, TouchedFn } from 'ng-primitives/utils';

/**
 * Inline fixture mirroring `apps/components/.../reusable-components/tag-input/tag-input.ts`.
 * Used by the reusable-component test suites.
 */
@Component({
  selector: 'app-tag-input',
  hostDirectives: [
    {
      directive: NgpTagInput,
      inputs: [
        'ngpTagInputValue:value',
        'ngpTagInputDisabled:disabled',
        'ngpTagInputReadonly:readonly',
        'ngpTagInputDelimiters:delimiters',
        'ngpTagInputTransform:transform',
        'ngpTagInputValidate:validate',
      ],
      outputs: ['ngpTagInputValueChange:valueChange', 'ngpTagInputRejected:rejected'],
    },
  ],
  imports: [
    NgpTagInputList,
    NgpTagInputItem,
    NgpTagInputItemCell,
    NgpTagInputItemRemove,
    NgpTagInputField,
  ],
  providers: [provideValueAccessor(TagInputFixture)],
  template: `
    <div [attr.aria-label]="ariaLabel()" ngpTagInputList>
      @for (tag of state().value(); track $index) {
        <span [ngpTagInputItemValue]="tag" [attr.data-tag]="tag" ngpTagInputItem>
          <span ngpTagInputItemCell>
            {{ tag }}
            <button ngpTagInputItemRemove>×</button>
          </span>
        </span>
      }
    </div>
    <input [attr.aria-label]="ariaLabel()" ngpTagInputField />
  `,
  host: {
    '[attr.aria-label]': 'null',
    '(focusout)': 'onFocusOut($event)',
    '(mousedown)': 'focusField($event)',
  },
})
export class TagInputFixture implements ControlValueAccessor {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  protected readonly state = injectTagInputState();
  readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' });
  private onChange?: ChangeFn<string[]>;
  protected onTouched?: TouchedFn;

  constructor() {
    this.state()
      .valueChange.pipe(takeUntilDestroyed())
      .subscribe(value => {
        this.onChange?.(value);

        // A tag removed with the mouse while focus is elsewhere is followed by no blur, which
        // is what a control with `updateOn: 'blur'` waits for.
        if (!this.hasFocus()) {
          this.onTouched?.();
        }
      });
  }

  /** Focus that moves between the field and the tags has not left the control. */
  protected onFocusOut(event: FocusEvent): void {
    if (this.element.nativeElement.contains(event.relatedTarget as Node | null)) {
      return;
    }

    const fromTag = (event.target as Element).closest('[ngpTagInputItem]');

    if (event.relatedTarget || !fromTag) {
      this.onTouched?.();
      return;
    }

    // A focused tag that is removed loses focus to nothing, and the tag input moves focus to a
    // neighbour once it has rendered. Only then is it known whether focus has left. A tag stays
    // the active element when the window loses focus, so the document is asked as well.
    afterNextRender(
      () => {
        if (!this.hasFocus() || !this.element.nativeElement.ownerDocument.hasFocus()) {
          this.onTouched?.();
        }
      },
      { injector: this.injector },
    );
  }

  private hasFocus(): boolean {
    // the root node's active element, since the document's is retargeted to a shadow host
    const host = this.element.nativeElement;
    const root = host.getRootNode() as Node & Partial<DocumentOrShadowRoot>;

    return host.contains(root.activeElement ?? null);
  }

  /**
   * A press on the box, outside a tag and the field, is meant for the field. The press is
   * handled, not the click: by the click the field has lost focus, which a form takes as touched.
   */
  protected focusField(event: MouseEvent): void {
    if ((event.target as Element).closest('[ngpTagInputItem], [ngpTagInputField]')) {
      return;
    }

    event.preventDefault();
    this.state().focus();
  }

  writeValue(value: string[] | null): void {
    // writing a value from the model must not re-emit through onChange
    this.state().setValue(value ?? [], { emit: false });
  }

  registerOnChange(fn: ChangeFn<string[]>): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: TouchedFn): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.state().setDisabled(isDisabled);
  }
}
