---
title: Preview Card | Angular Primitives
name: 'Preview Card'
sourceUrl: 'https://github.com/ng-primitives/ng-primitives/tree/next/packages/ng-primitives/preview-card'
---

# Preview Card

Preview the content behind a link on hover or keyboard focus. Also known as a hover card or link preview.

<docs-example name="preview-card"></docs-example>

## Import

Import the Preview Card primitives from `ng-primitives/preview-card`.

```ts
import {
  NgpPreviewCard,
  NgpPreviewCardTrigger,
  NgpPreviewCardArrow,
} from 'ng-primitives/preview-card';
```

## Usage

Assemble the directives in your template. The trigger should be a link, or another control that still works without the card.

```html
<a href="https://angularprimitives.com" [ngpPreviewCardTrigger]="card">Angular Primitives</a>

<ng-template #card>
  <div ngpPreviewCard>Preview content</div>
</ng-template>
```

## Preview Card vs Tooltip vs Popover

A tooltip labels a control with a short piece of text. A popover holds content the user works with: it opens on click and traps focus. A preview card opens on hover or keyboard focus like a tooltip, holds rich content like a popover, and leaves focus on the trigger.

A preview card is not exposed to assistive technology and cannot be opened on touch, so use a popover if the content matters.

## Reusable Component

Create a preview card component that uses the `NgpPreviewCard` directive.

<docs-snippet name="preview-card"></docs-snippet>

## Schematics

Generate a reusable preview card component using the Angular CLI.

```bash npm
ng g ng-primitives:primitive preview-card
```

### Options

- `path`: The path at which to create the component file.
- `prefix`: The prefix to apply to the generated component selector.
- `component-suffix`: The suffix to apply to the generated component class name.
- `file-suffix`: The suffix to apply to the generated component file name. Defaults to `component`.
- `styles`: How component styles should be generated. `css` (default) includes the full example styles; `unstyled` omits them entirely so you can style the component yourself.
- `example-styles` (deprecated): still supported for compatibility - `true` maps to `styles: css`, `false` maps to `styles: unstyled`.

## Examples

### Custom delays

The open delay is long by default so that cards do not appear while the pointer crosses a page of links.

<docs-example name="preview-card-delays"></docs-example>

### Arrow

Add `ngpPreviewCardArrow` inside the card to point back at the trigger.

<docs-example name="preview-card-arrow"></docs-example>

### Controlled

Bind `ngpPreviewCardTriggerOpen` to own the open state. Here the "Show profile" toggle beside the text opens the card and keeps it open, ignoring requests to close, until it is turned off. The card still opens and closes on hover and focus while the toggle is off. A control outside the card drives the binding because the card itself is not reachable with the keyboard.

<docs-example name="preview-card-controlled"></docs-example>

While it is bound, the binding decides. Hovering, keyboard focus, the pointer or focus leaving, and Escape emit `ngpPreviewCardTriggerOpenChange` once their delay has passed, and the card waits for the binding to change. A change you make to the binding opens or closes the card straight away, without the delays, and is not emitted back. A few closes cannot wait for the binding - the trigger being hidden, another preview card taking over, the content being cleared - and are emitted as they happen.

Use `ngpPreviewCardTriggerDefaultOpen` instead to open an unbound card on the first render that has content.

## API Reference

The following directives are available to import from the `ng-primitives/preview-card` package:

### NgpPreviewCardTrigger

<api-docs name="NgpPreviewCardTrigger"></api-docs>

<api-reference-props name="NgpPreviewCardTrigger"></api-reference-props>

<api-reference-attributes>
  <api-attribute name="data-open" description="Applied when the preview card is open." />
  <api-attribute name="data-placement" description="The configured placement of the preview card." />
  <api-attribute name="data-disabled" description="Applied when the preview card is disabled." />
</api-reference-attributes>

### NgpPreviewCard

<api-docs name="NgpPreviewCard"></api-docs>

<api-reference-props name="NgpPreviewCard"></api-reference-props>

<api-reference-attributes>
  <api-attribute name="data-enter" description="Applied when the preview card is being added to the DOM. This can be used to trigger animations." />
  <api-attribute name="data-exit" description="Applied when the preview card is being removed from the DOM. This can be used to trigger animations." />
  <api-attribute name="data-placement" description="The final rendered placement of the preview card." />
  <api-attribute name="data-reference-hidden" description="Applied while the element the preview card is positioned against is scrolled or clipped out of view." />
</api-reference-attributes>

<api-reference-css-vars>
  <api-css-var name="--ngp-preview-card-transform-origin" description="The transform origin of the preview card for animations." />
  <api-css-var name="--ngp-preview-card-trigger-width" description="The width of the trigger element." />
  <api-css-var name="--ngp-preview-card-available-width" description="The available width of the preview card before it overflows the viewport." />
  <api-css-var name="--ngp-preview-card-available-height" description="The available height of the preview card before it overflows the viewport." />
</api-reference-css-vars>

### NgpPreviewCardArrow

Place `ngpPreviewCardArrow` inside the card. It receives `inset-inline-start` or `inset-block-start` to position it against the trigger, so it must be positioned absolutely. Style it per side with `data-placement`:

```css
[ngpPreviewCardArrow][data-placement='top'] {
  /* Arrow styles when the card is positioned on top */
}
```

<api-docs name="NgpPreviewCardArrow"></api-docs>

<api-reference-props name="NgpPreviewCardArrow"></api-reference-props>

<api-reference-attributes>
  <api-attribute name="data-placement" description="The final rendered placement of the preview card." />
</api-reference-attributes>

## Styling

For the preview card to be positioned correctly relative to the trigger, it must use absolute or fixed positioning:

```css
[ngpPreviewCard] {
  position: absolute;
}
```

## Animations

`data-enter` and `data-exit` are applied while the card is entering and leaving the DOM. Animate from the trigger with `--ngp-preview-card-transform-origin`.

```css
[ngpPreviewCard][data-enter] {
  animation: fade-in 0.15s ease-out;
}

[ngpPreviewCard][data-exit] {
  animation: fade-out 0.12s ease-out;
}
```

## Global Configuration

You can configure the default options for all preview cards in your application by using the `providePreviewCardConfig` function in a providers array.

```ts
import { providePreviewCardConfig } from 'ng-primitives/preview-card';

bootstrapApplication(AppComponent, {
  providers: [
    providePreviewCardConfig({
      placement: 'bottom',
      offset: 4,
      showDelay: 600,
      hideDelay: 300,
      flip: true,
      container: 'body',
      scrollBehavior: 'reposition',
      cooldown: 300,
      tabIntoCard: false,
    }),
  ],
});
```

### NgpPreviewCardConfig

<api-reference-config name="NgpPreviewCardConfig"></api-reference-config>

## Accessibility

There is no WAI-ARIA pattern for this behaviour. A preview card is a visual enhancement for sighted pointer and keyboard users only.

The card is deliberately not exposed to assistive technology: the content carries no `role`, and the trigger receives no `aria-expanded`, `aria-haspopup`, `aria-controls` or `aria-describedby`. Announcing a rich, interactive card as a link's _description_ is worse than saying nothing, and `aria-expanded` would advertise a disclosure that cannot be operated by keyboard.

That constrains how it can be used:

- **The trigger must work without the card.** Use a link, or another independently useful control.
- **Never put unique content or actions in the card.** Screen reader and touch users will not see them.
- **Mark the trigger with more than colour**, such as an underline, to satisfy [WCAG 1.4.1 Use of Color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html).

### Keyboard Interactions

- <kbd>Tab</kbd>: Moves focus to the trigger, which opens the card. Focus is not moved into the card, and the card is rendered outside the trigger, so tabbing again continues through the page rather than into the card.
- <kbd>Esc</kbd>: Closes the card.
- <kbd>Enter</kbd>: Activates the trigger.

#### Tab into the card

Set `ngpPreviewCardTriggerTabIntoCard` (or `tabIntoCard` in the global configuration) to let keyboard users reach the controls in the card. Keyboard focus on the trigger then opens the card without the show delay, so the order of focus does not depend on how long the user waits, and:

- <kbd>Tab</kbd>: From the trigger, moves focus to the first focusable element in the card. From its last one, continues to the element after the trigger. A card with nothing focusable is skipped.
- <kbd>Shift</kbd> + <kbd>Tab</kbd>: From the first focusable element in the card, moves focus back to the trigger.
- <kbd>Esc</kbd>: Closes the card. If focus is in the card, it returns to the trigger.

The card is reached going forwards only: <kbd>Shift</kbd> + <kbd>Tab</kbd> from the element after the trigger lands on the trigger, not in the card. A screen reader does not announce the card, so a user who tabs into it reaches its controls without hearing that a card opened. Tab follows the card's DOM order. Positive `tabindex` values and a preview card nested in another one are not supported, nor are some controls at the edges of the card:

- An iframe, or the content of a web component's shadow root, at the start or end of the card is skipped. Leaving the card also skips an iframe that follows the trigger.
- A radio group after the trigger is entered at its first radio rather than the checked one. Do not end the card with a radio group: Tab from a radio that is not the last one is left to the browser.
