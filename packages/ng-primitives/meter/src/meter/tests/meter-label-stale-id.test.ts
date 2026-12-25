import { Component, Directive, signal, viewChild } from '@angular/core';
import { render } from '@testing-library/angular';
import { NgpMeter, NgpMeterLabel, ngpMeterLabel } from 'ng-primitives/meter';
import { describe, expect, it } from 'vitest';

describe('NgpMeterLabel stale id', () => {
  it('should remove the registered id when destroyed before an id change is seen', async () => {
    @Directive({ selector: '[appMeterLabel]' })
    class AppMeterLabel {
      readonly id = signal('first-label');

      constructor() {
        ngpMeterLabel({ id: this.id });
      }
    }

    @Component({
      imports: [NgpMeter, AppMeterLabel],
      template: `
        <div ngpMeter data-testid="meter">
          @if (showLabel()) {
            <span appMeterLabel></span>
          }
        </div>
      `,
    })
    class TestComponent {
      readonly showLabel = signal(true);
      readonly label = viewChild(AppMeterLabel);
    }

    const { getByTestId, fixture } = await render(TestComponent);
    const meter = getByTestId('meter');
    expect(meter).toHaveAttribute('aria-labelledby', 'first-label');

    fixture.componentInstance.label()!.id.set('second-label');
    fixture.componentInstance.showLabel.set(false);
    fixture.detectChanges();

    expect(meter).not.toHaveAttribute('aria-labelledby');
  });

  it('should follow the label id when it changes', async () => {
    @Component({
      imports: [NgpMeter, NgpMeterLabel],
      template: `
        <div ngpMeter data-testid="meter">
          <label [id]="labelId()" ngpMeterLabel>Label</label>
        </div>
      `,
    })
    class TestComponent {
      readonly labelId = signal('first-label');
    }

    const { getByTestId, fixture } = await render(TestComponent);
    const meter = getByTestId('meter');

    fixture.componentInstance.labelId.set('second-label');
    fixture.detectChanges();

    expect(meter).toHaveAttribute('aria-labelledby', 'second-label');
  });
});
