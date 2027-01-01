---
title: Select | Angular Primitives
name: 'Select'
sourceUrl: 'https://github.com/ng-primitives/ng-primitives/tree/next/packages/ng-primitives/select'
---

# Select

A select is a form control that allows users to select options from a list.

<docs-example name="select"></docs-example>

## Import

Import the Select primitives from `ng-primitives/select`.

```ts
import {
  NgpSelect,
  NgpSelectDropdown,
  NgpSelectPortal,
  NgpSelectOption,
  NgpSelectInput,
  NgpSelectList,
} from 'ng-primitives/select';
```

## Usage

Assemble the select directives in your template.

```html
<div ngpSelect>
  <div *ngpSelectPortal ngpSelectDropdown>
    <div ngpSelectOptionValue="option-1" ngpSelectOption>One</div>
    <div ngpSelectOptionValue="option-2" ngpSelectOption>Two</div>
    <div ngpSelectOptionValue="option-3" ngpSelectOption>Three</div>
  </div>
</div>
```

## Reusable Component

Create a reusable component that uses the `NgpSelect` directive.

<docs-snippet name="select"></docs-snippet>

## Schematics

Generate a reusable select component using the Angular CLI.

```bash npm
ng g ng-primitives:primitive select
```

### Options

- `path`: The path at which to create the component file.
- `prefix`: The prefix to apply to the generated component selector.
- `component-suffix`: The suffix to apply to the generated component class name.
- `file-suffix`: The suffix to apply to the generated component file name. Defaults to `component`.
- `styles`: How component styles should be generated. `css` (default) includes the full example styles; `unstyled` omits them entirely so you can style the component yourself.
- `example-styles` (deprecated): still supported for compatibility - `true` maps to `styles: css`, `false` maps to `styles: unstyled`.

## Examples

### Controlled and Uncontrolled

Use `ngpSelectDefaultValue` to set the initial selection and let the select manage it from there.

```html
<div ngpSelect ngpSelectDefaultValue="option-1">...</div>
```

Use `ngpSelectValue` to control the selection yourself. Selecting an option emits `ngpSelectValueChange`, and the selection only changes once you update the value. A two-way binding does this for you.

```html
<div ngpSelect [(ngpSelectValue)]="value">...</div>

<!-- Decide what to do with each change -->
<div ngpSelect [ngpSelectValue]="value()" (ngpSelectValueChange)="onValueChange($event)">...</div>
```

A select whose `ngpSelectValue` is `undefined` from the start is uncontrolled until it receives a value. After that, setting it back to `undefined` clears the selection.

Use one or the other, not both. If you set both, the default value comes back when you set `ngpSelectValue` to `undefined`.

### Custom Offset

You can customize the offset using either a simple number or an object for more precise control:

```html
<!-- Simple number offset -->
<div ngpSelect [ngpSelectDropdownOffset]="12">Dropdown with 12px offset</div>

<!-- Object offset for precise control -->
<div ngpSelect [ngpSelectDropdownOffset]="{mainAxis: 8, crossAxis: 4, alignmentAxis: 2}">
  Dropdown with custom offset
</div>
```

### Select Form Field

The select can be used within a form field for better integration with form controls.

<docs-example name="select-form-field"></docs-example>

### Native Select

The native select is a simple wrapper around the native `select` element.

<docs-example name="native-select"></docs-example>

### Native Select Form Field

The select automatically integrates with the form field primitives.

<docs-example name="native-select-form-field"></docs-example>

### Select with Custom Container

The select component can be rendered inside a custom container. You can open DevTools and inspect the DOM to see it mounted within this container.

<docs-example name="select-custom-container"></docs-example>

### Virtualized Large Lists

When dealing with large datasets (thousands of items), you can use TanStack Virtual or other virtualization libraries to efficiently render only the visible options, improving performance:

<docs-example name="select-virtual"></docs-example>

### Custom Option Behavior

Options without a value do not perform any selection by default. You can use this to implement custom behavior, such as clearing the selection. These options are still included in keyboard navigation.

<docs-example name="select-custom-option"></docs-example>

### Searchable Select

Add `ngpSelectInput` inside the dropdown to provide a search field. Filtering is left to the consumer. Wrap the options in `ngpSelectList` to keep the accessibility tree valid, and set `aria-haspopup="dialog"` on the `ngpSelect` element (see Accessibility below).

<docs-example name="select-input"></docs-example>

### Modal

By default a click outside the open dropdown closes it and also reaches what is underneath: a button fires, a link navigates. Set `ngpSelectDropdownModal` to make the rest of the page `inert` while the dropdown is open, so a click outside only closes the dropdown.

```html
<div ngpSelect ngpSelectDropdownModal>...</div>
```

- The select stays usable, so clicking it again closes the dropdown.
- An outside click closes the topmost modal overlay only, one layer at a time. A click fired from code, such as `element.click()` or a test's `fireEvent.click`, does not close it.
- The document still scrolls. Any other scroll container, such as the `<main>` of an app shell, is `inert` and does not scroll with the wheel.
- Toasts stay usable. Add the `data-ngp-modal-exempt` attribute to any other element that must stay usable, such as the container of a third-party overlay library.

End-to-end tests that click something outside an open modal select have to close it first: the target is `inert`, so a Playwright click waits for it to take pointer events and times out.

## API Reference

The following directives are available to import from the `ng-primitives/select` package:

### NgpSelect

<api-docs name="NgpSelect"></api-docs>

<api-reference-props name="NgpSelect"></api-reference-props>

### NgpSelectDropdown

<api-docs name="NgpSelectDropdown"></api-docs>

<api-reference-props name="NgpSelectDropdown"></api-reference-props>

<api-reference-attributes>
  <api-attribute name="data-reference-hidden" description="Applied while the element the dropdown is positioned against is scrolled or clipped out of view." />
</api-reference-attributes>

<api-reference-css-vars>
  <api-css-var name="--ngp-select-transform-origin" description="The transform origin of the select dropdown for animations." />
  <api-css-var name="--ngp-select-available-width" description="The available width of the dropdown before it overflows the viewport." />
  <api-css-var name="--ngp-select-available-height" description="The available height of the dropdown before it overflows the viewport." />
</api-reference-css-vars>

### NgpSelectPortal

<api-docs name="NgpSelectPortal"></api-docs>

<api-reference-props name="NgpSelectPortal"></api-reference-props>

### NgpSelectOption

<api-docs name="NgpSelectOption"></api-docs>

<api-reference-props name="NgpSelectOption"></api-reference-props>

<api-reference-attributes>
  <api-attribute name="data-selected" description="Applied when the option is selected." />
  <api-attribute name="data-active" description="Applied when the option is active." />
  <api-attribute name="data-focus-visible" description="Applied to the active option when the keyboard made it active. Hover removes it, so a keyboard focus ring can be styled apart from the hover highlight." />
  <api-attribute name="data-disabled" description="Applied when the option is disabled." />
</api-reference-attributes>

### NgpSelectInput

<api-docs name="NgpSelectInput"></api-docs>

<api-reference-props name="NgpSelectInput"></api-reference-props>

### NgpSelectList

<api-docs name="NgpSelectList"></api-docs>

<api-reference-props name="NgpSelectList"></api-reference-props>

### NgpNativeSelect

<api-docs name="NgpNativeSelect"></api-docs>

<api-reference-props name="NgpNativeSelect"></api-reference-props>

<api-reference-attributes>
  <api-attribute name="data-hover" description="Applied when the element is hovered." />
  <api-attribute name="data-focus-visible" description="Applied when the element is focused." />
  <api-attribute name="data-disabled" description="Applied when the element is disabled." />
</api-reference-attributes>

## Global Configuration

You can configure the default options for all selects in your application by using the `provideSelectConfig` function in a providers array.

```ts
import { provideSelectConfig } from 'ng-primitives/select';

bootstrapApplication(AppComponent, {
  providers: [
    provideSelectConfig({
      placement: 'bottom',
      container: document.body,
      flip: true,
      offset: 4,
      modal: false,
    }),
  ],
});
```

### NgpSelectConfig

<api-reference-config name="NgpSelectConfig"></api-reference-config>

## Accessibility

The select primitive follows the [WAI-ARIA Combobox pattern](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/). The trigger uses `role="combobox"` with `aria-expanded` and `aria-controls`. The dropdown uses `role="listbox"` (with `aria-multiselectable` reflecting `ngpSelectMultiple`) and options use `role="option"` with `aria-selected`. Focus is managed using `aria-activedescendant`. A disabled select exposes `aria-disabled` on the `ngpSelect` element, or the native `disabled` attribute on `ngpSelectInput` while the input is rendered. A disabled option, and every option of a disabled select, exposes `aria-disabled`.

When a search input (`ngpSelectInput`) is used, the combobox semantics move to the input, which receives focus when the dropdown opens. The dropdown becomes a `dialog` wrapping the input and an `ngpSelectList` (`role="listbox"`), and the input drives the options via `aria-activedescendant` and `aria-controls`. Naming is left to the consumer, so add an `aria-label` (or `aria-labelledby`) to both the dropdown dialog and the list.

The select never sets or removes `aria-haspopup`, and the dropdown is rendered only while open, so the closed trigger cannot tell that it opens a dialog. When the dropdown holds both `ngpSelectInput` and `ngpSelectList`, put `aria-haspopup="dialog"` on the `ngpSelect` element; without it the trigger keeps the combobox role's implicit `listbox` popup, and `ngpSelectInput` logs a warning in development mode. Keep the attribute in place while the dropdown is open as well as closed: the development check reads it when the search input appears, so a binding that drops it while open still warns. A static attribute is the simplest way; bind `[attr.aria-haspopup]` only for a select that sometimes has no search input.

A modal select makes the rest of the page `inert` while the dropdown is open, so screen readers only reach the select and its dropdown. Elements with `data-ngp-modal-exempt`, such as the toast region, and `aria-live` regions placed directly in `<body>` stay reachable. A live region nested in the page, such as a form error, is `inert` too while the dropdown is open.

### Keyboard Interactions

- <kbd>Enter</kbd>: Open the dropdown or select the active option.
- <kbd>Space</kbd>: Toggle the dropdown.
- <kbd>ArrowDown</kbd>: Open the dropdown or move to the next option.
- <kbd>ArrowUp</kbd>: Open the dropdown or move to the previous option.
- <kbd>Home</kbd>: Move to the first option.
- <kbd>End</kbd>: Move to the last option.

When a search input (`ngpSelectInput`) has focus, <kbd>Home</kbd> and <kbd>End</kbd> keep their text editing behaviour and move the caret within the search term. <kbd>Space</kbd> types a space rather than toggling the dropdown.
