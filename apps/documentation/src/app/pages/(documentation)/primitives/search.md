---
title: Search | Angular Primitives
name: 'Search'
sourceUrl: 'https://github.com/ng-primitives/ng-primitives/tree/next/packages/ng-primitives/search'
---

# Search

The search primitive is a form control that allows users to enter a search query and clear the input.

<docs-example name="search"></docs-example>

## Import

Import the Search primitives from `ng-primitives/search`.

```ts
import { NgpSearch, NgpSearchClear } from 'ng-primitives/search';
```

## Usage

Assemble the search directives in your template.

```html
<div ngpFormField>
  <label ngpLabel>Label</label>
  <div ngpSearch>
    <input ngpInput type="search" />
    <button ngpSearchClear ngpButton aria-label="Clear search">Clear</button>
  </div>
</div>
```

## Reusable Component

Create a search component that uses the `NgpSearch` directive.

<docs-snippet name="search"></docs-snippet>

## Schematics

Generate a reusable search component using the Angular CLI.

```bash npm
ng g ng-primitives:primitive search
```

### Options

- `path`: The path at which to create the component file.
- `prefix`: The prefix to apply to the generated component selector.
- `component-suffix`: The suffix to apply to the generated component class name.
- `file-suffix`: The suffix to apply to the generated component file name. Defaults to `component`.
- `styles`: How component styles should be generated. `css` (default) includes the full example styles; `unstyled` omits them entirely so you can style the component yourself.
- `example-styles` (deprecated): still supported for compatibility - `true` maps to `styles: css`, `false` maps to `styles: unstyled`.

## API Reference

The following directives are available to import from the `ng-primitives/search` package:

### NgpSearch

<api-docs name="NgpSearch"></api-docs>

<api-reference-props name="NgpSearch"></api-reference-props>

<api-reference-attributes>
  <api-attribute name="data-empty" description="Applied when the input is empty." />
</api-reference-attributes>

### NgpSearchClear

<api-docs name="NgpSearchClear"></api-docs>

<api-reference-props name="NgpSearchClear"></api-reference-props>

<api-reference-attributes>
  <api-attribute name="data-empty" description="Applied when the search field is empty." />
  <api-attribute name="data-disabled" description="Applied when the input is disabled or read-only." />
</api-reference-attributes>

## Accessibility

Adheres to the [Search WAI-ARIA design pattern](https://www.w3.org/TR/wai-aria-1.2/#searchbox).

### Keyboard Interaction

- <kbd>Esc</kbd> - Clears the search field, unless it is disabled or read-only. An Escape that cancels an IME composition leaves the field alone. Inside a dialog or popover, an Escape that clears text does not dismiss the overlay. The next Escape follows the overlay's own `closeOnEscape` setting.
