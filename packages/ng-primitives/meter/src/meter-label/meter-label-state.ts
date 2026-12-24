import { signal, Signal } from '@angular/core';
import { injectElementRef, keepIdRegistered } from 'ng-primitives/internal';
import { attrBinding, createPrimitive } from 'ng-primitives/state';
import { uniqueId } from 'ng-primitives/utils';
import { injectMeterState } from '../meter/meter-state';

export interface NgpMeterLabelState {}

export interface NgpMeterLabelProps {
  /**
   * The unique identifier for the meter label.
   */
  readonly id?: Signal<string>;
}

export const [NgpMeterLabelStateToken, ngpMeterLabel] = createPrimitive(
  'NgpMeterLabel',
  ({ id = signal(uniqueId('ngp-meter-label')) }: NgpMeterLabelProps) => {
    const element = injectElementRef();

    const state = injectMeterState();

    attrBinding(element, 'id', id);

    // Label the meter, following the id as it changes
    keepIdRegistered({
      id,
      add: labelId => state().setLabel(labelId),
      remove: labelId => state().removeLabel(labelId),
    });

    return {} satisfies NgpMeterLabelState;
  },
);
