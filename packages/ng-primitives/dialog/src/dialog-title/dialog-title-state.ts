import { Signal, computed, signal } from '@angular/core';
import { injectElementRef, keepIdRegistered } from 'ng-primitives/internal';
import { attrBinding, createPrimitive } from 'ng-primitives/state';
import { injectDialogState } from '../dialog/dialog-state';

export interface NgpDialogTitleState {
  /** The id of the title. */
  readonly id: Signal<string>;
}

export interface NgpDialogTitleProps {
  /** The id of the title. */
  readonly id?: Signal<string>;
}

export const [
  NgpDialogTitleStateToken,
  ngpDialogTitle,
  injectDialogTitleState,
  provideDialogTitleState,
] = createPrimitive('NgpDialogTitle', ({ id = signal<string>('') }: NgpDialogTitleProps) => {
  const elementRef = injectElementRef();
  const dialogState = injectDialogState();

  // Host binding
  attrBinding(elementRef, 'id', id);

  // Effects
  keepIdRegistered({
    id,
    active: computed(() => !!id()),
    add: titleId => dialogState().setLabelledBy(titleId),
    remove: titleId => dialogState().removeLabelledBy(titleId),
  });

  return { id } satisfies NgpDialogTitleState;
});
