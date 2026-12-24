import { computed, signal, Signal } from '@angular/core';
import { injectElementRef, keepIdRegistered } from 'ng-primitives/internal';
import { attrBinding, createPrimitive } from 'ng-primitives/state';
import { injectDialogState } from '../dialog/dialog-state';

export interface NgpDialogDescriptionState {
  /** The id of the descriptions. */
  readonly id: Signal<string>;
}

export interface NgpDialogDescriptionProps {
  /** The id of the descriptions. */
  readonly id?: Signal<string>;
}

export const [
  NgpDialogDescriptionStateToken,
  ngpDialogDescription,
  injectDialogDescriptionState,
  provideDialogDescriptionState,
] = createPrimitive(
  'NgpDialogDescription',
  ({ id = signal<string>('') }: NgpDialogDescriptionProps) => {
    const elementRef = injectElementRef();
    const dialogState = injectDialogState();

    // Host binding
    attrBinding(elementRef, 'id', id);

    // Effects
    keepIdRegistered({
      id,
      active: computed(() => !!id()),
      add: descriptionId => dialogState().setDescribedBy(descriptionId),
      remove: descriptionId => dialogState().removeDescribedBy(descriptionId),
    });

    return { id } satisfies NgpDialogDescriptionState;
  },
);
