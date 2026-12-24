import { signal, Signal } from '@angular/core';
import { injectElementRef, keepIdRegistered } from 'ng-primitives/internal';
import { attrBinding, createPrimitive } from 'ng-primitives/state';
import { uniqueId } from 'ng-primitives/utils';
import { injectListboxSectionState } from '../listbox-section/listbox-section-state';

export interface NgpListboxHeaderState {}

export interface NgpListboxHeaderProps {
  /** The id of the listbox header. */
  readonly id?: Signal<string>;
}

export const [
  NgpListboxHeaderStateToken,
  ngpListboxHeader,
  injectListboxHeaderState,
  provideListboxHeaderState,
] = createPrimitive(
  'NgpListboxHeader',
  ({ id = signal(uniqueId('ngp-listbox-header')) }: NgpListboxHeaderProps) => {
    const elementRef = injectElementRef();
    const sectionState = injectListboxSectionState({ optional: true });

    // Host binding
    attrBinding(elementRef, 'role', 'presentation');
    attrBinding(elementRef, 'id', id);

    // Register this header as the label for its containing section, if there is one.
    keepIdRegistered({
      id,
      add: headerId => sectionState()?.setLabelledBy(headerId),
      remove: headerId => sectionState()?.removeLabelledBy(headerId),
    });

    return {} satisfies NgpListboxHeaderState;
  },
);
