import { Component, ViewEncapsulation } from '@angular/core';
import { provideAnimations } from '@angular/platform-browser/animations';
import { render, screen, waitFor } from '@testing-library/angular';
import { NgpDialog, NgpDialogOverlay, NgpDialogTrigger } from 'ng-primitives/dialog';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';

@Component({
  imports: [NgpDialog, NgpDialogOverlay, NgpDialogTrigger],
  encapsulation: ViewEncapsulation.None,
  styles: `
    @keyframes leave-stacked-dialog {
      to {
        opacity: 0;
      }
    }
    .stacked-dialog[data-exit] {
      animation: leave-stacked-dialog 150ms forwards !important;
    }
  `,
  template: `
    <button [ngpDialogTrigger]="editor" [ngpDialogTriggerModal]="modal">Edit</button>
    <ng-template #editor let-close="close">
      <div class="stacked-dialog" ngpDialogOverlay>
        <div ngpDialog aria-label="Editor">
          <button [ngpDialogTrigger]="confirm" (click)="closeEditor = close">Cancel</button>
        </div>
      </div>
    </ng-template>
    <ng-template #confirm let-close="close">
      <div class="stacked-dialog" ngpDialogOverlay>
        <div ngpDialog ngpDialogRole="alertdialog" aria-label="Discard changes?">
          <button (click)="closeEditor(); close()">Discard</button>
          <button (click)="close()">Keep editing</button>
        </div>
      </div>
    </ng-template>
  `,
})
class Editor {
  modal = true;
  closeEditor!: () => void;
}

describe.each([true, false])('Stacked dialog focus restoration (outer modal: %s)', modal => {
  async function openConfirmation() {
    // The animations renderer can keep a destroyed view's nodes connected until it flushes.
    await render(Editor, { componentProperties: { modal }, providers: [provideAnimations()] });
    const edit = screen.getByText('Edit');
    await userEvent.click(edit);
    const cancel = await screen.findByText('Cancel');
    await userEvent.click(cancel);
    await screen.findByText('Discard');
    return { edit, cancel };
  }

  it('returns to the page when both dialogs close together, outer first', async () => {
    const { edit } = await openConfirmation();
    await userEvent.click(screen.getByText('Discard'));

    await waitFor(() => expect(screen.queryByText('Cancel')).toBeNull());
    await waitFor(() => expect(screen.queryByText('Discard')).toBeNull());
    expect(edit).toHaveFocus();
  });

  it('returns to the outer dialog if it stays open', async () => {
    const { edit, cancel } = await openConfirmation();
    await userEvent.click(screen.getByText('Keep editing'));

    await waitFor(() => expect(screen.queryByText('Discard')).toBeNull());
    expect(cancel).toHaveFocus();

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByText('Cancel')).toBeNull());
    expect(edit).toHaveFocus();
  });
});
