---
title: Combobox | Angular Primitives
name: 'Combobox'
sourceUrl: 'https://github.com/ng-primitives/ng-primitives/tree/next/packages/ng-primitives/combobox'
---

# Combobox

The Combobox primitive is a combination of a dropdown and an input field. It allows users to select from a list of options while filtering the list based on their input.

<docs-example name="combobox"></docs-example>

## Import

Import the Combobox primitives from `ng-primitives/combobox`.

```ts
import {
  NgpCombobox,
  NgpComboboxButton,
  NgpComboboxDropdown,
  NgpComboboxInput,
  NgpComboboxList,
  NgpComboboxOption,
  NgpComboboxPortal,
} from 'ng-primitives/combobox';
```

## Usage

Assemble the combobox directives in your template.

```html
<div ngpCombobox>
  <input ngpComboboxInput />
  <button ngpComboboxButton>▼</button>
  <div *ngpComboboxPortal ngpComboboxDropdown>
    @for (option of options; track option) {
    <div ngpComboboxOption [ngpComboboxOptionValue]="option">{{ option }}</div>
    }
  </div>
</div>
```

### Without Input Field

You can also create a combobox without an input field, which is useful for select-like behavior with keyboard navigation:

```html
<div ngpCombobox>
  <button ngpComboboxButton>{{ selectedOption || 'Select an option' }} ▼</button>
  <div *ngpComboboxPortal ngpComboboxDropdown>
    @for (option of options; track option) {
    <div ngpComboboxOption [ngpComboboxOptionValue]="option">{{ option }}</div>
    }
  </div>
</div>
```

When no input is present, the combobox element itself becomes focusable and supports full keyboard navigation.

## Reusable Component

Create a reusable component that uses the `NgpCombobox` directive.

<docs-snippet name="combobox"></docs-snippet>

## Schematics

Generate a reusable combobox component using the Angular CLI.

```bash npm
ng g ng-primitives:primitive combobox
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

Use `ngpComboboxDefaultValue` to set the initial selection and let the combobox manage it from there.

```html
<div ngpCombobox ngpComboboxDefaultValue="option-1">...</div>
```

Use `ngpComboboxValue` to control the selection yourself. Selecting an option emits `ngpComboboxValueChange`, and the selection only changes once you update the value. A two-way binding does this for you.

```html
<div ngpCombobox [(ngpComboboxValue)]="value">...</div>

<!-- Decide what to do with each change -->
<div ngpCombobox [ngpComboboxValue]="value()" (ngpComboboxValueChange)="onValueChange($event)">
  ...
</div>
```

A combobox whose `ngpComboboxValue` is `undefined` from the start is uncontrolled until it receives a value. After that, setting it back to `undefined` clears the selection.

Use one or the other, not both. If you set both, the default value comes back when you set `ngpComboboxValue` to `undefined`.

The combobox does not write the selected value into `ngpComboboxInput`. Set the text of the input yourself, including for a default value.

### Custom Offset

You can customize the offset using either a simple number or an object for more precise control:

```html
<!-- Simple number offset -->
<div ngpCombobox [ngpComboboxDropdownOffset]="12">Dropdown with 12px offset</div>

<!-- Object offset for precise control -->
<div ngpCombobox [ngpComboboxDropdownOffset]="{mainAxis: 8, crossAxis: 4, alignmentAxis: 2}">
  Dropdown with custom offset
</div>
```

### Button-only Combobox

This example demonstrates a combobox without an input field. The combobox element itself becomes focusable.

<docs-example name="combobox-button"></docs-example>

### Multiple Selection with chips

<docs-example name="combobox-multiple"></docs-example>

### Select All Functionality

The combobox supports a "Select All" option for multiple selection mode, allowing users to select or deselect all options at once.

<docs-example name="combobox-select-all"></docs-example>

#### Select All Features

- **Toggle All**: Click to select all options if not all are selected, or deselect all if all are selected
- **Visual State**: The "Select All" option shows as selected when all individual options are selected
- **Filtering Support**: When options are filtered, "Select All" only affects currently visible options
- **Keyboard Navigation**: Full keyboard support with Arrow keys and Enter
- **Multiple Mode Only**: Automatically disabled in single selection mode

To implement Select All, use the special value `'all'` for your Select All option:

```html
<div ngpComboboxOptionValue="all" ngpComboboxOption>Select All</div>
```

### Virtualized Large Lists

When dealing with large datasets (thousands of items), you can use TanStack Virtual or other virtualization libraries to efficiently render only the visible options, improving performance:

<docs-example name="combobox-virtual"></docs-example>

### Custom Option Behavior

Options without a value do not perform any selection by default. You can use this to implement custom behavior, such as clearing the selection. These options are still included in keyboard navigation.

<docs-example name="combobox-custom-option"></docs-example>

### Creatable Options

To let users pick a value that isn't in the list, render a "create" option whose value is the current query. Because it is an ordinary `ngpComboboxOption`, it participates in keyboard navigation and is committed on `Enter` or click through the standard selection path - no bespoke key handling is required. It is rendered after the filtered matches: when nothing matches the filter, the create option is the only item, so it becomes the active descendant and `Enter` commits it immediately; when there are matches, they take precedence on `Enter` and the create option is reached with the arrow keys.

<docs-example name="combobox-creatable"></docs-example>

### Other Content in the Dropdown

A `listbox` may only contain options. To render anything else in the dropdown, such as the current selection or an "Apply" button, wrap the options in `ngpComboboxList` to keep the accessibility tree valid.

<docs-example name="combobox-list"></docs-example>

```html
<div ngpCombobox ngpComboboxMultiple [ngpComboboxDropdownContainer]="container">
  <input ngpComboboxInput />
  <div #container></div>
  <div *ngpComboboxPortal ngpComboboxDropdown>
    <div ngpComboboxList aria-label="Fruits">
      @for (option of options; track option) {
      <div ngpComboboxOption [ngpComboboxOptionValue]="option">{{ option }}</div>
      }
    </div>
    <button type="button">Apply</button>
  </div>
</div>
```

By default the portal renders the dropdown at the end of `<body>`, so `Tab` from the input moves focus to the next control on the page and the dropdown closes, unless no other control follows the input and focus lands in the dropdown. To let the keyboard reach a button or a field in the dropdown, set `ngpComboboxDropdownContainer` to an element placed right after the input, inside the `ngpCombobox` element, which handles the keys pressed within it, as above: the dropdown is rendered into it and follows the input in the tab order. `Escape` on such a control closes the dropdown, except during an IME composition. Any other key stays with the control, except that a single-line text field passes `ArrowUp`, `ArrowDown` and `Enter` on to the list when they are pressed without a modifier and outside an IME composition; a field with another role, such as a spin button, keeps its keys.

A mouse press in a dropdown that has a list moves focus only to an element that takes focus; any other press leaves focus where it is, so the arrow keys and `Enter` still reach the options. The nearest of these around the press decides:

- **Takes focus:** a text field or any other input that is not a checkbox, a radio button or a button, a `select`, a `textarea`, editable content, a link, an `audio` or a `video` with controls, and a custom widget with a `tabindex` other than `-1`, also when the press lands on a child of it.
- **Keeps focus where it is:** buttons, inputs of type `button`, `submit`, `reset` or `image`, checkboxes, radio buttons, and any element with `role="button"` or `role="option"`, even one the list above names; also an element with `tabindex="-1"` that the list above does not name, so an option in a scrollable region with `tabindex="0"` still leaves focus on the input. Focus that was already on a button in the dropdown, moved there with `Tab`, stays on it.
- **Everything else:** the press is prevented, so text outside the elements that take focus cannot be selected by dragging. A prevented press still clicks.

A disabled control, or one inside a disabled `<fieldset>`, fires no `mousedown` or `click`, so the dropdown cannot keep focus from moving: the browser moves focus off the input and the dropdown closes, as on a press outside it. To keep the dropdown open when such a control is pressed, mark it `aria-disabled="true"` instead of `disabled`. The press then follows the rules above, so a button still clicks and a field still takes typing: your own handlers have to ignore them while they are disabled.

A press on a `<label>` activates its control; some browsers also move focus to it: Chrome focuses a checkbox whose label text is pressed, Safari and Firefox on macOS do not.

Use one `ngpComboboxList` per dropdown, since the combobox controls a single listbox. Keep it rendered for as long as the dropdown is: put `@if` and `@for` around the options, and an empty-state message outside the list. A dropdown whose list is removed becomes the `listbox` itself again, with the other content inside it.

```html
<div *ngpComboboxPortal ngpComboboxDropdown>
  <div ngpComboboxList aria-label="Fruits">
    @for (option of results; track option) {
    <div ngpComboboxOption [ngpComboboxOptionValue]="option">{{ option }}</div>
    }
  </div>
  @if (results.length === 0) {
  <p>No results</p>
  }
</div>
```

## API Reference

The following directives are available to import from the `ng-primitives/combobox` package:

### NgpCombobox

The main container for the combobox.

<api-docs name="NgpCombobox"></api-docs>

<api-reference-props name="NgpCombobox"></api-reference-props>

<api-reference-attributes>
  <api-attribute name="data-open" description="Applied when the combobox is open." />
  <api-attribute name="data-disabled" description="Applied when the combobox is disabled." />
  <api-attribute name="data-multiple" description="Applied when the combobox is in multiple mode." />
  <api-attribute name="data-hover" description="Applied when the combobox is hovered." />
  <api-attribute name="data-press" description="Applied when the combobox is pressed." />
  <api-attribute name="data-focus" description="Applied when the combobox has focus within it." />
  <api-attribute name="data-invalid" description="Applied when the combobox is invalid." />
  <api-attribute name="data-valid" description="Applied when the combobox is valid." />
  <api-attribute name="data-touched" description="Applied when the combobox has been touched." />
  <api-attribute name="data-pristine" description="Applied when the combobox is pristine (not modified)." />
  <api-attribute name="data-dirty" description="Applied when the combobox has been modified." />
  <api-attribute name="data-pending" description="Applied when the combobox is pending (e.g., async validation)." />
</api-reference-attributes>

#### Focus Management

When no `ngpComboboxInput` is present, the combobox element itself receives:

- `tabindex="0"` to make it focusable via keyboard navigation
- `tabindex="-1"` when disabled or when an input is present
- Full keyboard navigation support

### NgpComboboxButton

The button that toggles the combobox dropdown.

<api-docs name="NgpComboboxButton"></api-docs>

<api-reference-props name="NgpComboboxButton"></api-reference-props>

<api-reference-attributes>
  <api-attribute name="data-open" description="Applied when the combobox is open." />
  <api-attribute name="data-disabled" description="Applied when the combobox is disabled." />
  <api-attribute name="data-multiple" description="Applied when the combobox is in multiple mode." />
</api-reference-attributes>

### NgpComboboxDropdown

The dropdown that contains the combobox options.

<api-docs name="NgpComboboxDropdown"></api-docs>

<api-reference-props name="NgpComboboxDropdown"></api-reference-props>

<api-reference-attributes>
  <api-attribute name="data-reference-hidden" description="Applied while the element the dropdown is positioned against is scrolled or clipped out of view." />
</api-reference-attributes>

<api-reference-css-vars>
  <api-css-var name="--ngp-combobox-transform-origin" description="The transform origin for the dropdown animation." />
  <api-css-var name="--ngp-combobox-available-width" description="The available width of the dropdown before it overflows the viewport." />
  <api-css-var name="--ngp-combobox-available-height" description="The available height of the dropdown before it overflows the viewport." />
  <api-css-var name="--ngp-combobox-width" description="The width of the combobox dropdown." />
  <api-css-var name="--ngp-combobox-input-width" description="The width of the combobox input field." />
  <api-css-var name="--ngp-combobox-button-width" description="The width of the combobox button." />
</api-reference-css-vars>

### NgpComboboxInput

The input field for the combobox.

<api-docs name="NgpComboboxInput"></api-docs>

<api-reference-props name="NgpComboboxInput"></api-reference-props>

<api-reference-attributes>
  <api-attribute name="data-open" description="Applied when the combobox is open." />
  <api-attribute name="data-disabled" description="Applied when the combobox is disabled." />
  <api-attribute name="data-multiple" description="Applied when the combobox is in multiple mode." />
  <api-attribute name="data-invalid" description="Applied when the input is invalid." />
  <api-attribute name="data-valid" description="Applied when the input is valid." />
  <api-attribute name="data-touched" description="Applied when the input has been touched." />
  <api-attribute name="data-pristine" description="Applied when the input is pristine (not modified)." />
  <api-attribute name="data-dirty" description="Applied when the input has been modified." />
  <api-attribute name="data-pending" description="Applied when the input is pending (e.g., async validation)." />
</api-reference-attributes>

### NgpComboboxList

The list that contains the options when the dropdown holds other content as well.

<api-docs name="NgpComboboxList"></api-docs>

<api-reference-props name="NgpComboboxList"></api-reference-props>

### NgpComboboxOption

The individual options within the combobox dropdown.

<api-docs name="NgpComboboxOption"></api-docs>

<api-reference-props name="NgpComboboxOption"></api-reference-props>

<api-reference-attributes>
  <api-attribute name="data-selected" description="Applied when the option is selected." />
  <api-attribute name="data-active" description="Applied when the option is active." />
  <api-attribute name="data-focus-visible" description="Applied to the active option when the keyboard made it active. Hover removes it, so a keyboard focus ring can be styled apart from the hover highlight." />
  <api-attribute name="data-disabled" description="Applied when the option is disabled." />
</api-reference-attributes>

### NgpComboboxPortal

The portal for rendering the combobox dropdown in an overlay.

<api-docs name="NgpComboboxPortal"></api-docs>

<api-reference-props name="NgpComboboxPortal"></api-reference-props>

## Animations

The `ngpComboboxDropdown` primitive adds a CSS custom property `--ngp-combobox-transform-origin` to the element that can be used to animate the menu from the trigger element.

The `ngpComboboxDropdown` will also add the `data-enter` and `data-exit` attributes to the element when it is being added or removed from the DOM. This can be used to trigger animations.

```css
:host[data-enter] {
  animation: fade-in 0.2s ease-in-out;
}

:host[data-exit] {
  animation: fade-out 0.2s ease-in-out;
}
```

## Global Configuration

You can configure the default options for all comboboxes in your application by using the `provideComboboxConfig` function in a providers array.

```ts
import { provideComboboxConfig } from 'ng-primitives/combobox';

bootstrapApplication(AppComponent, {
  providers: [
    provideComboboxConfig({
      placement: 'bottom',
      container: document.body,
      flip: true,
      offset: 4,
    }),
  ],
});
```

### NgpComboboxConfig

<api-reference-config name="NgpComboboxConfig"></api-reference-config>

## Accessibility

Adheres to the [WAI-ARIA](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/) guidelines for comboboxes.

When an `ngpComboboxList` is used, it takes `role="listbox"` and `aria-multiselectable`, and while the dropdown is open the `aria-controls` of the input and of the button point at it. The dropdown takes no role, since focus stays on the input, or on the combobox itself when it has no input, and the list is the popup being controlled. Naming is left to the consumer, so add an `aria-label` (or `aria-labelledby`) to the list.

A disabled option, and every option of a disabled combobox, exposes `aria-disabled`.

### Keyboard Interactions

The combobox supports comprehensive keyboard navigation whether or not an input field is present:

#### With Input Field

- <kbd>ArrowDown</kbd>: Open the dropdown and focus the first option. If the dropdown is already open, move focus to the next option.
- <kbd>ArrowUp</kbd>: Open the dropdown and focus the last option. If the dropdown is already open, move focus to the previous option.
- <kbd>Home</kbd>: Move focus to the first option (when dropdown is open).
- <kbd>End</kbd>: Move focus to the last option (when dropdown is open).
- <kbd>Enter</kbd>: Toggle the selection state of the focused option. In single selection mode, this will select the option and close the dropdown. In multiple selection mode, this will toggle the option without closing the dropdown.
- <kbd>Escape</kbd>: Close the dropdown without selecting an option.
- <kbd>Any character key</kbd>: Open the dropdown and filter options based on typed text.

#### Without Input Field

When no `ngpComboboxInput` is present, the combobox container becomes focusable and supports:

- <kbd>Tab</kbd>: Focus the combobox container.
- <kbd>ArrowDown</kbd>: Open the dropdown and focus the first option. If already open, move to the next option.
- <kbd>ArrowUp</kbd>: Open the dropdown and focus the last option. If already open, move to the previous option.
- <kbd>Home</kbd>: Move focus to the first option (when dropdown is open).
- <kbd>End</kbd>: Move focus to the last option (when dropdown is open).
- <kbd>Enter</kbd>: Select the focused option and close the dropdown.
- <kbd>Escape</kbd>: Close the dropdown without selecting an option.
