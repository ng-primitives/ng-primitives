import { Component, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideX } from '@ng-icons/lucide';
import { NgpDescription, NgpFormField, NgpLabel } from 'ng-primitives/form-field';
import {
  NgpTagInput,
  NgpTagInputField,
  NgpTagInputItem,
  NgpTagInputItemCell,
  NgpTagInputItemRemove,
  NgpTagInputList,
} from 'ng-primitives/tag-input';

@Component({
  selector: 'app-tag-input-validation',
  imports: [
    NgpFormField,
    NgpLabel,
    NgpDescription,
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
    <div class="flex w-[320px] flex-col gap-1.5" ngpFormField>
      <label
        class="m-0 text-sm font-[510] tracking-[-0.014em] text-zinc-900 dark:text-zinc-100"
        ngpLabel
      >
        Keywords
      </label>
      <p
        class="m-0 mb-1 text-xs leading-4 tracking-[-0.011em] text-zinc-600 dark:text-zinc-300"
        ngpDescription
      >
        Up to five keywords, in lower case, each one once.
      </p>
      <div
        class="box-border flex min-h-[2.125rem] flex-wrap items-center gap-1 rounded-lg bg-white px-1.5 py-1 shadow-[0_1px_2px_rgba(0,0,0,0.05),0_0_0_1px_rgba(0,0,0,0.1)] has-[input[data-focus]]:outline-2 has-[input[data-focus]]:outline-offset-2 has-[input[data-focus]]:outline-blue-500 dark:bg-zinc-950 dark:shadow-[0_1px_2px_rgba(255,255,255,0.007),0_0_0_1px_rgba(255,255,255,0.1)] dark:has-[input[data-focus]]:outline-blue-400"
        #tagInput="ngpTagInput"
        [ngpTagInputValue]="keywords()"
        [ngpTagInputTransform]="toLowerCase"
        [ngpTagInputValidate]="isAllowed"
        (ngpTagInputValueChange)="onValueChange($event)"
        (ngpTagInputRejected)="onRejected($event)"
        (mousedown)="focusField($event, tagInput)"
        ngpTagInput
      >
        <div class="contents" ngpTagInputList aria-label="Keywords">
          @for (keyword of keywords(); track $index) {
            <span
              class="inline-flex h-6 items-center rounded-full bg-white pr-0.5 pl-2 text-[0.8125rem] font-[510] tracking-[-0.006em] whitespace-nowrap text-zinc-900 ring-1 ring-black/10 outline-0 ring-inset focus:outline-2 focus:outline-offset-1 focus:outline-blue-500 dark:bg-zinc-950 dark:text-zinc-100 dark:ring-zinc-800 dark:focus:outline-blue-400"
              [ngpTagInputItemValue]="keyword"
              ngpTagInputItem
            >
              <span class="inline-flex items-center gap-1" ngpTagInputItemCell>
                {{ keyword }}
                <button
                  class="inline-flex size-5 cursor-pointer items-center justify-center rounded-full border-none bg-transparent p-0 text-xs text-zinc-500 transition-colors duration-150 outline-none data-[hover]:bg-zinc-50 data-[hover]:text-zinc-900 data-[press]:bg-zinc-100 dark:text-zinc-400 dark:data-[hover]:bg-zinc-900 dark:data-[hover]:text-zinc-100 dark:data-[press]:bg-zinc-800"
                  ngpTagInputItemRemove
                >
                  <ng-icon name="lucideX" />
                </button>
              </span>
            </span>
          }
        </div>
        <input
          class="h-6 min-w-24 flex-1 border-none bg-transparent px-1 text-sm tracking-[-0.006em] text-zinc-900 outline-none placeholder:text-zinc-400 dark:text-zinc-100"
          ngpTagInputField
          placeholder="Add a keyword"
        />
      </div>
      <p
        class="m-0 min-h-4 text-xs leading-4 tracking-[-0.011em] text-zinc-600 dark:text-zinc-300"
        aria-live="polite"
      >
        {{ message() }}
      </p>
    </div>
  `,
})
export default class TagInputValidationExample {
  readonly keywords = signal<string[]>(['angular', 'signals']);
  readonly message = signal('');

  readonly toLowerCase = (text: string): string => text.toLowerCase();

  readonly isAllowed = (keyword: string, keywords: readonly string[]): boolean =>
    keywords.length < 5 && !keywords.includes(keyword);

  onValueChange(keywords: string[]): void {
    this.keywords.set(keywords);
    this.message.set('');
  }

  onRejected(keyword: string): void {
    this.message.set(
      this.keywords().includes(keyword)
        ? `"${keyword}" is already a keyword.`
        : `"${keyword}" was not added: five keywords is the limit.`,
    );
  }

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
