---
title: Listbox | Angular Primitives
name: 'Listbox'
sourceUrl: 'https://github.com/ng-primitives/ng-primitives/tree/next/packages/ng-primitives/listbox'
---

# Listbox

A listbox presents a set of choices and lets users select one or multiple options.

<docs-example name="listbox"></docs-example>

## Import

Import the Listbox primitives from `ng-primitives/listbox`.

```ts
import { NgpListbox } from 'ng-primitives/listbox';
```

## Usage

Assemble the listbox directives in your template.

```html
<div ngpListbox>
  <div ngpListboxOption ngpListboxOptionValue="1">Option 1</div>
  <div ngpListboxOption ngpListboxOptionValue="2">Option 2</div>
  <div ngpListboxOption ngpListboxOptionValue="3">Option 3</div>
</div>
```

## Reusable Component

Create a reusable component that uses the listbox directives.

<docs-snippet name="listbox"></docs-snippet>

## Schematics

Generate a reusable listbox component using the Angular CLI.

```bash npm
ng g ng-primitives:primitive listbox
```

### Options

- `path`: The path at which to create the component file.
- `prefix`: The prefix to apply to the generated component selector.
- `component-suffix`: The suffix to apply to the generated component class name.
- `file-suffix`: The suffix to apply to the generated component file name. Defaults to `component`.
- `styles`: How component styles should be generated. `css` (default) includes the full example styles; `unstyled` omits them entirely so you can style the component yourself.
- `example-styles` (deprecated): still supported for compatibility - `true` maps to `styles: css`, `false` maps to `styles: unstyled`.

## Examples

### Multi-Select Listbox

The listbox can be configured to allow multiple selections.

<docs-example name="listbox-multiple"></docs-example>

### Listbox with Sections

The listbox can be configured to have sections and headers.

<docs-example name="listbox-sections"></docs-example>

### Listbox with popover

The listbox can be paired with the `NgpPopover` directive to create a dropdown listbox.

<docs-example name="listbox-select"></docs-example>

## API Reference

The following directives are available to import from the `ng-primitives/listbox` package:

### NgpListbox

<api-docs name="NgpListbox"></api-docs>

<api-reference-props name="NgpListbox"></api-reference-props>

<api-reference-attributes>
  <api-attribute name="data-focus-visible" description="Applied to the listbox when focused via the keyboard." />
</api-reference-attributes>

### NgpListboxOption

<api-docs name="NgpListboxOption"></api-docs>

<api-reference-props name="NgpListboxOption"></api-reference-props>

<api-reference-attributes>
  <api-attribute name="data-hover" description="Applied to the listbox option when hovered." />
  <api-attribute name="data-active" description="Applied to the listbox option while the listbox is focused and the option is the active descendant (the option the listbox is currently pointing at via keyboard navigation, hover, or selection)." />
  <api-attribute name="data-focus-visible" description="Applied to the active listbox option when the keyboard made it active. Hover removes it, so a keyboard focus ring can be styled apart from the hover highlight." />
  <api-attribute name="data-disabled" description="Applied to the listbox option when it is disabled." />
  <api-attribute name="data-selected" description="Applied to the listbox option when it is selected." />
</api-reference-attributes>

### NgpListboxSection

<api-docs name="NgpListboxSection"></api-docs>

<api-reference-props name="NgpListboxSection"></api-reference-props>

### NgpListboxTrigger

<api-docs name="NgpListboxTrigger"></api-docs>

<api-reference-props name="NgpListboxTrigger"></api-reference-props>

Augments the popover trigger with listbox-specific behavior, such as opening the listbox when the arrow keys are pressed.

## Accessibility

Adheres to the [WAI-ARIA Listbox Design Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/). The listbox uses `role="listbox"` with `aria-multiselectable` reflecting `ngpListboxMode`, and each option uses `role="option"` with `aria-selected` set to `true` or `false`.

### Keyboard Interactions

DOM focus stays on the listbox container; keyboard navigation moves the active descendant (`aria-activedescendant`) between options rather than focusing them individually.

- <kbd>Arrow Down</kbd> - Move the active descendant to the next option.
- <kbd>Arrow Up</kbd> - Move the active descendant to the previous option.
- <kbd>Home</kbd> - Move the active descendant to the first option.
- <kbd>End</kbd> - Move the active descendant to the last option.
- <kbd>Space</kbd> - Select the active option.
- <kbd>Enter</kbd> - Select the active option.
- <kbd>Escape</kbd> - Close the listbox.
