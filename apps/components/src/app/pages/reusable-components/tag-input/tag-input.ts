import { afterNextRender, Component, ElementRef, inject, Injector, input } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ControlValueAccessor } from '@angular/forms';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideX } from '@ng-icons/lucide';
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
    NgIcon,
    NgpTagInputList,
    NgpTagInputItem,
    NgpTagInputItemCell,
    NgpTagInputItemRemove,
    NgpTagInputField,
  ],
  providers: [provideValueAccessor(TagInput), provideIcons({ lucideX })],
  template: `
    <div [attr.aria-label]="ariaLabel()" ngpTagInputList>
      @for (tag of state().value(); track $index) {
        <span [ngpTagInputItemValue]="tag" ngpTagInputItem>
          <span ngpTagInputItemCell>
            {{ tag }}
            <button ngpTagInputItemRemove>
              <ng-icon name="lucideX" />
            </button>
          </span>
        </span>
      }
    </div>
    <input [placeholder]="placeholder()" [attr.aria-label]="ariaLabel()" ngpTagInputField />
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px;
      box-sizing: border-box;
      min-height: 2.125rem;
      width: 320px;
      padding: 4px 6px;
      border-radius: 0.5rem;
      background-color: var(--ngp-background);
      box-shadow: var(--ngp-input-shadow);
    }

    :host:has([ngpTagInputField][data-focus]) {
      outline: 2px solid var(--ngp-focus-ring);
      outline-offset: 2px;
    }

    /* the tags and the field wrap as one row */
    [ngpTagInputList] {
      display: contents;
    }

    [ngpTagInputItem] {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      height: 1.5rem;
      padding: 0 2px 0 8px;
      border-radius: 9999px;
      background-color: var(--ngp-background);
      box-shadow: inset 0 0 0 1px var(--ngp-border);
      color: var(--ngp-text-primary);
      font-size: 0.8125rem;
      font-weight: 510;
      letter-spacing: -0.006em;
      white-space: nowrap;
      outline: none;
    }

    /* the cell is there for the grid, and takes no part in the layout */
    [ngpTagInputItemCell] {
      display: contents;
    }

    [ngpTagInputItem]:focus {
      outline: 2px solid var(--ngp-focus-ring);
      outline-offset: 1px;
    }

    [ngpTagInputItem][data-disabled] {
      color: var(--ngp-text-disabled);
    }

    [ngpTagInputItemRemove] {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 1.25rem;
      height: 1.25rem;
      padding: 0;
      border: none;
      border-radius: 50%;
      background-color: transparent;
      color: var(--ngp-text-tertiary);
      font-size: 0.75rem;
      cursor: pointer;
      outline: none;
      transition:
        color 150ms cubic-bezier(0.4, 0, 0.2, 1),
        background-color 150ms cubic-bezier(0.4, 0, 0.2, 1);
    }

    [ngpTagInputItemRemove][data-hover] {
      background-color: var(--ngp-background-hover);
      color: var(--ngp-text-primary);
    }

    [ngpTagInputItemRemove][data-press] {
      background-color: var(--ngp-background-active);
    }

    [ngpTagInputItemRemove][data-disabled] {
      color: var(--ngp-text-disabled);
      cursor: not-allowed;
    }

    [ngpTagInputField] {
      flex: 1;
      min-width: 6rem;
      height: 1.5rem;
      padding: 0 4px;
      border: none;
      background-color: transparent;
      color: var(--ngp-text-primary);
      font-size: 0.875rem;
      letter-spacing: -0.006em;
      outline: none;
    }

    [ngpTagInputField]::placeholder {
      color: var(--ngp-text-placeholder);
    }

    [ngpTagInputField][data-disabled] {
      color: var(--ngp-text-disabled);
      cursor: not-allowed;
    }

    /* Reduce motion for users who prefer reduced motion. */
    @media (prefers-reduced-motion: reduce) {
      [ngpTagInputItemRemove] {
        transition-duration: 0s;
      }
    }
  `,
  host: {
    '[attr.aria-label]': 'null',
    '(focusout)': 'onFocusOut($event)',
    '(mousedown)': 'focusField($event)',
  },
})
export class TagInput implements ControlValueAccessor {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  /** Access the tag input state. */
  protected readonly state = injectTagInputState();

  /** The placeholder of the field. */
  readonly placeholder = input<string>('');

  /** Forward the aria-label to the field and to the tags, which need a name as a grid. */
  readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' });

  /** The onChange callback function. */
  private onChange?: ChangeFn<string[]>;

  /** The onTouched callback function. */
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
