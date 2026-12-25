---
title: Tag Input | Angular Primitives
name: 'Tag Input'
sourceUrl: 'https://github.com/ng-primitives/ng-primitives/tree/next/packages/ng-primitives/tag-input'
---

# Tag Input

Turn typed text into a list of removable tags.

<docs-example name="tag-input"></docs-example>

## Import

Import the TagInput primitives from `ng-primitives/tag-input`.

```ts
import {
  NgpTagInput,
  NgpTagInputList,
  NgpTagInputItem,
  NgpTagInputItemCell,
  NgpTagInputItemRemove,
  NgpTagInputField,
} from 'ng-primitives/tag-input';
```

## Usage

Assemble the tag-input directives in your template. `ngpTagInputField` is a complete input (it composes `ngpInput` internally), so you do not add `ngpInput` separately.

```html
<div ngpTagInput [(ngpTagInputValue)]="tags">
  <div ngpTagInputList aria-label="Tags">
    @for (tag of tags(); track $index) {
    <span ngpTagInputItem [ngpTagInputItemValue]="tag">
      <span ngpTagInputItemCell>
        {{ tag }}
        <button ngpTagInputItemRemove>×</button>
      </span>
    </span>
    }
  </div>
  <input ngpTagInputField aria-label="Add a tag" />
</div>
```

The tags are the rows of a grid, and a row needs a cell: put the content of each tag and its remove button inside `ngpTagInputItemCell`.

The same tag can be added more than once unless `ngpTagInputValidate` refuses it, so track the loop by `$index`: tracking by the tag itself fails as soon as two tags are equal.

Without a bound value the tag input keeps the tags itself. Render them from the `tags` signal of the exported directive.

```html
<div ngpTagInput #tagInput="ngpTagInput" [ngpTagInputDefaultValue]="['Angular']">
  <div ngpTagInputList aria-label="Tags">
    @for (tag of tagInput.tags(); track $index) {
    <span ngpTagInputItem [ngpTagInputItemValue]="tag">
      <span ngpTagInputItemCell>
        {{ tag }}
        <button ngpTagInputItemRemove>×</button>
      </span>
    </span>
    }
  </div>
  <input ngpTagInputField aria-label="Add a tag" />
</div>
```

The examples send a press on the box, outside a tag and the field, to the field by calling `focus()` on `mousedown` and preventing its default. A `click` handler would be too late: by then the press has taken focus from the field, which a form takes as touched.

## Reusable Component

Create a reusable component that uses the `NgpTagInput` directive.

<docs-snippet name="tag-input"></docs-snippet>

## Schematics

Generate a reusable tag-input component using the Angular CLI.

```bash npm
ng g ng-primitives:primitive tag-input
```

### Options

- `path`: The path at which to create the component file.
- `prefix`: The prefix to apply to the generated component selector.
- `component-suffix`: The suffix to apply to the generated component class name.
- `file-suffix`: The suffix to apply to the generated component file name. Defaults to `component`.
- `styles`: How component styles should be generated. `css` (default) includes the full example styles; `unstyled` omits them entirely so you can style the component yourself.
- `example-styles` (deprecated): still supported for compatibility - `true` maps to `styles: css`, `false` maps to `styles: unstyled`.

## Examples

### Validation

A text that is not blank passes through `ngpTagInputTransform` and then `ngpTagInputValidate` before it becomes a tag. The validator receives the tag and the tags it would join, so rules such as a maximum or no duplicates are yours to write. A refused tag stays in the field to be corrected and is emitted through `ngpTagInputRejected`.

The transform receives the same tags, and a text it empties is skipped without being rejected. To drop a duplicate silently, use `(text, tags) => (tags.includes(text) ? '' : text)`.

Both functions must be pure. They must not call `add()` or `setValue()`, or change the bound value: such a change is overwritten when the text becomes a tag.

<docs-example name="tag-input-validation"></docs-example>

### Paste

A pasted text is split on the delimiters and on line breaks, and the pieces are added as one change. Pieces that are refused stay in the field, and a paste with no delimiter or line break in it is left to the browser.

## API Reference

The following directives are available to import from the `ng-primitives/tag-input` package:

### NgpTagInput

<api-docs name="NgpTagInput"></api-docs>

<api-reference-props name="NgpTagInput"></api-reference-props>

<api-reference-attributes>
  <api-attribute name="data-disabled" description="Applied when the tag input is disabled." />
  <api-attribute name="data-readonly" description="Applied when the tag input is read-only." />
</api-reference-attributes>

The directive is exported as `ngpTagInput`. A template variable such as `#tagInput="ngpTagInput"` gives access to:

<api-reference-config>
  <api-config-prop name="tags" type="Signal<string[]>" description="The current tags, whether the value is bound or not. With a bound value it is that value, so it follows a change once the host has written it back." />
  <api-config-prop name="add" type="(text: string) => boolean" description="Adds a text as one tag: trimmed, transformed and validated as a typed text is, but not split on the delimiters. The field is left as it is. Returns whether the text became a tag: false, with no event, for an empty text, a text the transform empties, and a disabled or read-only tag input." />
  <api-config-prop name="focus" type="() => void" description="Moves focus to the field." />
</api-reference-config>

### NgpTagInputList

<api-docs name="NgpTagInputList"></api-docs>

<api-reference-props name="NgpTagInputList"></api-reference-props>

### NgpTagInputItem

<api-docs name="NgpTagInputItem"></api-docs>

<api-reference-props name="NgpTagInputItem"></api-reference-props>

<api-reference-attributes>
  <api-attribute name="data-disabled" description="Applied when the tag input is disabled." />
  <api-attribute name="data-hover" description="Applied when the tag is hovered." />
  <api-attribute name="data-focus-visible" description="Applied when the tag is focused with the keyboard." />
</api-reference-attributes>

### NgpTagInputItemCell

<api-docs name="NgpTagInputItemCell"></api-docs>

### NgpTagInputItemRemove

<api-docs name="NgpTagInputItemRemove"></api-docs>

<api-reference-props name="NgpTagInputItemRemove"></api-reference-props>

<api-reference-attributes>
  <api-attribute name="data-disabled" description="Applied when the tag input is disabled or read-only." />
  <api-attribute name="data-hover" description="Applied when the button is hovered." />
  <api-attribute name="data-press" description="Applied when the button is pressed." />
</api-reference-attributes>

### NgpTagInputField

<api-docs name="NgpTagInputField"></api-docs>

<api-reference-props name="NgpTagInputField"></api-reference-props>

<api-reference-attributes>
  <api-attribute name="data-disabled" description="Applied when the tag input is disabled." />
  <api-attribute name="data-readonly" description="Applied when the tag input is read-only." />
  <api-attribute name="data-hover" description="Applied when the field is hovered." />
  <api-attribute name="data-focus" description="Applied when the field is focused." />
  <api-attribute name="data-press" description="Applied when the field is pressed." />
</api-reference-attributes>

## Global Configuration

You can configure the default options for all tag-inputs in your application by using the `provideTagInputConfig` function in a providers array.

```ts
import { provideTagInputConfig } from 'ng-primitives/tag-input';

bootstrapApplication(AppComponent, {
  providers: [
    provideTagInputConfig({
      removeLabel: tag => `Remove ${tag}`,
      removeDescription: 'Press Delete or Backspace to remove.',
    }),
  ],
});
```

### NgpTagInputConfig

<api-reference-config name="NgpTagInputConfig"></api-reference-config>

## Accessibility

The tags are exposed as the rows of a grid, so a screen reader hands the arrow keys, <kbd>Delete</kbd> and <kbd>Backspace</kbd> over to them. They share one tab stop: <kbd>Tab</kbd> reaches the tags once and then the field. While there is no tag, the list is a group. The list has no accessible name of its own; give it one with `aria-label` or `aria-labelledby`. The field is named by the label of a form field around it, or by an `aria-label` of its own.

Each tag that can be removed is described by "Press Delete or Backspace to remove.". Change the wording for the application with `provideTagInputConfig`; an empty text leaves the description out.

Each remove button is named after its tag, "Remove Angular" by default. Change the wording for one button with `ngpTagInputItemRemoveLabel`, or for the application with `provideTagInputConfig`. The primitive writes the `aria-label` of the button, so set the name through these and not with an `aria-label` of your own. The buttons are left out of the tab order, because <kbd>Delete</kbd> or <kbd>Backspace</kbd> on a tag does the same.

Text that is being composed with an input method is never turned into a tag before the composition ends.

### Keyboard Interactions

In the field:

- <kbd>Enter</kbd>: Add the typed text as a tag. In an empty field the key is left alone, so it submits a surrounding form.
- <kbd>,</kbd> or any other delimiter: Add the typed text as a tag.
- <kbd>Backspace</kbd>: In an empty field, move focus to the last tag.
- <kbd>Arrow Left</kbd>: In an empty field, move focus to the last tag (<kbd>Arrow Right</kbd> in a right-to-left layout).

On a tag:

- <kbd>Arrow Left</kbd> and <kbd>Arrow Right</kbd>: Move focus to the previous or next tag, and from the last tag to the field. The keys are mirrored in a right-to-left layout.
- <kbd>Arrow Up</kbd> and <kbd>Arrow Down</kbd>: Move focus to the previous or next tag. They stay on the first and the last tag.
- <kbd>Home</kbd>: Move focus to the first tag.
- <kbd>End</kbd>: Move focus to the last tag.
- <kbd>Delete</kbd> or <kbd>Backspace</kbd>: Remove the tag. Focus moves to the tag that takes its place, to the previous tag when the last one was removed, and to the field when none is left.
