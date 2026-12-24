import { Component, signal } from '@angular/core';
import { render } from '@testing-library/angular';
import { NgpProgress, NgpProgressLabel } from 'ng-primitives/progress';
import { describe, expect, it } from 'vitest';

describe('NgpProgressLabel stale id', () => {
  it('should remove the current id when destroyed after an id change', async () => {
    @Component({
      imports: [NgpProgress, NgpProgressLabel],
      template: `
        <div ngpProgress ngpProgressValue="50" data-testid="progress">
          @if (showLabel()) {
            <label [id]="labelId()" ngpProgressLabel>Label</label>
          }
        </div>
      `,
    })
    class TestComponent {
      readonly labelId = signal('first-label');
      readonly showLabel = signal(true);
    }

    const { getByTestId, fixture } = await render(TestComponent);
    const progress = getByTestId('progress');
    expect(progress).toHaveAttribute('aria-labelledby', 'first-label');

    fixture.componentInstance.labelId.set('second-label');
    fixture.componentInstance.showLabel.set(false);
    fixture.detectChanges();

    expect(progress).not.toHaveAttribute('aria-labelledby');
  });

  it('should follow the label id when it changes', async () => {
    @Component({
      imports: [NgpProgress, NgpProgressLabel],
      template: `
        <div ngpProgress ngpProgressValue="50" data-testid="progress">
          <label [id]="labelId()" ngpProgressLabel>Label</label>
        </div>
      `,
    })
    class TestComponent {
      readonly labelId = signal('first-label');
    }

    const { getByTestId, fixture } = await render(TestComponent);
    const progress = getByTestId('progress');

    fixture.componentInstance.labelId.set('second-label');
    fixture.detectChanges();

    expect(progress).toHaveAttribute('aria-labelledby', 'second-label');
  });
});
