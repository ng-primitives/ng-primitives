import { Component, Directive, signal, viewChild } from '@angular/core';
import { render } from '@testing-library/angular';
import { NgpProgress, NgpProgressLabel, ngpProgressLabel } from 'ng-primitives/progress';
import { describe, expect, it } from 'vitest';

describe('NgpProgressLabel', () => {
  const imports = [NgpProgress, NgpProgressLabel];

  it('should set the id attribute', async () => {
    const { getByTestId } = await render(
      `<div ngpProgress ngpProgressValue="50">
        <label ngpProgressLabel data-testid="progress-label">Label</label>
      </div>`,
      { imports },
    );

    const label = getByTestId('progress-label');
    expect(label).toHaveAttribute('id');
    expect(label.id).toMatch(/^ngp-progress-label-\d+$/);
  });

  it('should set the for attribute to the progress id when directive is applied to a label', async () => {
    const { getByTestId } = await render(
      `<div ngpProgress data-testid="progress" ngpProgressValue="50">
        <label ngpProgressLabel data-testid="progress-label">Label</label>
      </div>`,
      { imports },
    );

    const progress = getByTestId('progress');
    expect(progress).toHaveAttribute('id');
    const label = getByTestId('progress-label') as HTMLLabelElement;
    expect(label).toHaveAttribute('id');
    expect(label.htmlFor).toMatch(progress.id);
  });

  it('should not set the for attribute when directive is not applied to a label', async () => {
    const { getByTestId } = await render(
      `<div ngpProgress ngpProgressValue="50">
        <span ngpProgressLabel data-testid="progress-label">Label</span>
      </div>`,
      { imports },
    );

    const label = getByTestId('progress-label') as HTMLElement;
    expect(label).not.toHaveAttribute('for');
  });

  it('should remove the registered id when destroyed before an id change is seen', async () => {
    @Directive({ selector: '[appProgressLabel]' })
    class AppProgressLabel {
      readonly id = signal('progress-first');

      constructor() {
        ngpProgressLabel({ id: this.id });
      }
    }

    @Component({
      imports: [NgpProgress, AppProgressLabel],
      template: `
        <div ngpProgress ngpProgressValue="50" data-testid="progress">
          @if (showLabel()) {
            <span appProgressLabel>Label</span>
          }
        </div>
      `,
    })
    class TestComponent {
      readonly showLabel = signal(true);
      readonly label = viewChild(AppProgressLabel);
    }

    const { getByTestId, fixture } = await render(TestComponent);
    const progress = getByTestId('progress');
    expect(progress).toHaveAttribute('aria-labelledby', 'progress-first');

    fixture.componentInstance.label()!.id.set('progress-second');
    fixture.componentInstance.showLabel.set(false);
    fixture.detectChanges();

    expect(progress).not.toHaveAttribute('aria-labelledby');
  });

  it('should follow the label id when it changes', async () => {
    @Directive({ selector: '[appProgressLabel]' })
    class AppProgressLabel {
      readonly id = signal('progress-first');

      constructor() {
        ngpProgressLabel({ id: this.id });
      }
    }

    @Component({
      imports: [NgpProgress, AppProgressLabel],
      template: `
        <div ngpProgress ngpProgressValue="50" data-testid="progress">
          <span appProgressLabel>Label</span>
        </div>
      `,
    })
    class TestComponent {
      readonly label = viewChild.required(AppProgressLabel);
    }

    const { getByTestId, fixture } = await render(TestComponent);

    fixture.componentInstance.label().id.set('progress-second');
    fixture.detectChanges();

    expect(getByTestId('progress')).toHaveAttribute('aria-labelledby', 'progress-second');
  });
});
