import { Component, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideX } from '@ng-icons/lucide';
import { NgpFormField, NgpLabel } from 'ng-primitives/form-field';
import {
  NgpTagInput,
  NgpTagInputField,
  NgpTagInputItem,
  NgpTagInputItemCell,
  NgpTagInputItemRemove,
  NgpTagInputList,
} from 'ng-primitives/tag-input';

@Component({
  selector: 'app-tag-input',
  imports: [
    NgpFormField,
    NgpLabel,
    NgpTagInput,
    NgpTagInputList,
    NgpTagInputItem,
    NgpTagInputItemCell,
    NgpTagInputItemRemove,
    NgpTagInputField,
    NgIcon,
  ],
  providers: [provideIcons({ lucideX })],
  template: `
    <div ngpFormField>
      <label ngpLabel>Topics</label>
      <div
        #tagInput="ngpTagInput"
        [(ngpTagInputValue)]="tags"
        (mousedown)="focusField($event, tagInput)"
        ngpTagInput
      >
        <div ngpTagInputList aria-label="Topics">
          @for (tag of tags(); track $index) {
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
        <input ngpTagInputField placeholder="Add a topic" />
      </div>
    </div>
  `,
  styles: `
    :host {
      display: contents;
    }

    [ngpFormField] {
      display: flex;
      flex-direction: column;
      gap: 6px;
      width: 320px;
    }

    [ngpLabel] {
      color: var(--ngp-text-primary);
      font-size: 0.875rem;
      line-height: 1.25rem;
      font-weight: 510;
      letter-spacing: -0.014em;
      margin: 0;
    }

    [ngpTagInput] {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px;
      box-sizing: border-box;
      min-height: 2.125rem;
      padding: 4px 6px;
      border-radius: 0.5rem;
      background-color: var(--ngp-background);
      box-shadow: var(--ngp-input-shadow);
    }

    [ngpTagInput]:has([ngpTagInputField][data-focus]) {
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
  `,
})
export default class TagInputExample {
  readonly tags = signal<string[]>(['Angular', 'Signals']);

  /**
   * A press on the box, outside a tag and the field, is meant for the field. The press is
   * handled, not the click: by the click the field has lost focus, which a form takes as touched.
   */
  focusField(event: MouseEvent, tagInput: NgpTagInput): void {
    if ((event.target as Element).closest('[ngpTagInputItem], [ngpTagInputField]')) {
      return;
    }

    event.preventDefault();
    tagInput.focus();
  }
}
