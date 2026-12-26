---
title: Switch | Angular Primitives
name: 'Switch'
sourceUrl: 'https://github.com/ng-primitives/ng-primitives/tree/next/packages/ng-primitives/switch'
---

# Switch

Perform state toggling.

<docs-example name="switch"></docs-example>

## Import

Import the Switch primitives from `ng-primitives/switch`.

```ts
import { NgpSwitch, NgpSwitchThumb } from 'ng-primitives/switch';
```

## Usage

Assemble the switch directives in your template.

```html
<button ngpSwitch [(ngpSwitchChecked)]="checked">
  <span ngpSwitchThumb></span>
</button>
```

## Reusable Component

Create a reusable component that uses the switch directives.

<docs-snippet name="switch"></docs-snippet>

## Schematics

Generate a reusable switch component using the Angular CLI.

```bash npm
ng g ng-primitives:primitive switch
```

### Options

- `path`: The path at which to create the component file.
- `prefix`: The prefix to apply to the generated component selector.
- `component-suffix`: The suffix to apply to the generated component class name.
- `file-suffix`: The suffix to apply to the generated component file name. Defaults to `component`.
- `styles`: How component styles should be generated. `css` (default) includes the full example styles; `unstyled` omits them entirely so you can style the component yourself.
- `example-styles` (deprecated): still supported for compatibility - `true` maps to `styles: css`, `false` maps to `styles: unstyled`.

## Examples

Here are some additional examples of how to use the Switch primitives.

### Switch Form Field

The switch automatically integrates with the form field primitives.

<docs-example name="switch-form-field"></docs-example>

### Read-only

Set `ngpSwitchReadonly` to show a value that the user cannot change. Unlike `ngpSwitchDisabled`, a read-only switch stays focusable and is not announced as unavailable. It ignores clicks, <kbd>Space</kbd>, <kbd>Enter</kbd>, its label and `toggle()`, while `setChecked` can still update its value programmatically. Used with a form control, it keeps its value in the form, which a disabled control does not.

<docs-example name="switch-readonly"></docs-example>

## API Reference

The following directives are available to import from the `ng-primitives/switch` package:

### NgpSwitch

<api-docs name="NgpSwitch"></api-docs>

<api-reference-props name="NgpSwitch"></api-reference-props>

<api-reference-attributes>
  <api-attribute name="data-checked" description="Applied when the switch is checked." />
  <api-attribute name="data-disabled" description="Applied when the switch is disabled." />
  <api-attribute name="data-readonly" description="Applied when the switch is read-only." />
  <api-attribute name="data-hover" description="Applied when the switch is hovered." />
  <api-attribute name="data-focus-visible" description="Applied when the switch is focused." />
  <api-attribute name="data-press" description="Applied when the switch is pressed." />
</api-reference-attributes>

### NgpSwitchThumb

<api-docs name="NgpSwitchThumb"></api-docs>

<api-reference-props name="NgpSwitchThumb"></api-reference-props>

<api-reference-attributes>
  <api-attribute name="data-checked" description="Applied when the switch is checked." />
  <api-attribute name="data-disabled" description="Applied when the switch is disabled." />
  <api-attribute name="data-readonly" description="Applied when the switch is read-only." />
  <api-attribute name="data-hover" description="Applied when the switch thumb is hovered." />
  <api-attribute name="data-focus-visible" description="Applied when the switch thumb is focused." />
  <api-attribute name="data-press" description="Applied when the switch thumb is pressed." />
</api-reference-attributes>

## Global Configuration

You can configure the default options for all switches in your application by using the `provideSwitchConfig` function in a providers array.

```ts
import { provideSwitchConfig } from 'ng-primitives/switch';

bootstrapApplication(AppComponent, {
  providers: [provideSwitchConfig({ toggleOnEnter: false })],
});
```

### NgpSwitchConfig

<api-reference-config name="NgpSwitchConfig"></api-reference-config>

## Accessibility

Adheres to the [WAI-ARIA switch design pattern](https://www.w3.org/WAI/ARIA/apg/patterns/switch/).

### Keyboard Interactions

- <kbd>Space</kbd> - Toggle the switch state.
- <kbd>Enter</kbd> - Toggle the switch state, unless `ngpSwitchToggleOnEnter` is `false`; it defaults to the `toggleOnEnter` option from `provideSwitchConfig`.

Both keys do nothing when the switch is read-only.
