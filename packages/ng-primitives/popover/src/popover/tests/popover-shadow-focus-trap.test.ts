import { Component, ViewEncapsulation } from '@angular/core';
import { fireEvent, render, screen, waitFor } from '@testing-library/angular';
import { NgpFocusTrap } from 'ng-primitives/focus-trap';
import { describe, expect, it } from 'vitest';
import { NgpPopover, NgpPopoverTrigger } from '../../index';

@Component({
  selector: 'app-shadow-content',
  imports: [NgpFocusTrap],
  encapsulation: ViewEncapsulation.ShadowDom,
  template: '<div ngpFocusTrap><button>Inside</button></div>',
})
class ShadowContent {}

@Component({
  imports: [NgpFocusTrap, NgpPopover, NgpPopoverTrigger, ShadowContent],
  template: `
    <div ngpFocusTrap>
      <button
        [ngpPopoverTrigger]="popover"
        [ngpPopoverTriggerKeepMounted]="true"
        data-testid="trigger"
      >
        Open
      </button>
    </div>
    <input data-testid="outside" />
    <ng-template #popover>
      <div ngpPopover data-testid="popover"><app-shadow-content data-testid="content" /></div>
    </ng-template>
  `,
})
class ShadowHost {}

describe('focus trap in a shadow root inside a popover', () => {
  it('hands over to the trap around the popover trigger when the popover closes', async () => {
    await render(ShadowHost);
    const trigger = screen.getByTestId('trigger');
    await waitFor(() => expect(trigger).toHaveFocus());
    fireEvent.click(trigger);
    await waitFor(() => expect(screen.getByTestId('content')).toHaveFocus());

    fireEvent.click(trigger);
    await waitFor(() => expect(screen.queryByTestId('popover')).not.toBeInTheDocument());
    trigger.focus();
    screen.getByTestId('outside').focus();

    expect(trigger).toHaveFocus();
  });
});
