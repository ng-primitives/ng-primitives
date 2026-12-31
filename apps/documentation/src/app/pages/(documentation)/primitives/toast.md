---
title: Toast | Angular Primitives
name: 'Toast'
sourceUrl: 'https://github.com/ng-primitives/ng-primitives/tree/next/packages/ng-primitives/toast'
---

# Toast

A toast is a non-modal, unobtrusive window element used to display brief, auto-expiring messages to the user.

<docs-example name="toast"></docs-example>

## Import

Import the Toast primitives from `ng-primitives/toast`.

```ts
import { NgpToast } from 'ng-primitives/toast';
```

## Usage

Assemble the toast directives in your template.

```html
<ng-template #toast>
  <div ngpToast>...</div>
</ng-template>
```

To show a toast, inject the `NgpToastManager` service and call the `show` method passing the toast template or a component
class that uses the `NgpToast` directive as a Host Directive.

```ts
import { NgpToastManager } from 'ng-primitives/toast';

export class MyComponent {
  private readonly toastManager = inject(NgpToastManager);

  showToast(): void {
    this.toastManager.show(toastTemplate);
    // or
    this.toastManager.show(MyToastComponent);
  }
}
```

## Reusable Component

Create a toast component that uses the `NgpToast` directive.

<docs-snippet name="toast"></docs-snippet>

## Schematics

Generate a reusable toast component using the Angular CLI.

```bash npm
ng g ng-primitives:primitive toast
```

### Options

- `path`: The path at which to create the component file.
- `prefix`: The prefix to apply to the generated component selector.
- `component-suffix`: The suffix to apply to the generated component class name.
- `file-suffix`: The suffix to apply to the generated component file name. Defaults to `component`.
- `styles`: How component styles should be generated. `css` (default) includes the full example styles; `unstyled` omits them entirely so you can style the component yourself.
- `example-styles` (deprecated): still supported for compatibility - `true` maps to `styles: css`, `false` maps to `styles: unstyled`.

## Examples

Here are some additional examples of how to use the Toast primitive.

### Sequential Mode

The sequential mode prevents background toasts from auto-closing. Only the front-most toast's timer runs, and when that toast is dismissed, the timer starts on the next toast in the stack.

This is useful when you have multiple notifications in quick succession (e.g., health monitoring of external services) where you want to ensure users can see all notifications before they auto-close.

Pass `sequential: true` when calling `show`, or set it globally via `provideToastConfig` to make it the default for every toast.

<docs-example name="toast-sequential"></docs-example>

### Persistent Toasts

Persistent toasts do not auto-dismiss. They remain visible until the user dismisses them (by swiping when `dismissible` is enabled) or until they are dismissed programmatically — either via the returned `NgpToastRef` or via the manager (`toastManager.toasts()` + `toastManager.dismiss()`). This is useful for notification centers and other surfaces where messages must stay until acknowledged.

Pass `persistent: true` when calling `show`, or set it globally via `provideToastConfig` to make it the default for every toast.

<docs-example name="toast-persistent"></docs-example>

### Progress Indicator

Animate a progress bar over `--ngp-toast-duration` and pause it on `data-paused` to keep it in step with the timer. To read the time left in code, call `remaining()` on the `NgpToast` instance.

<docs-example name="toast-progress"></docs-example>

### Update a toast

Change a toast after it is shown, for example to count uploaded files and then show the result. `show()` returns an `NgpToastRef`, whose `update()` takes a new `context`, `duration` or `persistent`. The toast keeps its place in the stack and does not replay its enter animation. Its timer restarts with the new duration, or the current one, so the new content stays long enough to read. A persistent toast keeps its timer stopped until an update sets `persistent: false`. While the toast is paused, by hover or `sequential`, the restarted timer waits for the pause to end.

```ts
const ref = this.toastManager.show(UploadToast, {
  persistent: true,
  context: { label: 'Uploading 1 of 3' },
});

ref.update({ context: { label: 'Uploading 2 of 3' } });
ref.update({ context: { label: 'Files uploaded' }, persistent: false, duration: 5000 });
```

A template reads the new context through `let-context="context"`. A component reads it with `injectToastContextSignal()`; `injectToastContext()` keeps the value passed to `show()`.

The toast keeps its element, so the container's polite live region reads the changed text. A progress bar that animates over `--ngp-toast-duration` does not restart on its own: render it inside a block keyed on the toast's `restarts()`, as below.

<docs-example name="toast-update"></docs-example>

## API Reference

The following directives are available to import from the `ng-primitives/toast` package:

### NgpToast

<api-docs name="NgpToast"></api-docs>

<api-reference-props name="NgpToast"></api-reference-props>

<api-reference-attributes>
  <api-attribute name="data-position-x" description="The horizontal position of the toast" value="start, center, end" />
  <api-attribute name="data-position-y" description="The vertical position of the toast" value="top, bottom" />
  <api-attribute name="data-visible" description="Whether the toast is currently visible. This is based on how many toasts are shown compared to the `maxToasts` set in the global config." value="true, false" />
  <api-attribute name="data-front" description="Whether the toast is the front-most toast in the stack." value="true, false" />
  <api-attribute name="data-swiping" description="Whether the toast is currently being swiped." value="true, false" />
  <api-attribute name="data-swipe-direction" description="The direction of the swipe gesture." value="left, right, up, down" />
  <api-attribute name="data-expanded" description="Whether the toasts in this placement are expanded, while the pointer is over their container or keyboard focus is inside it. All toasts in the placement expand together. This can be used to collapse or expand stacked toasts." value="true, false" />
  <api-attribute name="data-paused" description="Applied while the auto-dismiss timer is paused." />
</api-reference-attributes>

<api-reference-css-vars>
  <api-css-var name="--ngp-toast-duration" description="The auto-dismiss duration of the toast." />
  <api-css-var name="--ngp-toast-gap" description="The gap between each toast." />
  <api-css-var name="--ngp-toast-z-index" description="The z-index of the toast." />
  <api-css-var name="--ngp-toasts-before" description="The number of toasts before this one." />
  <api-css-var name="--ngp-toast-index" description="The index of the toast (1-based)." />
  <api-css-var name="--ngp-toast-height" description="The height of the toast in pixels." />
  <api-css-var name="--ngp-toast-offset" description="The vertical offset position of the toast." />
  <api-css-var name="--ngp-toast-front-height" description="The height of the front-most toast." />
  <api-css-var name="--ngp-toast-swipe-amount-x" description="The swipe amount on the X axis (pixel value)." />
  <api-css-var name="--ngp-toast-swipe-amount-y" description="The swipe amount on the Y axis (pixel value)." />
  <api-css-var name="--ngp-toast-swipe-x" description="The swipe value on the X axis." />
  <api-css-var name="--ngp-toast-swipe-y" description="The swipe value on the Y axis." />
</api-reference-css-vars>

## Global Configuration

You can configure the default options for all toasts in your application by using the `provideToastConfig` function in a providers array.

```ts
import { provideToastConfig } from 'ng-primitives/toast';

bootstrapApplication(AppComponent, {
  providers: [
    provideToastConfig({
      placement: 'top-end',
      duration: 5000,
      offsetTop: 16,
      offsetBottom: 16,
      offsetLeft: 16,
      offsetRight: 16,
      dismissible: true,
      maxToasts: 3,
      zIndex: 9999999,
      swipeDirections: ['left', 'right'],
      ariaLive: 'assertive',
      ariaLabel: 'Notifications ({hotkey})',
      gap: 16,
      persistent: false,
    }),
  ],
});
```

### NgpToastConfig

<api-reference-config name="NgpToastConfig"></api-reference-config>

## Accessibility

For screen reader announcements, ensure your toast container includes `role="status"` or `role="alert"` with `aria-live="polite"` so that new toasts are announced to assistive technology users.

In the browser, `NgpToastManager` adds an empty live region for every placement when it is first injected, once the page has a `<body>` (before that, they are added with the first toast). Screen readers can skip a toast added in the same task as its live region, so inject the manager before the first toast is due, for example in the root component, rather than right where the toast is shown.

The auto-dismiss timer pauses while the pointer is over the toasts or keyboard focus is inside them, so a keyboard user can reach a toast's actions before it closes. It resumes once both have left, unless the toast is paused for another reason: it is `persistent`, a pointer is pressed on it, or it is behind another toast with `sequential`.

### Keyboard Interactions

- <kbd>F6</kbd>: Move focus to the region holding the newest toast, even while a dialog traps focus. Pressed again, return focus to where <kbd>F6</kbd> brought it from, or leave the toasts if nothing was focused; when focus came another way, the browser handles it.
- <kbd>Esc</kbd>: After <kbd>F6</kbd> moves focus to the toasts, return it to where it was without closing an open dialog.

Screen readers announce the toast container's name when <kbd>F6</kbd> moves focus to it. Set it with `ariaLabel` in the global configuration: the default is `'Notifications ({hotkey})'`, with `{hotkey}` replaced by <kbd>F6</kbd>. Use it to translate the name, or set it to an empty string to leave the container unnamed.

When the toast that holds keyboard focus closes, focus moves to the next older toast at the same placement, or the newer one if it was the oldest. With no other toast at that placement, or after a pointer interaction, focus returns to the element focused before it entered the toasts.
