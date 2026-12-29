import { Component, Provider, signal } from '@angular/core';
import { fireEvent, render, waitFor } from '@testing-library/angular';
import { NgpTooltip, NgpTooltipTrigger, provideTooltipConfig } from 'ng-primitives/tooltip';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cdp, userEvent } from 'vitest/browser';

@Component({
  template: `
    <span data-testid="elsewhere">Elsewhere</span>
    <button
      #trigger="ngpTooltipTrigger"
      [ngpTooltipTrigger]="content"
      [ngpTooltipTriggerDisabled]="disabled()"
      [ngpTooltipTriggerShowDelay]="showDelay()"
      [ngpTooltipTriggerCloseOnPress]="closeOnPress()"
      (click)="onClick(trigger)"
      ngpTooltipTriggerHideDelay="0"
      style="display: block; margin: 100px"
    >
      Trigger
    </button>

    <ng-template #content>
      <div ngpTooltip style="position: fixed">Tooltip content</div>
    </ng-template>
  `,
  imports: [NgpTooltipTrigger, NgpTooltip],
})
class TooltipPressComponent {
  readonly disabled = signal(false);
  readonly showDelay = signal(0);
  readonly closeOnPress = signal(true);
  onClick: (trigger: NgpTooltipTrigger<unknown>) => void = () => undefined;
}

@Component({
  template: `
    <input
      [ngpTooltipTrigger]="content"
      ngpTooltipTriggerCloseOnPress
      ngpTooltipTriggerHideDelay="0"
      aria-label="Name"
    />

    <ng-template #content>
      <div ngpTooltip style="position: fixed">Tooltip content</div>
    </ng-template>
  `,
  imports: [NgpTooltipTrigger, NgpTooltip],
})
class TooltipTextFieldComponent {}

@Component({
  template: `
    <div
      [ngpTooltipTrigger]="content"
      ngpTooltipTriggerCloseOnPress
      ngpTooltipTriggerHideDelay="0"
      data-testid="trigger"
    >
      <textarea aria-label="Note"></textarea>
    </div>

    <ng-template #content>
      <div ngpTooltip style="position: fixed">Tooltip content</div>
    </ng-template>
  `,
  imports: [NgpTooltipTrigger, NgpTooltip],
})
class TooltipNestedTextFieldComponent {}

@Component({
  template: `
    <span data-testid="elsewhere">Elsewhere</span>
    <button
      [ngpTooltipTrigger]="content"
      [ngpTooltipTriggerShowDelay]="showDelay()"
      ngpTooltipTriggerHideDelay="0"
      style="display: block; margin: 100px"
    >
      Trigger
    </button>

    <ng-template #content>
      <div ngpTooltip style="position: fixed">Tooltip content</div>
    </ng-template>
  `,
  imports: [NgpTooltipTrigger, NgpTooltip],
})
class TooltipPressDefaultComponent {
  readonly showDelay = signal(0);
}

const tooltip = () => document.querySelector('[ngpTooltip]');

/** Long enough for a tooltip with no show delay to have opened. */
const settle = () => new Promise(resolve => setTimeout(resolve, 100));

async function renderTooltip() {
  const { fixture, getByRole, getByTestId } = await render(TooltipPressComponent);
  // The real pointer keeps its position between tests, so park it off the trigger.
  await userEvent.hover(getByTestId('elsewhere'));
  return {
    component: fixture.componentInstance,
    detectChanges: () => fixture.detectChanges(),
    trigger: getByRole('button'),
  };
}

/**
 * Records whether a tooltip ever opens. After a tap the parked mouse takes the hover back here,
 * which closes the tooltip again; a touch screen has no such mouse.
 */
function recordOpen(): { opened: () => boolean } {
  let opened = false;
  const observer = new MutationObserver(() => (opened ||= tooltip() !== null));
  observer.observe(document.body, { childList: true, subtree: true });
  observers.push(observer);
  return { opened: () => opened };
}

const observers: MutationObserver[] = [];

afterEach(() => observers.splice(0).forEach(observer => observer.disconnect()));

/** A real tap, with the mouse events the browser emulates after it. */
async function tap(element: HTMLElement): Promise<void> {
  const frame = window.frameElement?.getBoundingClientRect();
  const scale = frame ? frame.width / window.innerWidth : 1;
  const rect = element.getBoundingClientRect();
  const x = (frame?.left ?? 0) + (rect.left + rect.width / 2) * scale;
  const y = (frame?.top ?? 0) + (rect.top + rect.height / 2) * scale;
  await cdp().send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await cdp().send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

describe('NgpTooltipTrigger press', () => {
  beforeEach(() => document.querySelectorAll('[ngpTooltip]').forEach(element => element.remove()));

  it('closes on a click, and stays closed while the pointer rests on the trigger', async () => {
    const { trigger } = await renderTooltip();
    await userEvent.hover(trigger);
    await waitFor(() => expect(tooltip()).toBeInTheDocument());

    await userEvent.click(trigger);

    await waitFor(() => expect(tooltip()).not.toBeInTheDocument());
    await settle();
    expect(tooltip()).not.toBeInTheDocument();
  });

  it.each(['{Enter}', ' '])('closes on a press with the key "%s"', async key => {
    const { trigger } = await renderTooltip();
    await userEvent.keyboard('{Tab}');
    expect(trigger).toHaveFocus();
    await waitFor(() => expect(tooltip()).toBeInTheDocument());

    await userEvent.keyboard(key);

    await waitFor(() => expect(tooltip()).not.toBeInTheDocument());
  });

  it('stays open on a key that does not press the trigger', async () => {
    const { trigger } = await renderTooltip();
    await userEvent.keyboard('{Tab}');
    expect(trigger).toHaveFocus();
    await waitFor(() => expect(tooltip()).toBeInTheDocument());

    await userEvent.keyboard('{Shift}');

    await settle();
    expect(tooltip()).toBeInTheDocument();
  });

  it('cancels a tooltip that is waiting for the show delay', async () => {
    const { component, detectChanges, trigger } = await renderTooltip();
    component.showDelay.set(200);
    detectChanges();

    await userEvent.click(trigger);

    await new Promise(resolve => setTimeout(resolve, 400));
    expect(tooltip()).not.toBeInTheDocument();
  });

  it('stays closed when a press disables the trigger and it is re-enabled under the pointer', async () => {
    const { component, detectChanges, trigger } = await renderTooltip();
    component.onClick = () => {
      component.disabled.set(true);
      detectChanges();
    };
    await userEvent.hover(trigger);
    await waitFor(() => expect(tooltip()).toBeInTheDocument());
    await userEvent.click(trigger);
    await waitFor(() => expect(tooltip()).not.toBeInTheDocument());

    component.disabled.set(false);
    detectChanges();

    await settle();
    expect(tooltip()).not.toBeInTheDocument();
  });

  it('stays closed when a key press disables the trigger and it is re-enabled with focus', async () => {
    const { component, detectChanges, trigger } = await renderTooltip();
    component.onClick = () => {
      component.disabled.set(true);
      detectChanges();
    };
    await userEvent.keyboard('{Tab}');
    expect(trigger).toHaveFocus();
    await waitFor(() => expect(tooltip()).toBeInTheDocument());
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(tooltip()).not.toBeInTheDocument());

    component.disabled.set(false);
    detectChanges();

    await settle();
    expect(tooltip()).not.toBeInTheDocument();
  });

  it('stays closed on re-enable with focus after a key press, once the pointer has left', async () => {
    const { component, detectChanges, trigger } = await renderTooltip();
    component.onClick = () => {
      component.disabled.set(true);
      detectChanges();
    };
    await userEvent.keyboard('{Tab}');
    expect(trigger).toHaveFocus();
    await userEvent.hover(trigger);
    await waitFor(() => expect(tooltip()).toBeInTheDocument());
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(tooltip()).not.toBeInTheDocument());
    await userEvent.unhover(trigger);

    component.disabled.set(false);
    detectChanges();

    await settle();
    expect(tooltip()).not.toBeInTheDocument();
  });

  it('stays closed on re-enable under the pointer after a press, once focus has left', async () => {
    const { component, detectChanges, trigger } = await renderTooltip();
    component.onClick = () => {
      component.disabled.set(true);
      detectChanges();
    };
    await userEvent.keyboard('{Tab}');
    expect(trigger).toHaveFocus();
    await userEvent.hover(trigger);
    await waitFor(() => expect(tooltip()).toBeInTheDocument());
    await userEvent.click(trigger);
    await waitFor(() => expect(tooltip()).not.toBeInTheDocument());
    trigger.blur();

    component.disabled.set(false);
    detectChanges();

    await settle();
    expect(tooltip()).not.toBeInTheDocument();
  });

  it('opens on re-enable for a hover that starts after the press', async () => {
    const { component, detectChanges, trigger } = await renderTooltip();
    component.onClick = () => {
      component.disabled.set(true);
      detectChanges();
    };
    await userEvent.hover(trigger);
    await userEvent.click(trigger);
    await waitFor(() => expect(tooltip()).not.toBeInTheDocument());
    await userEvent.unhover(trigger);
    await userEvent.hover(trigger);

    component.disabled.set(false);
    detectChanges();

    await waitFor(() => expect(tooltip()).toBeInTheDocument());
  });

  it('waits for the show delay on re-enable for a new hover when a press dismissed the focus', async () => {
    const { component, detectChanges, trigger } = await renderTooltip();
    component.showDelay.set(300);
    component.onClick = () => {
      component.disabled.set(true);
      detectChanges();
    };
    detectChanges();
    await userEvent.keyboard('{Tab}');
    expect(trigger).toHaveFocus();
    await waitFor(() => expect(tooltip()).toBeInTheDocument());
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(tooltip()).not.toBeInTheDocument());
    // let the cooldown run out, so it does not skip the delay itself
    await new Promise(resolve => setTimeout(resolve, 400));
    await userEvent.hover(trigger);

    component.disabled.set(false);
    detectChanges();

    await settle();
    expect(tooltip()).not.toBeInTheDocument();
    await waitFor(() => expect(tooltip()).toBeInTheDocument());
  });

  it('opens on re-enable for a keyboard focus that starts after the press', async () => {
    const { component, detectChanges, trigger } = await renderTooltip();
    component.onClick = () => {
      component.disabled.set(true);
      detectChanges();
    };
    await userEvent.keyboard('{Tab}');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(tooltip()).not.toBeInTheDocument());
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    await userEvent.keyboard('{Tab}');
    expect(trigger).toHaveFocus();

    component.disabled.set(false);
    detectChanges();

    await waitFor(() => expect(tooltip()).toBeInTheDocument());
  });

  it('opens again once the pointer comes back', async () => {
    const { trigger } = await renderTooltip();
    await userEvent.click(trigger);
    await userEvent.unhover(trigger);

    await userEvent.hover(trigger);

    await waitFor(() => expect(tooltip()).toBeInTheDocument());
  });

  it('stays closed on a tap', async () => {
    const { component, trigger } = await renderTooltip();
    const { opened } = recordOpen();
    let clicks = 0;
    component.onClick = () => clicks++;

    await tap(trigger);

    // the click comes last, so the emulated hover has happened by then
    await waitFor(() => expect(clicks).toBe(1));
    await settle();
    expect(opened()).toBe(false);
  });

  it('stays closed when re-enabled after a tap, which leaves the trigger matching :hover', async () => {
    const { component, detectChanges, trigger } = await renderTooltip();
    component.disabled.set(true);
    detectChanges();
    const { opened } = recordOpen();
    let hovered = false;
    component.onClick = () => {
      hovered = trigger.matches(':hover');
      component.disabled.set(false);
      detectChanges();
    };

    await tap(trigger);

    await waitFor(() => expect(hovered).toBe(true));
    await settle();
    expect(opened()).toBe(false);
  });

  it('opens on a tap when the click handler shows it', async () => {
    const { component, trigger } = await renderTooltip();
    const { opened } = recordOpen();
    component.onClick = directive => directive.show();

    await tap(trigger);

    await waitFor(() => expect(opened()).toBe(true));
  });

  it('leaves a tooltip alone that is shown from code while disabled', async () => {
    const { component, detectChanges, trigger } = await renderTooltip();
    component.disabled.set(true);
    component.onClick = directive => directive.show();
    detectChanges();
    await userEvent.click(trigger);
    await waitFor(() => expect(tooltip()).toBeInTheDocument());

    fireEvent.pointerDown(trigger);

    await settle();
    expect(tooltip()).toBeInTheDocument();
  });

  it.each(['{Enter}', ' '])('stays open on the key "%s" typed into a text field', async key => {
    const { getByRole } = await render(TooltipTextFieldComponent);
    await userEvent.keyboard('{Tab}');
    expect(getByRole('textbox')).toHaveFocus();
    await waitFor(() => expect(tooltip()).toBeInTheDocument());

    await userEvent.keyboard(key);

    await settle();
    expect(tooltip()).toBeInTheDocument();
  });

  it('stays open when the pointer presses into a text field', async () => {
    const { getByRole } = await render(TooltipTextFieldComponent);
    const field = getByRole('textbox');
    await userEvent.hover(field);
    await waitFor(() => expect(tooltip()).toBeInTheDocument());

    await userEvent.click(field);

    expect(field).toHaveFocus();
    await settle();
    expect(tooltip()).toBeInTheDocument();
  });

  it.each(['{Enter}', ' '])(
    'stays open on the key "%s" typed into a text field inside the trigger',
    async key => {
      const { getByRole, getByTestId } = await render(TooltipNestedTextFieldComponent);
      await userEvent.hover(getByTestId('trigger'));
      await waitFor(() => expect(tooltip()).toBeInTheDocument());
      getByRole('textbox').focus();

      await userEvent.keyboard(key);

      await settle();
      expect(tooltip()).toBeInTheDocument();
    },
  );
});

describe('NgpTooltipTrigger press, without closeOnPress', () => {
  beforeEach(() => document.querySelectorAll('[ngpTooltip]').forEach(element => element.remove()));

  async function renderDefault(providers: Provider[] = []) {
    const { fixture, getByRole, getByTestId } = await render(TooltipPressDefaultComponent, {
      providers,
    });
    await userEvent.hover(getByTestId('elsewhere'));
    return {
      component: fixture.componentInstance,
      detectChanges: () => fixture.detectChanges(),
      trigger: getByRole('button'),
    };
  }

  it('opens after the show delay when clicked before it elapses', async () => {
    const { component, detectChanges, trigger } = await renderDefault();
    component.showDelay.set(200);
    detectChanges();

    await userEvent.click(trigger);
    expect(tooltip()).not.toBeInTheDocument();

    await waitFor(() => expect(tooltip()).toBeInTheDocument());
  });

  it('stays open on a click', async () => {
    const { trigger } = await renderDefault();
    await userEvent.hover(trigger);
    await waitFor(() => expect(tooltip()).toBeInTheDocument());

    await userEvent.click(trigger);

    await settle();
    expect(tooltip()).toBeInTheDocument();
  });

  it.each(['{Enter}', ' '])('stays open on a press with the key "%s"', async key => {
    const { trigger } = await renderDefault();
    await userEvent.keyboard('{Tab}');
    expect(trigger).toHaveFocus();
    await waitFor(() => expect(tooltip()).toBeInTheDocument());

    await userEvent.keyboard(key);

    await settle();
    expect(tooltip()).toBeInTheDocument();
  });

  it('stays closed on a tap', async () => {
    const { trigger } = await renderDefault();
    const { opened } = recordOpen();

    await tap(trigger);

    await settle();
    expect(opened()).toBe(false);
  });

  it('closes on a click when the global config turns closeOnPress on', async () => {
    const { trigger } = await renderDefault([provideTooltipConfig({ closeOnPress: true })]);
    await userEvent.hover(trigger);
    await waitFor(() => expect(tooltip()).toBeInTheDocument());

    await userEvent.click(trigger);

    await waitFor(() => expect(tooltip()).not.toBeInTheDocument());
  });
});
