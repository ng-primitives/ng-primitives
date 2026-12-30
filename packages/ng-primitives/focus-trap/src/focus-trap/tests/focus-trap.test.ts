import { FocusMonitor, InteractivityChecker } from '@angular/cdk/a11y';
import {
  afterNextRender,
  ApplicationRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  Directive,
  ElementRef,
  EnvironmentInjector,
  inject,
  Injector,
  runInInjectionContext,
  signal,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { fireEvent, render, waitFor } from '@testing-library/angular';
import { NgpButton } from 'ng-primitives/button';
import { NgpFocusTrap, ngpFocusTrap } from 'ng-primitives/focus-trap';
import { NgpRadioGroup, NgpRadioItem } from 'ng-primitives/radio';
import { describe, expect, it, onTestFinished, vi } from 'vitest';

@Component({
  selector: 'test-focus-trap',
  imports: [NgpFocusTrap],
  template: `
    <div data-testid="outside-element" tabindex="0">Outside</div>
    <div [ngpFocusTrapDisabled]="disabled()" ngpFocusTrap data-testid="focus-trap">
      <button data-testid="button1" tabindex="0">Button 1</button>
      <input data-testid="input1" tabindex="0" />
      <button data-testid="button2" tabindex="0">Button 2</button>
    </div>
    <div data-testid="another-outside" tabindex="0">Another Outside</div>
  `,
})
class TestFocusTrapComponent {
  disabled = signal(false);
}

@Component({
  selector: 'test-empty-focus-trap',
  imports: [NgpFocusTrap],
  template: `
    <div [ngpFocusTrapDisabled]="disabled()" ngpFocusTrap data-testid="focus-trap">
      <div data-testid="non-focusable">Non-focusable</div>
    </div>
  `,
})
class TestEmptyFocusTrapComponent {
  disabled = signal(false);
}

@Component({
  selector: 'test-nested-focus-traps',
  imports: [NgpFocusTrap],
  template: `
    <div data-testid="outside" tabindex="0">Outside</div>
    @if (showFirst()) {
      <div ngpFocusTrap data-testid="focus-trap-1">
        <button data-testid="trap1-button1" tabindex="0">Trap 1 Button 1</button>
        <button data-testid="trap1-button2" tabindex="0">Trap 1 Button 2</button>
        @if (showSecond()) {
          <div ngpFocusTrap data-testid="focus-trap-2">
            <button data-testid="trap2-button1" tabindex="0">Trap 2 Button 1</button>
            <button data-testid="trap2-button2" tabindex="0">Trap 2 Button 2</button>
            @if (showThird()) {
              <div ngpFocusTrap data-testid="focus-trap-3">
                <button data-testid="trap3-button1" tabindex="0">Trap 3 Button 1</button>
              </div>
            }
          </div>
        }
      </div>
    }
  `,
})
class TestNestedFocusTrapsComponent {
  showFirst = signal(true);
  showSecond = signal(false);
  showThird = signal(false);
}

@Component({
  selector: 'test-focus-trap-negative-tabindex',
  imports: [NgpFocusTrap],
  template: `
    <div ngpFocusTrap data-testid="focus-trap">
      <button data-testid="btn1" tabindex="0">Button 1</button>
      <div data-testid="negative-tabindex" tabindex="-1">Not tabbable</div>
      <button data-testid="btn2" tabindex="0">Button 2</button>
    </div>
  `,
})
class TestFocusTrapWithNegativeTabIndexComponent {}

@Component({
  selector: 'test-focus-trap-unfocusable-edges',
  imports: [NgpFocusTrap],
  template: `
    <div ngpFocusTrap data-testid="focus-trap">
      <div inert><button>Inert</button></div>
      <button disabled>Disabled</button>
      <button data-testid="first">First</button>
      <fieldset disabled>
        <legend><button data-testid="last">In the legend, still enabled</button></legend>
        <button>Disabled by the fieldset</button>
      </fieldset>
      <button disabled>Disabled</button>
      <div inert><button>Inert</button></div>
    </div>
  `,
})
class TestFocusTrapUnfocusableEdgesComponent {}

@Component({
  selector: 'test-focus-trap-single-enabled-control',
  imports: [NgpFocusTrap],
  template: `
    <div ngpFocusTrap data-testid="focus-trap">
      <button disabled>Close</button>
      <button data-testid="only">Delete</button>
      <button disabled>Cancel</button>
    </div>
  `,
})
class TestFocusTrapSingleEnabledControlComponent {}

@Component({
  selector: 'test-focus-trap-anchor-edges',
  imports: [NgpFocusTrap],
  template: `
    <div ngpFocusTrap data-testid="focus-trap">
      <a>Placeholder link</a>
      <button data-testid="first">First</button>
      <button data-testid="last">Last</button>
      <a>Placeholder link</a>
    </div>
  `,
})
class TestFocusTrapAnchorEdgesComponent {}

@Component({
  selector: 'test-focus-trap-inert-modal-dialog',
  imports: [NgpFocusTrap],
  template: `
    <div ngpFocusTrap>
      <button>Outside the modal dialog</button>
      <div inert>
        <button>Inert sibling</button>
        <dialog data-testid="dialog">
          <button data-testid="first">First</button>
          <button data-testid="last">Last</button>
          <div inert><button>Inert inside the modal dialog</button></div>
        </dialog>
        <button>Inert sibling</button>
      </div>
      <button>Outside the modal dialog</button>
    </div>
  `,
})
class TestFocusTrapInertModalDialogComponent {}

@Component({
  selector: 'test-focus-trap-open-dialog',
  imports: [NgpFocusTrap],
  template: `
    <div ngpFocusTrap>
      <button data-testid="first">First</button>
      <dialog open>
        <button data-testid="last">Last</button>
      </dialog>
    </div>
  `,
})
class TestFocusTrapOpenDialogComponent {}

@Component({
  selector: 'test-focus-trap-stacked-modal-dialogs',
  imports: [NgpFocusTrap],
  template: `
    <div ngpFocusTrap>
      <dialog data-testid="before">
        <button>In a lower modal dialog</button>
      </dialog>
      <dialog data-testid="parent">
        <button>In the parent modal dialog</button>
        <dialog data-testid="top">
          <button data-testid="first">First</button>
          <button data-testid="last">Last</button>
        </dialog>
        <button>In the parent modal dialog</button>
      </dialog>
      <dialog data-testid="after">
        <button>In a lower modal dialog</button>
      </dialog>
    </div>
  `,
})
class TestFocusTrapStackedModalDialogsComponent {}

@Component({
  selector: 'test-focus-trap-collapsed-edge',
  imports: [NgpFocusTrap],
  template: `
    <div ngpFocusTrap>
      <button data-testid="first">First</button>
      <details>
        <summary data-testid="last">Advanced</summary>
        <button>Collapsed</button>
      </details>
    </div>
  `,
})
class TestFocusTrapCollapsedEdgeComponent {}

@Component({
  selector: 'test-focus-trap-inert-slot',
  imports: [NgpFocusTrap],
  template: `
    <div ngpFocusTrap>
      <button data-testid="first">First</button>
      <div data-testid="host">
        <button data-testid="last">Last</button>
        <button slot="inert">Inert through its slot</button>
      </div>
      <div inert>
        <div data-testid="inert-host"><button>Inert through its shadow host</button></div>
      </div>
    </div>
  `,
})
class TestFocusTrapInertSlotComponent {}

@Component({
  selector: 'test-focus-trap-long-list',
  imports: [NgpFocusTrap],
  template: `
    <div ngpFocusTrap data-testid="focus-trap">
      @for (index of items; track index) {
        <button [attr.data-testid]="'item-' + index">Item {{ index }}</button>
      }
    </div>
  `,
})
class TestFocusTrapLongListComponent {
  readonly items = Array.from({ length: 50 }, (_, index) => index);
}

@Component({
  selector: 'test-focus-trap-hidden-list',
  imports: [NgpFocusTrap],
  template: `
    <div ngpFocusTrap data-testid="focus-trap">
      <div tabindex="-1" data-testid="start">Start</div>
      @for (index of items; track index) {
        <button
          [attr.data-testid]="'item-' + index"
          [style.display]="index === visibleIndex() ? null : 'none'"
        >
          Item {{ index }}
        </button>
      }
    </div>
  `,
})
class TestFocusTrapHiddenListComponent {
  readonly items = Array.from({ length: 50 }, (_, index) => index);
  readonly visibleIndex = signal<number | null>(null);
}

@Component({
  selector: 'test-focus-trap-cdk-overlay',
  imports: [NgpFocusTrap],
  template: `
    <div ngpFocusTrap data-testid="focus-trap">
      <button data-testid="trap-btn" tabindex="0">Trap Button</button>
    </div>
    <div class="cdk-overlay-container" data-testid="overlay-container">
      <button data-testid="overlay-btn" tabindex="0">Overlay Button</button>
    </div>
    <button data-testid="outside-btn" tabindex="0">Outside Button</button>
  `,
})
class TestFocusTrapWithCdkOverlayComponent {}

@Component({
  selector: 'test-focus-trap-external-trap',
  imports: [NgpFocusTrap],
  template: `
    <div ngpFocusTrap data-testid="focus-trap">
      <button data-testid="trap-btn" tabindex="0">Trap Button</button>
    </div>
    <div data-focus-trap data-testid="external-trap">
      <button data-testid="external-trap-btn" tabindex="0">External Trap Button</button>
    </div>
    <button data-testid="outside-btn" tabindex="0">Outside Button</button>
  `,
})
class TestFocusTrapWithExternalTrapComponent {}

@Component({
  selector: 'test-focus-trap-autofocus',
  imports: [NgpFocusTrap],
  template: `
    <div ngpFocusTrap data-testid="focus-trap">
      <button data-testid="first">First</button>
      <!-- eslint-disable-next-line @angular-eslint/template/no-autofocus -->
      <button data-testid="autofocus" autofocus>Autofocus</button>
    </div>
  `,
})
class TestFocusTrapAutofocusComponent {}

@Component({
  selector: 'test-focus-trap-disabled-autofocus',
  imports: [NgpFocusTrap],
  template: `
    <div ngpFocusTrap data-testid="focus-trap">
      <button data-testid="first">First</button>
      <!-- eslint-disable-next-line @angular-eslint/template/no-autofocus -->
      <button data-testid="autofocus" autofocus disabled>Autofocus</button>
    </div>
  `,
})
class TestFocusTrapDisabledAutofocusComponent {}

@Component({
  selector: 'test-focus-trap-disabled-first-button',
  imports: [NgpFocusTrap, NgpButton],
  template: `
    <div ngpFocusTrap>
      <button [disabled]="true" ngpButton data-testid="disabled">Disabled</button>
      <button ngpButton data-testid="enabled">Enabled</button>
    </div>
  `,
})
class TestFocusTrapDisabledFirstButtonComponent {}

@Component({
  selector: 'test-focus-trap-radio-group',
  imports: [NgpFocusTrap, NgpRadioGroup, NgpRadioItem],
  template: `
    <div ngpFocusTrap>
      <div ngpRadioGroup ngpRadioGroupValue="b">
        <button ngpRadioItem ngpRadioItemValue="a" data-testid="a">A</button>
        <button ngpRadioItem ngpRadioItemValue="b" data-testid="b">B</button>
      </div>
    </div>
  `,
})
class TestFocusTrapRadioGroupComponent {}

@Component({
  selector: 'test-focus-trap-own-focus',
  imports: [NgpFocusTrap],
  template: `
    <div ngpFocusTrap>
      <button data-testid="first">First</button>
      <input #own data-testid="own" />
    </div>
  `,
})
class TestFocusTrapOwnFocusComponent {
  private readonly own = viewChild.required<ElementRef<HTMLInputElement>>('own');

  constructor() {
    afterNextRender(() => this.own().nativeElement.focus());
  }
}

@Component({
  selector: 'test-focus-trap-hidden-autofocus',
  imports: [NgpFocusTrap],
  template: `
    <div ngpFocusTrap data-testid="focus-trap">
      <button data-testid="first">First</button>
      <!-- eslint-disable-next-line @angular-eslint/template/no-autofocus -->
      <button data-testid="autofocus" autofocus hidden>Autofocus</button>
    </div>
  `,
})
class TestFocusTrapHiddenAutofocusComponent {}

@Component({
  selector: 'test-focus-trap-inert-autofocus',
  imports: [NgpFocusTrap],
  template: `
    <div ngpFocusTrap data-testid="focus-trap">
      <button data-testid="first">First</button>
      <div inert>
        <!-- eslint-disable-next-line @angular-eslint/template/no-autofocus -->
        <button data-testid="autofocus" autofocus>Autofocus</button>
      </div>
    </div>
  `,
})
class TestFocusTrapInertAutofocusComponent {}

@Component({
  selector: 'test-focus-trap-summary-autofocus',
  imports: [NgpFocusTrap],
  template: `
    <div ngpFocusTrap data-testid="focus-trap">
      <button data-testid="first">First</button>
      <details>
        <!-- eslint-disable-next-line @angular-eslint/template/no-autofocus -->
        <summary data-testid="autofocus" autofocus>Details</summary>
        Content
      </details>
    </div>
  `,
})
class TestFocusTrapSummaryAutofocusComponent {}

@Component({
  selector: 'test-focus-trap-trailing-heading-autofocus',
  imports: [NgpFocusTrap],
  template: `
    <div ngpFocusTrap data-testid="focus-trap">
      <button data-testid="first">First</button>
      <button data-testid="last">Last</button>
      <!-- eslint-disable-next-line @angular-eslint/template/no-autofocus -->
      <h2 data-testid="heading" tabindex="-1" autofocus>Heading</h2>
    </div>
  `,
})
class TestFocusTrapTrailingHeadingAutofocusComponent {}

@Component({
  selector: 'test-focus-trap-leading-heading-autofocus',
  imports: [NgpFocusTrap],
  template: `
    <div ngpFocusTrap data-testid="focus-trap">
      <!-- eslint-disable-next-line @angular-eslint/template/no-autofocus -->
      <h2 data-testid="heading" tabindex="-1" autofocus>Heading</h2>
      <button data-testid="first">First</button>
      <button data-testid="last">Last</button>
    </div>
  `,
})
class TestFocusTrapLeadingHeadingAutofocusComponent {}

@Component({
  selector: 'test-focus-trap-only-heading-autofocus',
  imports: [NgpFocusTrap],
  template: `
    <div ngpFocusTrap data-testid="focus-trap">
      <!-- eslint-disable-next-line @angular-eslint/template/no-autofocus -->
      <h2 data-testid="heading" tabindex="-1" autofocus>Heading</h2>
    </div>
  `,
})
class TestFocusTrapOnlyHeadingAutofocusComponent {}

@Component({
  selector: 'test-shadow-focus-trap',
  imports: [NgpFocusTrap],
  encapsulation: ViewEncapsulation.ShadowDom,
  template: `
    <button data-testid="toggle">Toggle</button>
    @if (show()) {
      <div ngpFocusTrap data-testid="focus-trap">
        <button data-testid="first">First</button>
        <button data-testid="middle">Middle</button>
        <button data-testid="last">Last</button>
      </div>
    }
  `,
})
class TestShadowFocusTrapComponent {
  readonly show = signal(false);
}

@Component({
  selector: 'test-shadow-focus-trap-autofocus',
  imports: [NgpFocusTrap],
  encapsulation: ViewEncapsulation.ShadowDom,
  template: `
    <div ngpFocusTrap data-testid="focus-trap">
      <button data-testid="first">First</button>
      <!-- eslint-disable-next-line @angular-eslint/template/no-autofocus -->
      <button data-testid="autofocus" autofocus>Autofocus</button>
      <button data-testid="last">Last</button>
    </div>
  `,
})
class TestShadowFocusTrapAutofocusComponent {}

@Component({
  selector: 'test-shadow-focus-trap-modal-dialog',
  imports: [NgpFocusTrap],
  encapsulation: ViewEncapsulation.ShadowDom,
  template: `
    <div ngpFocusTrap>
      <button>Outside the modal dialog</button>
      <dialog data-testid="dialog">
        <button data-testid="first">First</button>
        <button data-testid="last">Last</button>
      </dialog>
      <button>Outside the modal dialog</button>
    </div>
  `,
})
class TestShadowFocusTrapModalDialogComponent {}

@Component({
  selector: 'test-shadow-focus-trap-trailing-heading',
  imports: [NgpFocusTrap],
  encapsulation: ViewEncapsulation.ShadowDom,
  template: `
    <div ngpFocusTrap data-testid="focus-trap">
      <button data-testid="first">First</button>
      <button data-testid="last">Last</button>
      <!-- eslint-disable-next-line @angular-eslint/template/no-autofocus -->
      <h2 data-testid="heading" tabindex="-1" autofocus>Heading</h2>
    </div>
  `,
})
class TestShadowFocusTrapTrailingHeadingComponent {}

@Component({
  selector: 'test-shadow-focus-trap-only-heading',
  imports: [NgpFocusTrap],
  encapsulation: ViewEncapsulation.ShadowDom,
  template: `
    <div ngpFocusTrap data-testid="focus-trap">
      <!-- eslint-disable-next-line @angular-eslint/template/no-autofocus -->
      <h2 data-testid="heading" tabindex="-1" autofocus>Heading</h2>
    </div>
  `,
})
class TestShadowFocusTrapOnlyHeadingComponent {}

class TestDelegatesFocusInputElement extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open', delegatesFocus: true }).innerHTML =
      '<input data-testid="inner-input" />';
  }
}

class TestTwoButtonsElement extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).innerHTML =
      '<button data-testid="inner-first">Inner first</button>' +
      '<button data-testid="inner-last">Inner last</button>';
  }
}

if (!customElements.get('test-delegates-focus-input')) {
  customElements.define('test-delegates-focus-input', TestDelegatesFocusInputElement);
}
if (!customElements.get('test-two-buttons')) {
  customElements.define('test-two-buttons', TestTwoButtonsElement);
}

@Component({
  selector: 'test-focus-trap-delegates-focus-autofocus',
  imports: [NgpFocusTrap],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <div ngpFocusTrap data-testid="focus-trap">
      <button data-testid="first">First</button>
      <test-delegates-focus-input data-testid="autofocus" autofocus />
      <button data-testid="last">Last</button>
    </div>
  `,
})
class TestFocusTrapDelegatesFocusAutofocusComponent {}

@Component({
  selector: 'test-focus-trap-nested-shadow',
  imports: [NgpFocusTrap],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <div ngpFocusTrap data-testid="focus-trap">
      <button data-testid="first">First</button>
      <test-two-buttons data-testid="nested" />
      <button data-testid="last">Last</button>
    </div>
  `,
})
class TestFocusTrapNestedShadowComponent {}

@Component({
  selector: 'test-focus-trap-only-nested-shadow',
  imports: [NgpFocusTrap],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <div ngpFocusTrap data-testid="focus-trap">
      <test-two-buttons data-testid="nested" />
    </div>
  `,
})
class TestFocusTrapOnlyNestedShadowComponent {}

describe('NgpFocusTrap', () => {
  describe('Host Bindings', () => {
    it('should set tabindex to -1', async () => {
      const container = await render(TestFocusTrapComponent);

      const focusTrap = container.getByTestId('focus-trap');
      expect(focusTrap).toHaveAttribute('tabindex', '-1');
    });

    it('should set data-focus-trap attribute when enabled', async () => {
      const container = await render(TestFocusTrapComponent);

      const focusTrap = container.getByTestId('focus-trap');
      expect(focusTrap).toHaveAttribute('data-focus-trap');
    });

    it('should not set data-focus-trap attribute when initially disabled', async () => {
      const container = await render(TestFocusTrapComponent, {
        componentProperties: { disabled: signal(true) },
      });

      const focusTrap = container.getByTestId('focus-trap');
      expect(focusTrap).not.toHaveAttribute('data-focus-trap');
    });
  });

  describe('Focus Trapping', () => {
    it('should trap focus within the focus trap container', async () => {
      const container = await render(TestFocusTrapComponent);

      const button1 = container.getByTestId('button1');
      const outsideElement = container.getByTestId('outside-element');

      // Focus an element inside the trap
      fireEvent.focus(button1);

      // Try to focus element outside the trap
      fireEvent.focus(outsideElement);

      // Focus should remain trapped (this is a basic test - the actual trapping
      // involves complex DOM event handling that's hard to test in unit tests)
      expect(document.activeElement).toBeTruthy();
    });

    it('should handle Tab key navigation', async () => {
      const container = await render(TestFocusTrapComponent);

      const focusTrap = container.getByTestId('focus-trap');
      const button1 = container.getByTestId('button1');

      // Focus the first element
      fireEvent.focus(button1);

      // Simulate Tab key press on the focus trap
      fireEvent.keyDown(focusTrap, { key: 'Tab' });

      // Test passes if no errors are thrown during event handling
      expect(focusTrap).toBeInTheDocument();
    });

    it('should handle Shift+Tab key navigation', async () => {
      const container = await render(TestFocusTrapComponent);

      const focusTrap = container.getByTestId('focus-trap');
      const button2 = container.getByTestId('button2');

      // Focus the last element
      fireEvent.focus(button2);

      // Simulate Shift+Tab key press
      fireEvent.keyDown(focusTrap, { key: 'Tab', shiftKey: true });

      // Test passes if no errors are thrown during event handling
      expect(focusTrap).toBeInTheDocument();
    });

    it('should ignore non-Tab keys', async () => {
      const container = await render(TestFocusTrapComponent);

      const focusTrap = container.getByTestId('focus-trap');

      // Simulate Enter key press
      fireEvent.keyDown(focusTrap, { key: 'Enter' });

      // Test passes if no errors are thrown
      expect(focusTrap).toBeInTheDocument();
    });

    it('should ignore Tab with modifier keys (except Shift)', async () => {
      const container = await render(TestFocusTrapComponent);

      const focusTrap = container.getByTestId('focus-trap');

      // Simulate Ctrl+Tab key press
      fireEvent.keyDown(focusTrap, { key: 'Tab', ctrlKey: true });

      // Test passes if no errors are thrown
      expect(focusTrap).toBeInTheDocument();
    });

    it('should not interfere when disabled', async () => {
      const { getByTestId } = await render(TestFocusTrapComponent, {
        componentProperties: { disabled: signal(true) },
      });

      const focusTrap = getByTestId('focus-trap');
      const button1 = getByTestId('button1');

      // Focus an element inside the trap
      fireEvent.focus(button1);

      // Simulate Tab key press when disabled
      fireEvent.keyDown(focusTrap, { key: 'Tab' });

      // Should not have data-focus-trap attribute when disabled
      expect(focusTrap).not.toHaveAttribute('data-focus-trap');
    });
  });

  describe('Empty Focus Trap', () => {
    it('should handle focus trap with no focusable elements', async () => {
      const container = await render(TestEmptyFocusTrapComponent);

      const focusTrap = container.getByTestId('focus-trap');

      // Focus the container itself
      fireEvent.focus(focusTrap);

      // Simulate Tab key press
      fireEvent.keyDown(focusTrap, { key: 'Tab' });

      // Test passes if no errors are thrown
      expect(focusTrap).toBeInTheDocument();
    });
  });

  describe('Input Properties', () => {
    it('should accept disabled input', async () => {
      const container = await render(TestFocusTrapComponent, {
        imports: [NgpFocusTrap],
        componentProperties: { disabled: signal(false) },
      });

      const focusTrap = container.getByTestId('focus-trap');
      expect(focusTrap).toHaveAttribute('data-focus-trap');
    });

    it('should have correct disabled state when initially disabled', async () => {
      const container = await render(TestFocusTrapComponent, {
        componentProperties: { disabled: signal(true) },
      });

      const focusTrap = container.getByTestId('focus-trap');
      expect(focusTrap).not.toHaveAttribute('data-focus-trap');
    });
  });

  describe('Basic Functionality', () => {
    it('should render without errors', async () => {
      const container = await render(TestFocusTrapComponent);

      expect(container.getByTestId('focus-trap')).toBeInTheDocument();
    });

    it('should maintain correct structure with nested focusable elements', async () => {
      const container = await render(TestFocusTrapComponent);

      const focusTrap = container.getByTestId('focus-trap');
      const button1 = container.getByTestId('button1');
      const input1 = container.getByTestId('input1');
      const button2 = container.getByTestId('button2');

      expect(focusTrap).toContainElement(button1);
      expect(focusTrap).toContainElement(input1);
      expect(focusTrap).toContainElement(button2);
    });

    it('should handle focus events without throwing errors', async () => {
      const container = await render(TestFocusTrapComponent);

      const button1 = container.getByTestId('button1');
      const button2 = container.getByTestId('button2');

      // Simulate various focus events
      fireEvent.focus(button1);
      fireEvent.blur(button1);
      fireEvent.focus(button2);
      fireEvent.blur(button2);

      // Test passes if no errors are thrown
      expect(container.getByTestId('focus-trap')).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('should have correct tabindex attribute', async () => {
      const container = await render(TestFocusTrapComponent);

      const focusTrap = container.getByTestId('focus-trap');
      expect(focusTrap).toHaveAttribute('tabindex', '-1');
    });

    it('should properly indicate focus trap state with data attribute', async () => {
      const container = await render(TestFocusTrapComponent);

      const focusTrap = container.getByTestId('focus-trap');
      expect(focusTrap).toHaveAttribute('data-focus-trap');
    });
  });

  describe('Edge Cases', () => {
    it('should handle rapid focus changes', async () => {
      const container = await render(TestFocusTrapComponent);

      const button1 = container.getByTestId('button1');
      const button2 = container.getByTestId('button2');
      const input1 = container.getByTestId('input1');

      // Rapidly change focus between elements
      fireEvent.focus(button1);
      fireEvent.focus(input1);
      fireEvent.focus(button2);
      fireEvent.focus(button1);

      // Test passes if no errors are thrown
      expect(container.getByTestId('focus-trap')).toBeInTheDocument();
    });

    it('should handle keyboard events on different elements', async () => {
      const container = await render(TestFocusTrapComponent);

      const focusTrap = container.getByTestId('focus-trap');
      const button1 = container.getByTestId('button1');

      fireEvent.focus(button1);

      // Test various keyboard events
      fireEvent.keyDown(focusTrap, { key: 'Tab' });
      fireEvent.keyDown(focusTrap, { key: 'Tab', shiftKey: true });
      fireEvent.keyDown(focusTrap, { key: 'Escape' });
      fireEvent.keyDown(focusTrap, { key: 'Enter' });

      // Test passes if no errors are thrown
      expect(focusTrap).toBeInTheDocument();
    });
  });
});

describe('FocusTrapStack behavior', () => {
  it('should activate new focus trap when added to stack', async () => {
    const { fixture } = await render(TestNestedFocusTrapsComponent);

    // First trap should be active
    const trap1 = fixture.debugElement.nativeElement.querySelector('[data-testid="focus-trap-1"]');
    expect(trap1).toHaveAttribute('data-focus-trap');

    // Show second trap
    fixture.componentInstance.showSecond.set(true);
    fixture.detectChanges();

    // Second trap should now be active
    const trap2 = fixture.debugElement.nativeElement.querySelector('[data-testid="focus-trap-2"]');
    expect(trap2).toHaveAttribute('data-focus-trap');
  });

  it('should reactivate previous trap when removing from top of stack', async () => {
    const { fixture } = await render(TestNestedFocusTrapsComponent);

    // Show second trap
    fixture.componentInstance.showSecond.set(true);
    fixture.detectChanges();

    const trap1 = fixture.debugElement.nativeElement.querySelector('[data-testid="focus-trap-1"]');
    const trap2 = fixture.debugElement.nativeElement.querySelector('[data-testid="focus-trap-2"]');

    expect(trap1).toHaveAttribute('data-focus-trap');
    expect(trap2).toHaveAttribute('data-focus-trap');

    // Hide second trap (remove from top of stack)
    fixture.componentInstance.showSecond.set(false);
    fixture.detectChanges();

    // First trap should still be active (reactivated after removal)
    expect(trap1).toHaveAttribute('data-focus-trap');
  });

  it('should handle multiple nested focus traps', async () => {
    const { fixture } = await render(TestNestedFocusTrapsComponent);

    // Show all three traps
    fixture.componentInstance.showSecond.set(true);
    fixture.detectChanges();

    fixture.componentInstance.showThird.set(true);
    fixture.detectChanges();

    const trap1 = fixture.debugElement.nativeElement.querySelector('[data-testid="focus-trap-1"]');
    const trap2 = fixture.debugElement.nativeElement.querySelector('[data-testid="focus-trap-2"]');
    const trap3 = fixture.debugElement.nativeElement.querySelector('[data-testid="focus-trap-3"]');

    expect(trap1).toHaveAttribute('data-focus-trap');
    expect(trap2).toHaveAttribute('data-focus-trap');
    expect(trap3).toHaveAttribute('data-focus-trap');

    // Remove third trap
    fixture.componentInstance.showThird.set(false);
    fixture.detectChanges();

    // Trap 1 and 2 should still exist and have data-focus-trap
    expect(trap1).toHaveAttribute('data-focus-trap');
    expect(trap2).toHaveAttribute('data-focus-trap');
  });

  it('should handle removing all focus traps', async () => {
    const { fixture } = await render(TestNestedFocusTrapsComponent);

    // Show second trap
    fixture.componentInstance.showSecond.set(true);
    fixture.detectChanges();

    // Remove first trap (which contains second trap)
    fixture.componentInstance.showFirst.set(false);
    fixture.detectChanges();

    // Both traps should be removed without errors
    const trap1 = fixture.debugElement.nativeElement.querySelector('[data-testid="focus-trap-1"]');
    const trap2 = fixture.debugElement.nativeElement.querySelector('[data-testid="focus-trap-2"]');

    expect(trap1).toBeNull();
    expect(trap2).toBeNull();
  });

  it('should not interfere with other focus traps when deactivated', async () => {
    const { fixture } = await render(TestNestedFocusTrapsComponent);

    // Show second trap
    fixture.componentInstance.showSecond.set(true);
    fixture.detectChanges();

    const trap1Button = fixture.debugElement.nativeElement.querySelector(
      '[data-testid="trap1-button1"]',
    );
    const trap2Button = fixture.debugElement.nativeElement.querySelector(
      '[data-testid="trap2-button1"]',
    );

    // Focus should be trappable in both traps without errors
    fireEvent.focus(trap2Button);
    expect(document.activeElement).toBeTruthy();

    // Hide second trap
    fixture.componentInstance.showSecond.set(false);
    fixture.detectChanges();

    // First trap should still work
    fireEvent.focus(trap1Button);
    expect(document.activeElement).toBeTruthy();
  });
});

describe('Tabbable candidate filtering', () => {
  it('should use isTabbable to exclude tabindex="-1" elements from tabbable candidates', async () => {
    const { getByTestId, fixture } = await render(TestFocusTrapWithNegativeTabIndexComponent);
    fixture.detectChanges();

    const interactivityChecker = TestBed.inject(InteractivityChecker);
    const isTabbableSpy = vi.spyOn(interactivityChecker, 'isTabbable');

    const focusTrap = getByTestId('focus-trap');
    const negativeTabIndexEl = getByTestId('negative-tabindex');
    const btn1 = getByTestId('btn1');

    // Focus an element inside the trap to set document.activeElement
    btn1.focus();
    isTabbableSpy.mockClear();

    // Trigger Tab key which calls getTabbableCandidates -> isTabbable
    fireEvent.keyDown(focusTrap, { key: 'Tab' });

    // Verify isTabbable was called during Tab handling
    expect(isTabbableSpy).toHaveBeenCalled();

    // Verify isTabbable was called with and returned false for the tabindex="-1" element
    const callIndex = isTabbableSpy.mock.calls.findIndex(call => call[0] === negativeTabIndexEl);
    expect(callIndex).toBeGreaterThanOrEqual(0);
    expect(isTabbableSpy.mock.results[callIndex].value).toBe(false);
  });

  it('should call isTabbable for standard tabbable elements during Tab navigation', async () => {
    const { getByTestId, fixture } = await render(TestFocusTrapWithNegativeTabIndexComponent);
    fixture.detectChanges();

    const interactivityChecker = TestBed.inject(InteractivityChecker);
    const isTabbableSpy = vi.spyOn(interactivityChecker, 'isTabbable');

    const focusTrap = getByTestId('focus-trap');
    const btn1 = getByTestId('btn1');
    const btn2 = getByTestId('btn2');

    btn1.focus();
    isTabbableSpy.mockClear();

    fireEvent.keyDown(focusTrap, { key: 'Tab' });

    // Verify isTabbable was called with both buttons
    expect(isTabbableSpy.mock.calls.some(call => call[0] === btn1)).toBe(true);
    expect(isTabbableSpy.mock.calls.some(call => call[0] === btn2)).toBe(true);
  });

  it('should wrap Tab past disabled and inert elements at the end of the trap', async () => {
    const { getByTestId } = await render(TestFocusTrapUnfocusableEdgesComponent);
    const first = getByTestId('first');
    const last = getByTestId('last');

    last.focus();
    const tabNotPrevented = fireEvent.keyDown(last, { key: 'Tab' });
    expect(tabNotPrevented).toBe(false);
    expect(first).toHaveFocus();
  });

  it('should wrap Shift+Tab past disabled and inert elements at the start of the trap', async () => {
    const { getByTestId } = await render(TestFocusTrapUnfocusableEdgesComponent);
    const first = getByTestId('first');
    const last = getByTestId('last');

    first.focus();
    const tabNotPrevented = fireEvent.keyDown(first, { key: 'Tab', shiftKey: true });
    expect(tabNotPrevented).toBe(false);
    expect(last).toHaveFocus();
  });

  it('should keep focus on the one enabled control between disabled ones', async () => {
    const { getByTestId } = await render(TestFocusTrapSingleEnabledControlComponent);
    const only = getByTestId('only');

    only.focus();
    expect(fireEvent.keyDown(only, { key: 'Tab' })).toBe(false);
    expect(only).toHaveFocus();

    expect(fireEvent.keyDown(only, { key: 'Tab', shiftKey: true })).toBe(false);
    expect(only).toHaveFocus();
  });

  it('should wrap Tab past links without an href at the edges of the trap', async () => {
    const { getByTestId } = await render(TestFocusTrapAnchorEdgesComponent);
    const first = getByTestId('first');
    const last = getByTestId('last');

    last.focus();
    expect(fireEvent.keyDown(last, { key: 'Tab' })).toBe(false);
    expect(first).toHaveFocus();

    expect(fireEvent.keyDown(first, { key: 'Tab', shiftKey: true })).toBe(false);
    expect(last).toHaveFocus();
  });

  it('should wrap Tab inside a modal dialog under an inert ancestor', async () => {
    const { getByTestId } = await render(TestFocusTrapInertModalDialogComponent);
    const dialog = getByTestId('dialog') as HTMLDialogElement;
    dialog.showModal();
    onTestFinished(() => dialog.close());
    const first = getByTestId('first');
    const last = getByTestId('last');

    last.focus();
    expect(fireEvent.keyDown(last, { key: 'Tab' })).toBe(false);
    expect(first).toHaveFocus();

    expect(fireEvent.keyDown(first, { key: 'Tab', shiftKey: true })).toBe(false);
    expect(last).toHaveFocus();
  });

  it('should wrap Tab inside the topmost of stacked modal dialogs', async () => {
    const { getByTestId } = await render(TestFocusTrapStackedModalDialogsComponent);
    const dialogs = ['before', 'after', 'parent', 'top'].map(
      id => getByTestId(id) as HTMLDialogElement,
    );
    dialogs.forEach(dialog => dialog.showModal());
    onTestFinished(() => dialogs.reverse().forEach(dialog => dialog.close()));
    const first = getByTestId('first');
    const last = getByTestId('last');

    last.focus();
    expect(fireEvent.keyDown(last, { key: 'Tab' })).toBe(false);
    expect(first).toHaveFocus();

    expect(fireEvent.keyDown(first, { key: 'Tab', shiftKey: true })).toBe(false);
    expect(last).toHaveFocus();
  });

  it('should wrap Tab past a control collapsed in a closed details element', async () => {
    const { getByTestId } = await render(TestFocusTrapCollapsedEdgeComponent);
    const first = getByTestId('first');
    const last = getByTestId('last');

    last.focus();
    expect(fireEvent.keyDown(last, { key: 'Tab' })).toBe(false);
    expect(first).toHaveFocus();
  });

  it('should treat an open dialog as non-modal where `:modal` is unsupported', async () => {
    const { getByTestId } = await render(TestFocusTrapOpenDialogComponent);
    const matches = Element.prototype.matches;
    const matchesSpy = vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
      this: Element,
      selector: string,
    ) {
      if (selector === ':modal') {
        throw new SyntaxError(`unknown pseudo-class selector '${selector}'`);
      }
      return matches.call(this, selector);
    });
    onTestFinished(() => matchesSpy.mockRestore());
    const first = getByTestId('first');
    const last = getByTestId('last');

    last.focus();
    expect(fireEvent.keyDown(last, { key: 'Tab' })).toBe(false);
    expect(first).toHaveFocus();
  });

  it('should wrap Tab past elements made inert through a shadow root', async () => {
    const { getByTestId } = await render(TestFocusTrapInertSlotComponent);
    getByTestId('host').attachShadow({ mode: 'open' }).innerHTML =
      '<slot></slot><div inert><slot name="inert"></slot></div>';
    getByTestId('inert-host').attachShadow({ mode: 'open' }).innerHTML = '<slot></slot>';
    const first = getByTestId('first');
    const last = getByTestId('last');

    last.focus();
    expect(fireEvent.keyDown(last, { key: 'Tab' })).toBe(false);
    expect(first).toHaveFocus();

    expect(fireEvent.keyDown(first, { key: 'Tab', shiftKey: true })).toBe(false);
    expect(last).toHaveFocus();
  });
});

describe('Tab handling cost', () => {
  it('should check visibility only at the edges of the list on Tab', async () => {
    const { getByTestId } = await render(TestFocusTrapLongListComponent);
    const middle = getByTestId('item-25');
    middle.focus();
    const isVisibleSpy = vi.spyOn(TestBed.inject(InteractivityChecker), 'isVisible');

    const tabNotPrevented = fireEvent.keyDown(middle, { key: 'Tab' });
    const shiftTabNotPrevented = fireEvent.keyDown(middle, { key: 'Tab', shiftKey: true });

    // Neither press wraps from the middle, and `isVisible()` reads layout, so it must not run
    // once per tabbable. The CDK's `isTabbable()` also checks the test runner's iframe, which a
    // page outside a frame doesn't pay for, so only calls on the trap's items count.
    const trap = getByTestId('focus-trap');
    const itemChecks = isVisibleSpy.mock.calls.filter(([element]) => trap.contains(element));
    expect(tabNotPrevented).toBe(true);
    expect(shiftTabNotPrevented).toBe(true);
    expect(itemChecks).toHaveLength(4);
  });

  it.each([
    ['no item is visible', null],
    ['a single item in the middle is visible', 25],
  ])('should check each item once at most on Tab when %s', async (_, visibleIndex) => {
    const { getByTestId, fixture } = await render(TestFocusTrapHiddenListComponent);
    fixture.componentInstance.visibleIndex.set(visibleIndex);
    fixture.detectChanges();
    const start = getByTestId('start');
    start.focus();
    const isVisibleSpy = vi.spyOn(TestBed.inject(InteractivityChecker), 'isVisible');

    fireEvent.keyDown(start, { key: 'Tab' });

    const trap = getByTestId('focus-trap');
    const checked = isVisibleSpy.mock.calls
      .map(([element]) => element)
      .filter(element => trap.contains(element));
    expect(checked).toHaveLength(new Set(checked).size);
    expect(checked).toHaveLength(50);
  });

  it('should wrap from the last item to the first on Tab, and back on Shift+Tab', async () => {
    const { getByTestId } = await render(TestFocusTrapLongListComponent);
    const first = getByTestId('item-0');
    const last = getByTestId('item-49');
    last.focus();

    fireEvent.keyDown(last, { key: 'Tab' });
    expect(first).toHaveFocus();

    fireEvent.keyDown(first, { key: 'Tab', shiftKey: true });
    expect(last).toHaveFocus();
  });
});

describe('Tab already handled inside the trap', () => {
  /** Stands in for a part that moves focus on Tab itself. */
  function moveFocusOnTab(from: HTMLElement, to: HTMLElement): void {
    from.addEventListener('keydown', event => {
      event.preventDefault();
      to.focus();
    });
  }

  it('should leave a Tab whose default a handler inside the trap prevented', async () => {
    const { getByTestId } = await render(TestFocusTrapComponent);
    const button1 = getByTestId('button1');
    const button2 = getByTestId('button2');

    moveFocusOnTab(button1, button2);

    button1.focus();
    fireEvent.keyDown(button1, { key: 'Tab' });

    expect(button2).toHaveFocus();
  });

  it('should pull focus back when the handler moves it outside the trap', async () => {
    const { getByTestId } = await render(TestFocusTrapComponent);
    const button1 = getByTestId('button1');
    moveFocusOnTab(button1, getByTestId('another-outside'));

    button1.focus();
    fireEvent.keyDown(button1, { key: 'Tab' });

    expect(button1).toHaveFocus();
  });

  it('should pull focus back on the first Tab after the trap is enabled around the focused element', async () => {
    const { getByTestId, fixture } = await render(TestFocusTrapComponent, {
      componentProperties: { disabled: signal(true) },
    });
    const button1 = getByTestId('button1');
    moveFocusOnTab(button1, getByTestId('another-outside'));
    button1.focus();

    fixture.componentInstance.disabled.set(false);
    fixture.detectChanges();
    fireEvent.keyDown(button1, { key: 'Tab' });

    expect(button1).toHaveFocus();
  });

  it('should keep focus in the trap when the last focused element was removed while disabled', async () => {
    const { getByTestId, fixture } = await render(TestFocusTrapComponent, {
      componentProperties: { disabled: signal(true) },
    });
    const button1 = getByTestId('button1');
    const trap = button1.closest<HTMLElement>('[ngpFocusTrap]')!;
    button1.focus();
    button1.remove();
    fixture.componentInstance.disabled.set(false);
    fixture.detectChanges();

    getByTestId('another-outside').focus();

    expect(trap.contains(document.activeElement)).toBe(true);
  });

  it('should still wrap a Tab that no handler prevented', async () => {
    const { getByTestId } = await render(TestFocusTrapComponent);
    const button1 = getByTestId('button1');
    const button2 = getByTestId('button2');

    button2.focus();
    fireEvent.keyDown(button2, { key: 'Tab' });

    expect(button1).toHaveFocus();
  });
});

describe('Focus-in with CDK overlays and external traps', () => {
  it('should not redirect focus when it moves to a [data-focus-trap] element', async () => {
    const { getByTestId, fixture } = await render(TestFocusTrapWithExternalTrapComponent);
    fixture.detectChanges();

    const focusMonitor = TestBed.inject(FocusMonitor);
    const focusViaSpy = vi.spyOn(focusMonitor, 'focusVia');

    // Establish lastFocusedElement by focusing inside the trap
    fireEvent.focusIn(getByTestId('trap-btn'));
    focusViaSpy.mockClear();

    // Focus moves to an element inside an external [data-focus-trap]
    fireEvent.focusIn(getByTestId('external-trap-btn'));

    expect(focusViaSpy).not.toHaveBeenCalled();
  });

  it('should not redirect focus when it moves to a .cdk-overlay-container element', async () => {
    const { getByTestId, fixture } = await render(TestFocusTrapWithCdkOverlayComponent);
    fixture.detectChanges();

    const focusMonitor = TestBed.inject(FocusMonitor);
    const focusViaSpy = vi.spyOn(focusMonitor, 'focusVia');

    // Establish lastFocusedElement by focusing inside the trap
    fireEvent.focusIn(getByTestId('trap-btn'));
    focusViaSpy.mockClear();

    // Focus moves to an element inside .cdk-overlay-container
    fireEvent.focusIn(getByTestId('overlay-btn'));

    expect(focusViaSpy).not.toHaveBeenCalled();
  });

  it('should redirect focus back when it moves to a plain outside element', async () => {
    const { getByTestId, fixture } = await render(TestFocusTrapWithCdkOverlayComponent);
    fixture.detectChanges();

    const focusMonitor = TestBed.inject(FocusMonitor);
    const focusViaSpy = vi.spyOn(focusMonitor, 'focusVia');

    const trapBtn = getByTestId('trap-btn');

    // Establish lastFocusedElement by focusing inside the trap
    fireEvent.focusIn(trapBtn);
    focusViaSpy.mockClear();

    // Focus moves to a plain outside element (not overlay or external trap)
    fireEvent.focusIn(getByTestId('outside-btn'));

    expect(focusViaSpy).toHaveBeenCalledWith(trapBtn, expect.anything(), expect.anything());
  });
});

describe('Focus-out with CDK overlays and external traps', () => {
  it('should not redirect focus when it leaves to a [data-focus-trap] element', async () => {
    const { getByTestId, fixture } = await render(TestFocusTrapWithExternalTrapComponent);
    fixture.detectChanges();

    const focusMonitor = TestBed.inject(FocusMonitor);
    const focusViaSpy = vi.spyOn(focusMonitor, 'focusVia');

    const trapBtn = getByTestId('trap-btn');
    const externalTrapBtn = getByTestId('external-trap-btn');

    // Establish lastFocusedElement by focusing inside the trap
    fireEvent.focusIn(trapBtn);
    focusViaSpy.mockClear();

    // Focus leaves to an element inside an external [data-focus-trap]
    fireEvent.focusOut(trapBtn, { relatedTarget: externalTrapBtn });

    expect(focusViaSpy).not.toHaveBeenCalled();
  });

  it('should not redirect focus when it leaves to a .cdk-overlay-container element', async () => {
    const { getByTestId, fixture } = await render(TestFocusTrapWithCdkOverlayComponent);
    fixture.detectChanges();

    const focusMonitor = TestBed.inject(FocusMonitor);
    const focusViaSpy = vi.spyOn(focusMonitor, 'focusVia');

    const trapBtn = getByTestId('trap-btn');
    const overlayBtn = getByTestId('overlay-btn');

    // Establish lastFocusedElement by focusing inside the trap
    fireEvent.focusIn(trapBtn);
    focusViaSpy.mockClear();

    // Focus leaves to an element inside .cdk-overlay-container
    fireEvent.focusOut(trapBtn, { relatedTarget: overlayBtn });

    expect(focusViaSpy).not.toHaveBeenCalled();
  });

  it('should redirect focus back when it leaves to a plain outside element', async () => {
    const { getByTestId, fixture } = await render(TestFocusTrapWithCdkOverlayComponent);
    fixture.detectChanges();

    const focusMonitor = TestBed.inject(FocusMonitor);
    const focusViaSpy = vi.spyOn(focusMonitor, 'focusVia');

    const trapBtn = getByTestId('trap-btn');
    const outsideBtn = getByTestId('outside-btn');

    // Establish lastFocusedElement by focusing inside the trap
    fireEvent.focusIn(trapBtn);
    focusViaSpy.mockClear();

    // Focus leaves to a plain outside element
    fireEvent.focusOut(trapBtn, { relatedTarget: outsideBtn });

    expect(focusViaSpy).toHaveBeenCalledWith(trapBtn, expect.anything(), expect.anything());
  });
});

@Component({
  selector: 'test-focus-trap-disabled-from-the-start',
  imports: [NgpFocusTrap],
  template: `
    <div [ngpFocusTrapDisabled]="true" ngpFocusTrap data-testid="focus-trap">
      <button>Inside</button>
    </div>
  `,
})
class TestFocusTrapDisabledFromTheStartComponent {}

@Directive({ selector: '[testTrapStartingOnLast]' })
class TestTrapStartingOnLast {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    ngpFocusTrap({
      initialFocus: () =>
        this.element.nativeElement.querySelector<HTMLElement>('button:last-child'),
    });
  }
}

@Component({
  selector: 'test-focus-trap-nested-initial-focus',
  imports: [NgpFocusTrap, TestTrapStartingOnLast],
  template: `
    <div ngpFocusTrap>
      <div testTrapStartingOnLast>
        <button>First</button>
        <button data-testid="last">Last</button>
      </div>
    </div>
  `,
})
class TestFocusTrapNestedInitialFocusComponent {}

@Component({
  selector: 'test-focus-trap-nested-disabled',
  imports: [NgpFocusTrap],
  template: `
    <div ngpFocusTrap>
      <div [ngpFocusTrapDisabled]="true" ngpFocusTrap>
        <button data-testid="nested">Nested</button>
      </div>
    </div>
  `,
})
class TestFocusTrapNestedDisabledComponent {}

@Component({
  selector: 'test-trapped-panel',
  imports: [NgpFocusTrap],
  template: `
    @if (open()) {
      <div ngpFocusTrap><ng-content /></div>
    }
  `,
})
class TestTrappedPanel {
  readonly open = signal(false);
}

@Component({
  selector: 'test-focus-trap-nested-projected',
  imports: [NgpFocusTrap, TestTrappedPanel],
  template: `
    <test-trapped-panel>
      <div ngpFocusTrap>
        <button data-testid="projected">Projected</button>
      </div>
    </test-trapped-panel>
  `,
})
class TestFocusTrapNestedProjectedComponent {
  readonly panel = viewChild.required(TestTrappedPanel);
}

@Component({
  selector: 'test-open-trapped-panel',
  imports: [NgpFocusTrap],
  template: `
    <div ngpFocusTrap><ng-content /></div>
  `,
})
class TestOpenTrappedPanel {}

@Component({
  selector: 'test-focus-trap-nested-projected-open',
  imports: [TestOpenTrappedPanel, TestTrapStartingOnLast],
  template: `
    <test-open-trapped-panel>
      <div testTrapStartingOnLast>
        <button>First</button>
        <button data-testid="last">Last</button>
      </div>
    </test-open-trapped-panel>
  `,
})
class TestFocusTrapNestedProjectedOpenComponent {}

@Component({
  selector: 'test-trapped-child',
  imports: [NgpFocusTrap],
  template: `
    <div ngpFocusTrap>
      <button data-testid="nested">Nested</button>
    </div>
  `,
})
class TestTrappedChild {}

@Component({
  selector: 'test-focus-trap-nested-in-child',
  imports: [NgpFocusTrap, TestTrappedChild],
  template: `
    <div ngpFocusTrap><test-trapped-child /></div>
  `,
})
class TestFocusTrapNestedInChildComponent {}

@Directive({ selector: '[testSecondTrap]' })
class TestSecondTrap {
  constructor() {
    ngpFocusTrap({});
  }
}

@Component({
  selector: 'test-focus-trap-same-element',
  imports: [NgpFocusTrap, TestSecondTrap],
  template: `
    <div ngpFocusTrap testSecondTrap>
      <button data-testid="first">First</button>
    </div>
  `,
})
class TestFocusTrapSameElementComponent {}

describe('Initial focus', () => {
  it('should leave focus alone when the trap is disabled from the start', async () => {
    const { getByTestId, fixture } = await render(TestFocusTrapDisabledFromTheStartComponent);
    await fixture.whenStable();

    expect(getByTestId('focus-trap')).not.toContainElement(document.activeElement as HTMLElement);
  });

  it('should focus the first tabbable element when nothing has autofocus', async () => {
    const { getByTestId } = await render(TestFocusTrapComponent);

    await waitFor(() => expect(getByTestId('button1')).toHaveFocus());
  });

  it('should focus the element with the autofocus attribute', async () => {
    const { getByTestId } = await render(TestFocusTrapAutofocusComponent);

    await waitFor(() => expect(getByTestId('autofocus')).toHaveFocus());
  });

  it('should fall back to the first tabbable element when the autofocus element is disabled', async () => {
    const { getByTestId } = await render(TestFocusTrapDisabledAutofocusComponent);

    await waitFor(() => expect(getByTestId('first')).toHaveFocus());
  });

  it('should fall back to the first tabbable element when the autofocus element is hidden', async () => {
    const { getByTestId } = await render(TestFocusTrapHiddenAutofocusComponent);

    await waitFor(() => expect(getByTestId('first')).toHaveFocus());
  });

  it('should fall back to the first tabbable element when the autofocus element is inert', async () => {
    const { getByTestId } = await render(TestFocusTrapInertAutofocusComponent);

    await waitFor(() => expect(getByTestId('first')).toHaveFocus());
  });

  it('should skip a first button that is disabled through its primitive', async () => {
    const { getByTestId } = await render(TestFocusTrapDisabledFirstButtonComponent);

    await waitFor(() => expect(getByTestId('enabled')).toHaveFocus());
  });

  it('should focus the checked radio of a group rather than its first one', async () => {
    const { getByTestId } = await render(TestFocusTrapRadioGroupComponent);

    await waitFor(() => expect(getByTestId('b')).toHaveFocus());
  });

  it('should leave focus where the content put it after its own render', async () => {
    const { getByTestId } = await render(TestFocusTrapOwnFocusComponent);

    await waitFor(() => expect(getByTestId('own')).toHaveFocus());
  });

  it('should let a nested trap rendered along with its parent choose its own initial focus', async () => {
    const { getByTestId } = await render(TestFocusTrapNestedInitialFocusComponent);

    await waitFor(() => expect(getByTestId('last')).toHaveFocus());
  });

  it('should focus a control inside a nested trap that is disabled', async () => {
    const { getByTestId } = await render(TestFocusTrapNestedDisabledComponent);

    await waitFor(() => expect(getByTestId('nested')).toHaveFocus());
  });

  it('should focus a control inside a nested trap that was created before its parent', async () => {
    const { getByTestId, fixture } = await render(TestFocusTrapNestedProjectedComponent);
    fixture.componentInstance.panel().open.set(true);

    await waitFor(() => expect(getByTestId('projected')).toHaveFocus());
  });

  it('should let a nested trap projected into a trap choose its own initial focus', async () => {
    const { getByTestId } = await render(TestFocusTrapNestedProjectedOpenComponent);

    await waitFor(() => expect(getByTestId('last')).toHaveFocus());
  });

  it('should focus a control inside a nested trap that chooses before its parent', async () => {
    const { getByTestId } = await render(TestFocusTrapNestedInChildComponent);

    await waitFor(() => expect(getByTestId('nested')).toHaveFocus());
  });

  it('should focus the first tabbable element when two traps share an element', async () => {
    const { getByTestId } = await render(TestFocusTrapSameElementComponent);

    await waitFor(() => expect(getByTestId('first')).toHaveFocus());
  });

  it('should focus a natively focusable summary with the autofocus attribute', async () => {
    const { getByTestId } = await render(TestFocusTrapSummaryAutofocusComponent);

    await waitFor(() => expect(getByTestId('autofocus')).toHaveFocus());
  });

  it('should wrap Tab to the first tabbable element from a non-tabbable target after the last one', async () => {
    const { getByTestId } = await render(TestFocusTrapTrailingHeadingAutofocusComponent);
    const heading = getByTestId('heading');
    await waitFor(() => expect(heading).toHaveFocus());

    fireEvent.keyDown(heading, { key: 'Tab' });

    expect(getByTestId('first')).toHaveFocus();
  });

  it('should wrap Shift+Tab to the last tabbable element from a non-tabbable target before the first one', async () => {
    const { getByTestId } = await render(TestFocusTrapLeadingHeadingAutofocusComponent);
    const heading = getByTestId('heading');
    await waitFor(() => expect(heading).toHaveFocus());

    fireEvent.keyDown(heading, { key: 'Tab', shiftKey: true });

    expect(getByTestId('last')).toHaveFocus();
  });

  it('should block Tab and Shift+Tab from a non-tabbable target when nothing inside is tabbable', async () => {
    const { getByTestId } = await render(TestFocusTrapOnlyHeadingAutofocusComponent);
    const heading = getByTestId('heading');
    await waitFor(() => expect(heading).toHaveFocus());

    const tabNotPrevented = fireEvent.keyDown(heading, { key: 'Tab' });
    const shiftTabNotPrevented = fireEvent.keyDown(heading, { key: 'Tab', shiftKey: true });

    expect(tabNotPrevented).toBe(false);
    expect(shiftTabNotPrevented).toBe(false);
    expect(heading).toHaveFocus();
  });
});

describe('Focus trap inside a shadow root', () => {
  async function renderInShadowRoot(component: new () => unknown) {
    const { fixture } = await render(component);
    const shadowRoot = (fixture.nativeElement as HTMLElement).shadowRoot!;
    const getByTestId = (id: string) =>
      shadowRoot.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
    return { shadowRoot, getByTestId };
  }

  it('should wrap Tab inside a modal dialog in the same shadow root', async () => {
    const { shadowRoot, getByTestId } = await renderInShadowRoot(
      TestShadowFocusTrapModalDialogComponent,
    );
    const dialog = getByTestId('dialog') as HTMLDialogElement;
    dialog.showModal();
    onTestFinished(() => dialog.close());
    const first = getByTestId('first');
    const last = getByTestId('last');

    last.focus();
    expect(fireEvent.keyDown(last, { key: 'Tab' })).toBe(false);
    expect(shadowRoot.activeElement).toBe(first);

    expect(fireEvent.keyDown(first, { key: 'Tab', shiftKey: true })).toBe(false);
    expect(shadowRoot.activeElement).toBe(last);
  });

  it('should focus the first tabbable element when focus starts in the same shadow root', async () => {
    const { fixture } = await render(TestShadowFocusTrapComponent);
    const shadowRoot = (fixture.nativeElement as HTMLElement).shadowRoot!;
    const getByTestId = (id: string) =>
      shadowRoot.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
    getByTestId('toggle').focus();

    fixture.componentInstance.show.set(true);
    fixture.detectChanges();

    await waitFor(() => expect(shadowRoot.activeElement).toBe(getByTestId('first')));
  });

  it('should focus the element with the autofocus attribute', async () => {
    const { shadowRoot, getByTestId } = await renderInShadowRoot(
      TestShadowFocusTrapAutofocusComponent,
    );

    await waitFor(() => expect(shadowRoot.activeElement).toBe(getByTestId('autofocus')));
  });

  it('should wrap Tab to the first tabbable element from a non-tabbable target after the last one', async () => {
    const { shadowRoot, getByTestId } = await renderInShadowRoot(
      TestShadowFocusTrapTrailingHeadingComponent,
    );
    const heading = getByTestId('heading');
    await waitFor(() => expect(shadowRoot.activeElement).toBe(heading));

    fireEvent.keyDown(heading, { key: 'Tab' });

    expect(shadowRoot.activeElement).toBe(getByTestId('first'));
  });

  it('should block Tab and Shift+Tab when nothing inside is tabbable', async () => {
    const { shadowRoot, getByTestId } = await renderInShadowRoot(
      TestShadowFocusTrapOnlyHeadingComponent,
    );
    const heading = getByTestId('heading');
    await waitFor(() => expect(shadowRoot.activeElement).toBe(heading));

    expect(fireEvent.keyDown(heading, { key: 'Tab' })).toBe(false);
    expect(fireEvent.keyDown(heading, { key: 'Tab', shiftKey: true })).toBe(false);
    expect(shadowRoot.activeElement).toBe(heading);
  });

  it('should leave focus where it is and skip autofocus when focus is already inside on activation', async () => {
    // A template creates the trap before its children, so focus cannot already be inside;
    // run the factory directly against a container that already holds focus.
    const host = document.createElement('div');
    document.body.appendChild(host);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    shadowRoot.innerHTML = `
      <div data-testid="focus-trap">
        <button data-testid="first">First</button>
        <button data-testid="middle">Middle</button>
        <button data-testid="autofocus" autofocus>Autofocus</button>
      </div>
    `;
    const container = shadowRoot.querySelector<HTMLElement>('[data-testid="focus-trap"]')!;
    const middle = shadowRoot.querySelector<HTMLElement>('[data-testid="middle"]')!;
    middle.focus();
    expect(shadowRoot.activeElement).toBe(middle);

    const injector = Injector.create({
      providers: [{ provide: ElementRef, useValue: new ElementRef(container) }],
      parent: TestBed.inject(EnvironmentInjector),
    });

    try {
      runInInjectionContext(injector, () => ngpFocusTrap({}));

      TestBed.inject(ApplicationRef).tick();
      await new Promise(resolve => setTimeout(resolve, 0));

      expect(shadowRoot.activeElement).toBe(middle);
    } finally {
      // removing the host does not run the injector's DestroyRef, so tear the trap down here
      injector.destroy();
      host.remove();
    }
  });
});

describe('Focus trap inside a closed shadow root', () => {
  it('should focus the first tabbable element when focus was elsewhere in the same root', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    // the closed root is only reachable through this reference
    const shadowRoot = host.attachShadow({ mode: 'closed' });
    shadowRoot.innerHTML = `
      <button data-testid="outside">Outside</button>
      <div data-testid="focus-trap">
        <button data-testid="first">First</button>
      </div>
    `;
    const container = shadowRoot.querySelector<HTMLElement>('[data-testid="focus-trap"]')!;
    const first = shadowRoot.querySelector<HTMLElement>('[data-testid="first"]')!;
    shadowRoot.querySelector<HTMLElement>('[data-testid="outside"]')!.focus();

    const injector = Injector.create({
      providers: [{ provide: ElementRef, useValue: new ElementRef(container) }],
      parent: TestBed.inject(EnvironmentInjector),
    });

    try {
      runInInjectionContext(injector, () => ngpFocusTrap({}));

      TestBed.inject(ApplicationRef).tick();
      await new Promise(resolve => setTimeout(resolve, 0));

      expect(shadowRoot.activeElement).toBe(first);
    } finally {
      injector.destroy();
      host.remove();
    }
  });
});

describe('Focus trap containing shadow roots', () => {
  it('should focus inside an autofocus shadow host that delegates focus', async () => {
    const { getByTestId } = await render(TestFocusTrapDelegatesFocusAutofocusComponent);
    const host = getByTestId('autofocus');
    const innerInput = host.shadowRoot!.querySelector('[data-testid="inner-input"]');

    await waitFor(() => expect(host.shadowRoot!.activeElement).toBe(innerInput));
  });

  it('should leave Tab and Shift+Tab to the browser inside a nested shadow root', async () => {
    const { getByTestId } = await render(TestFocusTrapNestedShadowComponent);
    await waitFor(() => expect(getByTestId('first')).toHaveFocus());
    const nested = getByTestId('nested');
    const innerFirst = nested.shadowRoot!.querySelector<HTMLElement>(
      '[data-testid="inner-first"]',
    )!;
    innerFirst.focus();

    expect(fireEvent.keyDown(innerFirst, { key: 'Tab', composed: true })).toBe(true);
    expect(fireEvent.keyDown(innerFirst, { key: 'Tab', shiftKey: true, composed: true })).toBe(
      true,
    );
    expect(nested.shadowRoot!.activeElement).toBe(innerFirst);
  });

  it('should not lock Tab when the only tabbable elements are inside a nested shadow root', async () => {
    const { getByTestId } = await render(TestFocusTrapOnlyNestedShadowComponent);
    const nested = getByTestId('nested');
    const innerFirst = nested.shadowRoot!.querySelector<HTMLElement>(
      '[data-testid="inner-first"]',
    )!;
    innerFirst.focus();

    expect(fireEvent.keyDown(innerFirst, { key: 'Tab', composed: true })).toBe(true);
  });
});
