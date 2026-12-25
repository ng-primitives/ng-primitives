import { Directive } from '@angular/core';
import { fireEvent, render, screen } from '@testing-library/angular';
import {
  NgpPromptComposer,
  NgpPromptComposerDictation,
  NgpPromptComposerSubmit,
  NgpThread,
} from 'ng-primitives/ai';
import { injectButtonState, NgpButton } from 'ng-primitives/button';
import {
  NgpContextMenuItem,
  NgpContextMenuItemCheckbox,
  NgpContextMenuItemRadio,
  NgpContextMenuItemRadioGroup,
} from 'ng-primitives/context-menu';
import {
  NgpDatePicker,
  NgpDatePickerCell,
  NgpDatePickerCellRender,
  NgpDatePickerDateButton,
  NgpDatePickerGrid,
  NgpDatePickerNextMonth,
  NgpDatePickerPreviousMonth,
  NgpDatePickerRowRender,
} from 'ng-primitives/date-picker';
import {
  NgpMenu,
  NgpMenuItem,
  NgpMenuItemCheckbox,
  NgpMenuItemRadio,
  NgpMenuItemRadioGroup,
  NgpMenuTrigger,
} from 'ng-primitives/menu';
import {
  NgpPagination,
  NgpPaginationButton,
  NgpPaginationFirst,
  NgpPaginationLast,
  NgpPaginationNext,
  NgpPaginationPrevious,
} from 'ng-primitives/pagination';
import { NgpRovingFocusGroup } from 'ng-primitives/roving-focus';
import { describe, expect, it } from 'vitest';

@Directive({ selector: '[probe]', exportAs: 'probe' })
class Probe {
  readonly state = injectButtonState();
}

const imports = [
  Probe,
  NgpButton,
  NgpContextMenuItem,
  NgpContextMenuItemCheckbox,
  NgpContextMenuItemRadio,
  NgpContextMenuItemRadioGroup,
  NgpDatePicker,
  NgpDatePickerCell,
  NgpDatePickerCellRender,
  NgpDatePickerDateButton,
  NgpDatePickerGrid,
  NgpDatePickerNextMonth,
  NgpDatePickerPreviousMonth,
  NgpDatePickerRowRender,
  NgpMenu,
  NgpMenuItem,
  NgpMenuItemCheckbox,
  NgpMenuItemRadio,
  NgpMenuItemRadioGroup,
  NgpMenuTrigger,
  NgpPagination,
  NgpPaginationButton,
  NgpPaginationFirst,
  NgpPaginationLast,
  NgpPaginationNext,
  NgpPaginationPrevious,
  NgpPromptComposer,
  NgpPromptComposerDictation,
  NgpPromptComposerSubmit,
  NgpRovingFocusGroup,
  NgpThread,
];

const items = (part: string) => `<div ngpRovingFocusGroup>${part}</div>`;
const pagination = (part: string) =>
  `<nav ngpPagination ngpPaginationPageCount="3" ngpPaginationDefaultPage="2">${part}</nav>`;
const composer = (part: string) => `<div ngpThread><div ngpPromptComposer>${part}</div></div>`;

describe('button state of parts that are buttons', () => {
  it.each([
    ['ngpMenuItem', items('<button ngpMenuItem>Part</button>')],
    ['ngpMenuItemCheckbox', items('<button ngpMenuItemCheckbox>Part</button>')],
    [
      'ngpMenuItemRadio',
      items(
        '<div ngpMenuItemRadioGroup><button ngpMenuItemRadio ngpMenuItemRadioValue="1">Part</button></div>',
      ),
    ],
    ['ngpContextMenuItem', items('<button ngpContextMenuItem>Part</button>')],
    ['ngpContextMenuItemCheckbox', items('<button ngpContextMenuItemCheckbox>Part</button>')],
    [
      'ngpContextMenuItemRadio',
      items(
        '<div ngpContextMenuItemRadioGroup><button ngpContextMenuItemRadio ngpContextMenuItemRadioValue="1">Part</button></div>',
      ),
    ],
    [
      'ngpDatePickerNextMonth',
      '<div ngpDatePicker><button ngpDatePickerNextMonth>Part</button></div>',
    ],
    [
      'ngpDatePickerPreviousMonth',
      '<div ngpDatePicker><button ngpDatePickerPreviousMonth>Part</button></div>',
    ],
    [
      'ngpDatePickerDateButton',
      `<div ngpDatePicker><table ngpDatePickerGrid><tbody><tr *ngpDatePickerRowRender>
        <td *ngpDatePickerCellRender ngpDatePickerCell><button ngpDatePickerDateButton>Part</button></td>
      </tr></tbody></table></div>`,
    ],
    [
      'ngpPaginationButton',
      pagination('<button ngpPaginationButton ngpPaginationButtonPage="1">Part</button>'),
    ],
    ['ngpPaginationFirst', pagination('<button ngpPaginationFirst>Part</button>')],
    ['ngpPaginationLast', pagination('<button ngpPaginationLast>Part</button>')],
    ['ngpPaginationNext', pagination('<button ngpPaginationNext>Part</button>')],
    ['ngpPaginationPrevious', pagination('<button ngpPaginationPrevious>Part</button>')],
    ['ngpPromptComposerSubmit', composer('<button ngpPromptComposerSubmit>Part</button>')],
    ['ngpPromptComposerDictation', composer('<button ngpPromptComposerDictation>Part</button>')],
  ])('%s leaves the state of a surrounding ngpButton alone', async (_, part) => {
    await render(
      `<div ngpButton disabled="soft" probe #probe="probe">
        <output>{{ probe.state().disabled() }}</output>
        ${part}
      </div>`,
      { imports },
    );

    expect(screen.getAllByText('Part').length).toBeGreaterThan(0);
    expect(screen.getByRole('status')).toHaveTextContent('soft');
  });

  it('keeps the state of a menu trigger after its menu was open', async () => {
    const { rerender } = await render(
      `<button ngpButton probe #probe="probe" [disabled]="disabled" [ngpMenuTrigger]="menu">Open</button>
      <output>{{ probe.state().disabled() }}</output>
      <ng-template #menu><div ngpMenu><button ngpMenuItem>Item</button></div></ng-template>`,
      { imports, componentProperties: { disabled: false as boolean | 'soft' } },
    );

    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    await screen.findByRole('menuitem', { name: 'Item' });

    await rerender({ componentProperties: { disabled: 'soft' } });

    expect(screen.getByRole('status')).toHaveTextContent('soft');
  });
});
