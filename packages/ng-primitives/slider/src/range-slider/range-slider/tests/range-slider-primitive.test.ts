import { FocusMonitor } from '@angular/cdk/a11y';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { fireEvent, render, screen } from '@testing-library/angular';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { NgpRangeSliderRange } from '../../range-slider-range/range-slider-range';
import { NgpRangeSliderThumb } from '../../range-slider-thumb/range-slider-thumb';
import { NgpRangeSliderTrack } from '../../range-slider-track/range-slider-track';
import { NgpRangeSlider } from '../range-slider';

@Component({
  imports: [NgpRangeSlider, NgpRangeSliderThumb, NgpRangeSliderTrack, NgpRangeSliderRange],
  template: `
    <div
      [ngpRangeSliderLow]="low()"
      [ngpRangeSliderHigh]="high()"
      [ngpRangeSliderMin]="min()"
      [ngpRangeSliderMax]="max()"
      [ngpRangeSliderStep]="step()"
      [ngpRangeSliderOrientation]="orientation()"
      [ngpRangeSliderDisabled]="disabled()"
      (ngpRangeSliderLowChange)="onLowChange($event)"
      (ngpRangeSliderHighChange)="onHighChange($event)"
      ngpRangeSlider
      data-testid="range-slider"
    >
      <div ngpRangeSliderTrack data-testid="slider-track">
        <div ngpRangeSliderRange data-testid="slider-range"></div>
        <div ngpRangeSliderThumb data-testid="low-thumb"></div>
        <div ngpRangeSliderThumb data-testid="high-thumb"></div>
      </div>
    </div>
  `,
})
class TestComponent {
  readonly low = signal(20);
  readonly high = signal(80);
  readonly min = signal(0);
  readonly max = signal(100);
  readonly step = signal(1);
  readonly orientation = signal<'horizontal' | 'vertical'>('horizontal');
  readonly disabled = signal(false);

  onLowChange(value: number): void {
    this.low.set(value);
  }

  onHighChange(value: number): void {
    this.high.set(value);
  }
}

@Component({
  imports: [NgpRangeSlider, NgpRangeSliderThumb, NgpRangeSliderTrack, NgpRangeSliderRange],
  template: `
    <div
      [ngpRangeSliderLow]="low()"
      [ngpRangeSliderHigh]="high()"
      [ngpRangeSliderMin]="min()"
      [ngpRangeSliderMax]="max()"
      [ngpRangeSliderStep]="step()"
      [ngpRangeSliderOrientation]="'vertical'"
      (ngpRangeSliderLowChange)="onLowChange($event)"
      (ngpRangeSliderHighChange)="onHighChange($event)"
      ngpRangeSlider
      data-testid="vertical-range-slider"
    >
      <div ngpRangeSliderTrack data-testid="vertical-slider-track">
        <div ngpRangeSliderRange data-testid="vertical-slider-range"></div>
        <div ngpRangeSliderThumb data-testid="vertical-low-thumb"></div>
        <div ngpRangeSliderThumb data-testid="vertical-high-thumb"></div>
      </div>
    </div>
  `,
})
class VerticalTestComponent {
  readonly low = signal(30);
  readonly high = signal(70);
  readonly min = signal(0);
  readonly max = signal(100);
  readonly step = signal(5);

  onLowChange(value: number): void {
    this.low.set(value);
  }

  onHighChange(value: number): void {
    this.high.set(value);
  }
}

@Component({
  imports: [NgpRangeSlider, NgpRangeSliderThumb, NgpRangeSliderTrack, NgpRangeSliderRange],
  template: `
    <div
      [ngpRangeSliderLow]="low()"
      [ngpRangeSliderHigh]="high()"
      [ngpRangeSliderMin]="0"
      [ngpRangeSliderMax]="100"
      [ngpRangeSliderDisabled]="disabled()"
      (ngpRangeSliderLowChange)="events.push('lowChange')"
      ngpRangeSlider
      data-testid="range-slider"
    >
      <div ngpRangeSliderTrack data-testid="slider-track">
        <div ngpRangeSliderRange data-testid="slider-range"></div>
        <div
          (ngpRangeSliderThumbDragStart)="onLowDragStart()"
          (ngpRangeSliderThumbDragEnd)="onLowDragEnd()"
          ngpRangeSliderThumb
          data-testid="low-thumb"
        ></div>
        <div
          (ngpRangeSliderThumbDragStart)="onHighDragStart()"
          (ngpRangeSliderThumbDragEnd)="onHighDragEnd()"
          ngpRangeSliderThumb
          data-testid="high-thumb"
        ></div>
      </div>
    </div>
  `,
})
class DragEventsTestComponent {
  readonly low = signal(20);
  readonly high = signal(80);
  readonly disabled = signal(false);

  lowDragStartCount = 0;
  lowDragEndCount = 0;
  highDragStartCount = 0;
  highDragEndCount = 0;
  readonly events: string[] = [];

  onLowDragStart(): void {
    this.lowDragStartCount++;
    this.events.push('lowDragStart');
  }

  onLowDragEnd(): void {
    this.lowDragEndCount++;
    this.events.push('lowDragEnd');
  }

  onHighDragStart(): void {
    this.highDragStartCount++;
  }

  onHighDragEnd(): void {
    this.highDragEndCount++;
  }
}

const horizontalRect = {
  left: 0,
  top: 0,
  right: 100,
  bottom: 20,
  width: 100,
  height: 20,
  x: 0,
  y: 0,
  toJSON: () => ({}),
} as DOMRect;

const verticalRect = {
  left: 0,
  top: 0,
  right: 20,
  bottom: 100,
  width: 20,
  height: 100,
  x: 0,
  y: 0,
  toJSON: () => ({}),
} as DOMRect;

/** A 10px-wide thumb rect centred on the given horizontal position. */
function thumbRectAt(x: number): DOMRect {
  return DOMRect.fromRect({ x: x - 5, y: 0, width: 10, height: 20 });
}

describe('NgpRangeSlider', () => {
  describe('roles & attributes', () => {
    it('should initialize correctly with default values', async () => {
      await render(TestComponent);

      expect(screen.getByTestId('range-slider')).toBeInTheDocument();
      expect(screen.getByTestId('low-thumb')).toBeInTheDocument();
      expect(screen.getByTestId('high-thumb')).toBeInTheDocument();
      expect(screen.getByTestId('slider-track')).toBeInTheDocument();
      expect(screen.getByTestId('slider-range')).toBeInTheDocument();
    });

    it('should have correct ARIA attributes on thumbs', async () => {
      await render(TestComponent);

      const lowThumb = screen.getByTestId('low-thumb');
      const highThumb = screen.getByTestId('high-thumb');

      expect(lowThumb).toHaveAttribute('role', 'slider');
      expect(lowThumb).toHaveAttribute('aria-valuemin', '0');
      expect(lowThumb).toHaveAttribute('aria-valuemax', '100');
      expect(lowThumb).toHaveAttribute('aria-valuenow', '20');
      expect(lowThumb).toHaveAttribute('aria-orientation', 'horizontal');
      expect(lowThumb).toHaveAttribute('tabindex', '0');

      expect(highThumb).toHaveAttribute('role', 'slider');
      expect(highThumb).toHaveAttribute('aria-valuenow', '80');
    });
  });

  describe('value pair', () => {
    it('should update low value and emit lowChange event', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      const lowThumb = screen.getByTestId('low-thumb');

      lowThumb.focus();
      await userEvent.keyboard('{arrowright}');
      await fixture.whenStable();

      expect(component.low()).toBe(21);
      expect(lowThumb).toHaveAttribute('aria-valuenow', '21');
    });

    it('should update high value and emit highChange event', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      const highThumb = screen.getByTestId('high-thumb');

      highThumb.focus();
      await userEvent.keyboard('{arrowleft}');
      await fixture.whenStable();

      expect(component.high()).toBe(79);
      expect(highThumb).toHaveAttribute('aria-valuenow', '79');
    });

    it('should prevent low value from exceeding high value', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      component.low.set(75);
      component.high.set(80);
      fixture.detectChanges();
      await fixture.whenStable();

      const lowThumb = screen.getByTestId('low-thumb');
      lowThumb.focus();

      for (let i = 0; i < 10; i++) {
        await userEvent.keyboard('{arrowright}');
      }

      expect(component.low()).toBe(80); // clamped to high value
    });

    it('should prevent high value from going below low value', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      component.low.set(20);
      component.high.set(25);
      fixture.detectChanges();
      await fixture.whenStable();

      const highThumb = screen.getByTestId('high-thumb');
      highThumb.focus();

      for (let i = 0; i < 10; i++) {
        await userEvent.keyboard('{arrowleft}');
      }

      expect(component.high()).toBe(20); // clamped to low value
    });

    it('should handle equal low and high values', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      component.low.set(50);
      component.high.set(50);
      fixture.detectChanges();
      await fixture.whenStable();

      expect(screen.getByTestId('low-thumb')).toHaveAttribute('aria-valuenow', '50');
      expect(screen.getByTestId('high-thumb')).toHaveAttribute('aria-valuenow', '50');
    });
  });

  describe('keyboard', () => {
    it('should handle navigation with arrow keys', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      const lowThumb = screen.getByTestId('low-thumb');
      lowThumb.focus();

      await userEvent.keyboard('{arrowright}');
      expect(component.low()).toBe(21);

      await userEvent.keyboard('{arrowleft}');
      expect(component.low()).toBe(20);

      await userEvent.keyboard('{arrowup}');
      expect(component.low()).toBe(21);

      await userEvent.keyboard('{arrowdown}');
      expect(component.low()).toBe(20);
    });

    it('should handle Home and End keys', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      const lowThumb = screen.getByTestId('low-thumb');
      lowThumb.focus();

      await userEvent.keyboard('{Home}');
      expect(component.low()).toBe(0);

      await userEvent.keyboard('{End}');
      expect(component.low()).toBe(component.high()); // clamped to high value
    });

    describe('RTL', () => {
      async function renderRtl() {
        const view = await render(TestComponent);
        // apply RTL to the slider so getComputedStyle().direction resolves to 'rtl'
        screen.getByTestId('range-slider').setAttribute('dir', 'rtl');
        const component = view.fixture.componentInstance;
        screen.getByTestId('low-thumb').focus();
        return { component };
      }

      it('should increase the value on ArrowLeft in RTL', async () => {
        const { component } = await renderRtl();
        await userEvent.keyboard('{arrowleft}');
        expect(component.low()).toBe(21);
      });

      it('should decrease the value on ArrowRight in RTL', async () => {
        const { component } = await renderRtl();
        await userEvent.keyboard('{arrowright}');
        expect(component.low()).toBe(19);
      });

      it('should increase the value on ArrowUp regardless of RTL', async () => {
        const { component } = await renderRtl();
        await userEvent.keyboard('{arrowup}');
        expect(component.low()).toBe(21);
      });

      it('should decrease the value on ArrowDown regardless of RTL', async () => {
        const { component } = await renderRtl();
        await userEvent.keyboard('{arrowdown}');
        expect(component.low()).toBe(19);
      });

      it('should move to the minimum on Home regardless of RTL', async () => {
        const { component } = await renderRtl();
        await userEvent.keyboard('{Home}');
        expect(component.low()).toBe(0);
      });

      it('should move to the maximum on End regardless of RTL (clamped to high)', async () => {
        const { component } = await renderRtl();
        await userEvent.keyboard('{End}');
        expect(component.low()).toBe(component.high());
      });
    });

    it('should handle Shift modifier for larger steps', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      const lowThumb = screen.getByTestId('low-thumb');
      lowThumb.focus();

      await userEvent.keyboard('{Shift>}{arrowright}{/Shift}');
      expect(component.low()).toBe(30); // 20 + (1 * 10)
    });
  });

  describe('min/max/step', () => {
    it('should respect step value', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      component.step.set(5);
      fixture.detectChanges();
      await fixture.whenStable();

      const lowThumb = screen.getByTestId('low-thumb');
      lowThumb.focus();

      await userEvent.keyboard('{arrowright}');
      expect(component.low()).toBe(25); // 20 + 5
    });

    it('should work with custom min/max values', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      component.min.set(10);
      component.max.set(90);
      component.low.set(30);
      component.high.set(60);
      fixture.detectChanges();
      await fixture.whenStable();

      const lowThumb = screen.getByTestId('low-thumb');
      expect(lowThumb).toHaveAttribute('aria-valuemin', '10');
      expect(lowThumb).toHaveAttribute('aria-valuemax', '90');
      expect(lowThumb).toHaveAttribute('aria-valuenow', '30');
    });

    it('should respect min and max value while stepping', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      component.min.set(10);
      component.max.set(90);
      component.low.set(20);
      component.high.set(80);
      component.step.set(10);
      fixture.detectChanges();
      await fixture.whenStable();

      const lowThumb = screen.getByTestId('low-thumb');
      const highThumb = screen.getByTestId('high-thumb');

      lowThumb.focus();
      await userEvent.keyboard('{arrowleft}');
      await userEvent.keyboard('{arrowleft}');
      expect(component.low()).toBe(10);

      highThumb.focus();
      await userEvent.keyboard('{arrowright}');
      await userEvent.keyboard('{arrowright}');
      expect(component.high()).toBe(90);
    });

    it('should handle negative ranges', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      component.min.set(-50);
      component.max.set(50);
      component.low.set(-20);
      component.high.set(30);
      fixture.detectChanges();
      await fixture.whenStable();

      const lowThumb = screen.getByTestId('low-thumb');
      expect(lowThumb).toHaveAttribute('aria-valuemin', '-50');
      expect(lowThumb).toHaveAttribute('aria-valuemax', '50');
      expect(lowThumb).toHaveAttribute('aria-valuenow', '-20');
    });

    it('should handle decimal step values', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      component.step.set(0.5);
      fixture.detectChanges();
      await fixture.whenStable();

      const lowThumb = screen.getByTestId('low-thumb');
      lowThumb.focus();

      await userEvent.keyboard('{arrowright}');
      expect(component.low()).toBe(20.5);
    });
  });

  describe('orientation', () => {
    it('should reflect horizontal orientation attributes', async () => {
      await render(TestComponent);

      expect(screen.getByTestId('slider-track')).toHaveAttribute('data-orientation', 'horizontal');
      expect(screen.getByTestId('slider-range')).toHaveAttribute('data-orientation', 'horizontal');
    });

    it('should work correctly in vertical orientation', async () => {
      await render(VerticalTestComponent);

      expect(screen.getByTestId('vertical-range-slider')).toHaveAttribute(
        'data-orientation',
        'vertical',
      );
      expect(screen.getByTestId('vertical-low-thumb')).toHaveAttribute(
        'aria-orientation',
        'vertical',
      );
      expect(screen.getByTestId('vertical-high-thumb')).toHaveAttribute(
        'aria-orientation',
        'vertical',
      );
    });

    it('should handle vertical keyboard navigation', async () => {
      const { fixture } = await render(VerticalTestComponent);
      const component = fixture.componentInstance;

      const lowThumb = screen.getByTestId('vertical-low-thumb');
      lowThumb.focus();

      await userEvent.keyboard('{arrowup}');
      expect(component.low()).toBe(35); // 30 + 5 (step)

      await userEvent.keyboard('{arrowdown}');
      expect(component.low()).toBe(30);
    });

    it('should invert thumb positions for vertical orientation (higher value = lower inset)', async () => {
      await render(VerticalTestComponent);

      const lowThumb = screen.getByTestId('vertical-low-thumb');
      const highThumb = screen.getByTestId('vertical-high-thumb');

      // Low thumb at 30% value should have 70% inset-block-start (100 - 30)
      expect(lowThumb.style.getPropertyValue('inset-block-start')).toBe('70%');
      // High thumb at 70% value should have 30% inset-block-start (100 - 70)
      expect(highThumb.style.getPropertyValue('inset-block-start')).toBe('30%');
    });

    it('should position range correctly for vertical orientation', async () => {
      await render(VerticalTestComponent);

      const range = screen.getByTestId('vertical-slider-range');

      // Range should span from 30% to 70% = 40% height
      expect(range.style.height).toBe('40%');
      // inset-block-start should be 100 - highPercentage = 100 - 70 = 30%
      expect(range.style.getPropertyValue('inset-block-start')).toBe('30%');
    });

    it('should set higher value when clicking near top of vertical track', async () => {
      const { fixture } = await render(VerticalTestComponent);
      const component = fixture.componentInstance;

      const track = screen.getByTestId('vertical-slider-track');
      vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(verticalRect);

      fixture.detectChanges();
      await fixture.whenStable();

      // Click near the top (y=10 of 100 = 10% from top = 90% value) - nearest high thumb (70%)
      track.dispatchEvent(
        new MouseEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          clientX: 10,
          clientY: 10,
        }),
      );

      expect(component.high()).toBe(90);
    });

    it('should set lower value when clicking near bottom of vertical track', async () => {
      const { fixture } = await render(VerticalTestComponent);
      const component = fixture.componentInstance;

      const track = screen.getByTestId('vertical-slider-track');
      vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(verticalRect);

      fixture.detectChanges();
      await fixture.whenStable();

      // Click near the bottom (y=90 of 100 = 90% from top = 10% value) - nearest low thumb (30%)
      track.dispatchEvent(
        new MouseEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          clientX: 10,
          clientY: 90,
        }),
      );

      expect(component.low()).toBe(10);
    });

    it('should set the value from the bottom edge of the vertical track when dragging a thumb', async () => {
      const { fixture } = await render(VerticalTestComponent);
      const component = fixture.componentInstance;

      const lowThumb = screen.getByTestId('vertical-low-thumb');
      const track = screen.getByTestId('vertical-slider-track');
      vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(verticalRect);
      // low thumb (30) is drawn at 70% from the top
      vi.spyOn(lowThumb, 'getBoundingClientRect').mockReturnValue(
        DOMRect.fromRect({ x: 0, y: 65, width: 20, height: 10 }),
      );

      fixture.detectChanges();
      await fixture.whenStable();

      // Grab the thumb at its centre
      lowThumb.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          clientX: 10,
          clientY: 70,
        }),
      );

      // Drag to 50% from the top, which is the value 50
      document.dispatchEvent(
        new PointerEvent('pointermove', {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          clientX: 10,
          clientY: 50,
        }),
      );
      expect(component.low()).toBe(50);

      document.dispatchEvent(
        new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 1 }),
      );
    });
  });

  describe('disabled', () => {
    it('should set data-disabled on the host when disabled from the first render', async () => {
      await render(TestComponent, { componentProperties: { disabled: signal(true) } });

      expect(screen.getByTestId('range-slider')).toHaveAttribute('data-disabled', '');
    });

    it('should set and remove data-disabled on the host when disabled changes', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;
      const slider = screen.getByTestId('range-slider');

      expect(slider).not.toHaveAttribute('data-disabled');

      component.disabled.set(true);
      fixture.detectChanges();
      await fixture.whenStable();

      expect(slider).toHaveAttribute('data-disabled', '');

      component.disabled.set(false);
      fixture.detectChanges();
      await fixture.whenStable();

      expect(slider).not.toHaveAttribute('data-disabled');
    });

    it('should respect disabled state', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      component.disabled.set(true);
      fixture.detectChanges();
      await fixture.whenStable();

      const lowThumb = screen.getByTestId('low-thumb');
      const highThumb = screen.getByTestId('high-thumb');

      expect(lowThumb).toHaveAttribute('tabindex', '-1');
      expect(highThumb).toHaveAttribute('tabindex', '-1');
      expect(lowThumb).toHaveAttribute('data-disabled', '');
      expect(highThumb).toHaveAttribute('data-disabled', '');
    });

    it('should not respond to interactions when disabled', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      component.disabled.set(true);
      fixture.detectChanges();
      await fixture.whenStable();

      const initialLow = component.low();
      const lowThumb = screen.getByTestId('low-thumb');
      const track = screen.getByTestId('slider-track');

      vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(horizontalRect);

      await userEvent.pointer({ keys: '[MouseLeft]', target: track, coords: { x: 10, y: 10 } });
      await userEvent.pointer({ keys: '[MouseLeft>]', target: lowThumb });
      await userEvent.pointer({ coords: { x: 50, y: 10 } });
      await userEvent.pointer({ keys: '[/MouseLeft]' });

      expect(component.low()).toBe(initialLow);
    });

    it('should not focus thumb when clicking the track while disabled', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      component.disabled.set(true);
      fixture.detectChanges();
      await fixture.whenStable();

      const focusMonitor = TestBed.inject(FocusMonitor);
      const focusViaSpy = vi.spyOn(focusMonitor, 'focusVia');

      const track = screen.getByTestId('slider-track');
      vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(horizontalRect);

      track.dispatchEvent(
        new MouseEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          clientX: 10,
          clientY: 10,
        }),
      );

      expect(focusViaSpy).not.toHaveBeenCalled();
    });
  });

  describe('track', () => {
    it('should have correct orientation attributes', async () => {
      await render(TestComponent);

      expect(screen.getByTestId('slider-track')).toHaveAttribute('data-orientation', 'horizontal');
    });

    it('should handle track clicks to move closest thumb', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      const track = screen.getByTestId('slider-track');
      vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(horizontalRect);

      // Click near the beginning (should move low thumb)
      await userEvent.pointer({ keys: '[MouseLeft>]', target: track, coords: { x: 10, y: 10 } });

      expect(component.low()).toBeLessThan(20);
    });

    it('should move either thumb when clicking the track', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      const track = screen.getByTestId('slider-track');
      vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(horizontalRect);

      const initialLow = component.low();
      const initialHigh = component.high();

      await userEvent.pointer({ keys: '[MouseLeft]', target: track, coords: { x: 10, y: 10 } });

      expect(component.low() !== initialLow || component.high() !== initialHigh).toBe(true);
    });

    it('should focus the closest thumb with mouse origin when clicking the track', async () => {
      const { fixture } = await render(TestComponent);

      const focusMonitor = TestBed.inject(FocusMonitor);
      const focusViaSpy = vi.spyOn(focusMonitor, 'focusVia');

      const track = screen.getByTestId('slider-track');
      vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(horizontalRect);

      fixture.detectChanges();
      await fixture.whenStable();

      const lowThumbEl = screen.getByTestId('low-thumb');
      const highThumbEl = screen.getByTestId('high-thumb');

      // Click near 10% (closer to low thumb at 20%)
      track.dispatchEvent(
        new MouseEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          clientX: 10,
          clientY: 10,
        }),
      );

      expect(focusViaSpy).toHaveBeenCalledWith(
        expect.objectContaining({ nativeElement: lowThumbEl }),
        'mouse',
        { preventScroll: true },
      );

      focusViaSpy.mockClear();

      // Click near 90% (closer to high thumb at 80%)
      track.dispatchEvent(
        new MouseEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          clientX: 90,
          clientY: 10,
        }),
      );

      expect(focusViaSpy).toHaveBeenCalledWith(
        expect.objectContaining({ nativeElement: highThumbEl }),
        'mouse',
        { preventScroll: true },
      );
    });

    it('should use touch focus origin when track is tapped', async () => {
      const { fixture } = await render(TestComponent);

      const focusMonitor = TestBed.inject(FocusMonitor);
      const focusViaSpy = vi.spyOn(focusMonitor, 'focusVia');

      const track = screen.getByTestId('slider-track');
      const lowThumbEl = screen.getByTestId('low-thumb');
      vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(horizontalRect);

      fixture.detectChanges();
      await fixture.whenStable();

      track.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          clientX: 10,
          clientY: 10,
          pointerType: 'touch',
        }),
      );

      expect(focusViaSpy).toHaveBeenCalledWith(
        expect.objectContaining({ nativeElement: lowThumbEl }),
        'touch',
        { preventScroll: true },
      );
    });

    it('should prevent mousedown default to preserve thumb focus after track click', async () => {
      const { fixture } = await render(TestComponent);

      const track = screen.getByTestId('slider-track');

      fixture.detectChanges();
      await fixture.whenStable();

      // In real browsers, mousedown fires after pointerdown and its default
      // action steals focus from the thumb. The track must prevent it.
      const mousedownEvent = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
      track.dispatchEvent(mousedownEvent);

      expect(mousedownEvent.defaultPrevented).toBe(true);
    });

    it('should respect step value when setting low value via pointer', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      component.low.set(20);
      component.high.set(80);
      component.step.set(10);
      fixture.detectChanges();
      await fixture.whenStable();

      const track = screen.getByTestId('slider-track');
      vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(horizontalRect);

      // Click at 33% (closer to low thumb at 20%) - snaps to 30 with step=10
      track.dispatchEvent(
        new MouseEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          clientX: 33,
          clientY: 10,
        }),
      );

      expect(component.low()).toBe(30);
    });

    it('should respect step value when setting high value via pointer', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      component.low.set(20);
      component.high.set(80);
      component.step.set(10);
      fixture.detectChanges();
      await fixture.whenStable();

      const track = screen.getByTestId('slider-track');
      vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(horizontalRect);

      // Click at 73% (closer to high thumb at 80%) - snaps to 70 with step=10
      track.dispatchEvent(
        new MouseEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          clientX: 73,
          clientY: 10,
        }),
      );

      expect(component.high()).toBe(70);
    });

    it('should respect step value when setting low value via pointer in RTL', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      // apply RTL to the slider so getComputedStyle().direction resolves to 'rtl'
      screen.getByTestId('range-slider').setAttribute('dir', 'rtl');

      component.low.set(20);
      component.high.set(80);
      component.step.set(10);
      fixture.detectChanges();
      await fixture.whenStable();

      const track = screen.getByTestId('slider-track');
      vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(horizontalRect);

      // Click at 67% from the left, which is 33% from the right (closer to low thumb at 20%) - snaps to 30 with step=10
      track.dispatchEvent(
        new MouseEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          clientX: 67,
          clientY: 10,
        }),
      );

      expect(component.low()).toBe(30);
    });

    it('should respect step value when setting high value via pointer in RTL', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      // apply RTL to the slider so getComputedStyle().direction resolves to 'rtl'
      screen.getByTestId('range-slider').setAttribute('dir', 'rtl');

      component.low.set(20);
      component.high.set(80);
      component.step.set(10);
      fixture.detectChanges();
      await fixture.whenStable();

      const track = screen.getByTestId('slider-track');
      vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(horizontalRect);

      // Click at 27% from the left, which is 73% from the right (closer to high thumb at 80%) - snaps to 70 with step=10
      track.dispatchEvent(
        new MouseEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          clientX: 27,
          clientY: 10,
        }),
      );

      expect(component.high()).toBe(70);
    });

    describe('dragging from the track', () => {
      function pointer(type: string, clientX: number, pointerId = 1): PointerEvent {
        return new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          clientX,
          clientY: 10,
          pointerId,
        });
      }

      async function setup() {
        const { fixture } = await render(TestComponent);
        const track = screen.getByTestId('slider-track');
        vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(horizontalRect);
        fixture.detectChanges();
        await fixture.whenStable();
        return { component: fixture.componentInstance, fixture, track };
      }

      it('should move the low thumb with the pointer after pressing near it', async () => {
        const { component, track } = await setup();

        track.dispatchEvent(pointer('pointerdown', 25));
        expect(component.low()).toBe(25);

        document.dispatchEvent(pointer('pointermove', 40));
        expect(component.low()).toBe(40);
        expect(component.high()).toBe(80);

        document.dispatchEvent(pointer('pointerup', 40));
      });

      it('should move the high thumb with the pointer after pressing near it', async () => {
        const { component, track } = await setup();

        track.dispatchEvent(pointer('pointerdown', 75));
        expect(component.high()).toBe(75);

        document.dispatchEvent(pointer('pointermove', 90));
        expect(component.high()).toBe(90);
        expect(component.low()).toBe(20);

        document.dispatchEvent(pointer('pointerup', 90));
      });

      it('should move the low thumb with the pointer after pressing near it in RTL', async () => {
        const { component, track } = await setup();
        screen.getByTestId('range-slider').setAttribute('dir', 'rtl');

        track.dispatchEvent(pointer('pointerdown', 75));
        expect(component.low()).toBe(25);

        document.dispatchEvent(pointer('pointermove', 60));
        expect(component.low()).toBe(40);
        expect(component.high()).toBe(80);

        document.dispatchEvent(pointer('pointerup', 60));
      });

      it('should move the high thumb with the pointer after pressing near it in RTL', async () => {
        const { component, track } = await setup();
        screen.getByTestId('range-slider').setAttribute('dir', 'rtl');

        track.dispatchEvent(pointer('pointerdown', 25));
        expect(component.high()).toBe(75);

        document.dispatchEvent(pointer('pointermove', 40));
        expect(component.high()).toBe(60);
        expect(component.low()).toBe(20);

        document.dispatchEvent(pointer('pointerup', 40));
      });

      it('should stop following the pointer after pointerup', async () => {
        const { component, track } = await setup();

        track.dispatchEvent(pointer('pointerdown', 25));
        document.dispatchEvent(pointer('pointerup', 25));
        document.dispatchEvent(pointer('pointermove', 50));

        expect(component.low()).toBe(25);
      });

      it('should stop following the pointer after pointercancel', async () => {
        const { component, track } = await setup();

        track.dispatchEvent(pointer('pointerdown', 25));
        document.dispatchEvent(pointer('pointercancel', 25));
        document.dispatchEvent(pointer('pointermove', 50));

        expect(component.low()).toBe(25);
      });

      it('should ignore moves from a different pointer', async () => {
        const { component, track } = await setup();

        track.dispatchEvent(pointer('pointerdown', 25, 1));
        document.dispatchEvent(pointer('pointermove', 50, 2));
        expect(component.low()).toBe(25);

        document.dispatchEvent(pointer('pointerup', 25, 1));
      });

      it('should move the high thumb when pressing above thumbs stacked at the minimum', async () => {
        const { component, fixture, track } = await setup();
        component.low.set(0);
        component.high.set(0);
        fixture.detectChanges();
        await fixture.whenStable();

        track.dispatchEvent(pointer('pointerdown', 30));
        expect(component.high()).toBe(30);
        expect(component.low()).toBe(0);

        document.dispatchEvent(pointer('pointermove', 50));
        expect(component.high()).toBe(50);

        document.dispatchEvent(pointer('pointerup', 50));
      });

      it('should move the low thumb when pressing exactly on thumbs stacked at the maximum', async () => {
        const { component, fixture, track } = await setup();
        component.low.set(100);
        component.high.set(100);
        fixture.detectChanges();
        await fixture.whenStable();

        track.dispatchEvent(pointer('pointerdown', 100));
        document.dispatchEvent(pointer('pointermove', 70));
        expect(component.low()).toBe(70);
        expect(component.high()).toBe(100);

        document.dispatchEvent(pointer('pointerup', 70));
      });

      it('should move the low thumb when pressing exactly between separated thumbs', async () => {
        const { component, track } = await setup();

        track.dispatchEvent(pointer('pointerdown', 50));
        expect(component.low()).toBe(50);
        expect(component.high()).toBe(80);

        document.dispatchEvent(pointer('pointerup', 50));
      });

      it('should ignore presses from a non-primary mouse button', async () => {
        const { component, track } = await setup();

        track.dispatchEvent(
          new PointerEvent('pointerdown', {
            bubbles: true,
            cancelable: true,
            clientX: 10,
            clientY: 10,
            pointerId: 1,
            button: 2,
          }),
        );
        document.dispatchEvent(pointer('pointermove', 5));

        expect(component.low()).toBe(20);
        document.dispatchEvent(pointer('pointerup', 5));
      });

      it('should move the low thumb when pressing below thumbs stacked at the maximum', async () => {
        const { component, fixture, track } = await setup();
        component.low.set(100);
        component.high.set(100);
        fixture.detectChanges();
        await fixture.whenStable();

        track.dispatchEvent(pointer('pointerdown', 70));
        expect(component.low()).toBe(70);
        expect(component.high()).toBe(100);

        document.dispatchEvent(pointer('pointerup', 70));
      });

      it('should keep dragging the low thumb up after pressing below stacked thumbs', async () => {
        const { component, fixture, track } = await setup();
        component.low.set(50);
        component.high.set(50);
        fixture.detectChanges();
        await fixture.whenStable();

        track.dispatchEvent(pointer('pointerdown', 20));
        // a real app runs change detection between pointer events
        fixture.detectChanges();
        document.dispatchEvent(pointer('pointermove', 30));

        expect(component.low()).toBe(30);
        expect(component.high()).toBe(50);

        document.dispatchEvent(pointer('pointerup', 30));
      });

      it('should only drag the pressed thumb when the press lands on a thumb', async () => {
        const { component, fixture } = await setup();
        component.low.set(50);
        component.high.set(50);
        fixture.detectChanges();
        await fixture.whenStable();

        const highThumb = screen.getByTestId('high-thumb');
        vi.spyOn(highThumb, 'getBoundingClientRect').mockReturnValue(thumbRectAt(50));
        highThumb.dispatchEvent(pointer('pointerdown', 50));
        document.dispatchEvent(pointer('pointermove', 70));

        expect(component.high()).toBe(70);
        expect(component.low()).toBe(50);

        document.dispatchEvent(pointer('pointerup', 70));
      });
    });
  });

  describe('range', () => {
    it('should have correct orientation attributes', async () => {
      await render(TestComponent);

      expect(screen.getByTestId('slider-range')).toHaveAttribute('data-orientation', 'horizontal');
    });

    it('should update visual representation when values change', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      const range = screen.getByTestId('slider-range');

      component.low.set(10);
      component.high.set(90);
      fixture.detectChanges();
      await fixture.whenStable();

      expect(getComputedStyle(range).width).toBeTruthy();
    });
  });

  describe('thumbs', () => {
    it('should identify thumbs correctly as low and high', async () => {
      await render(TestComponent);

      expect(screen.getByTestId('low-thumb')).toHaveAttribute('data-thumb', 'low');
      expect(screen.getByTestId('high-thumb')).toHaveAttribute('data-thumb', 'high');
    });

    it('should handle pointer events for dragging', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      const lowThumb = screen.getByTestId('low-thumb');
      const track = screen.getByTestId('slider-track');
      vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(horizontalRect);

      await userEvent.pointer({ keys: '[MouseLeft>]', target: lowThumb });
      await userEvent.pointer({ coords: { x: 50, y: 10 } });
      await userEvent.pointer({ keys: '[/MouseLeft]' });

      expect(component.low()).not.toBe(20);
    });

    it('should ignore pointermove from a different pointer during drag', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      const lowThumb = screen.getByTestId('low-thumb');
      const track = screen.getByTestId('slider-track');
      vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(horizontalRect);

      fixture.detectChanges();
      await fixture.whenStable();

      const initialLow = component.low();

      lowThumb.dispatchEvent(
        new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1 }),
      );

      // Move with the same pointer ID - should update value
      document.dispatchEvent(
        new PointerEvent('pointermove', {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          clientX: 50,
          clientY: 10,
        }),
      );
      const updatedLow = component.low();
      expect(updatedLow).not.toBe(initialLow);

      // Move with a different pointer ID - should be ignored
      document.dispatchEvent(
        new PointerEvent('pointermove', {
          bubbles: true,
          cancelable: true,
          pointerId: 2,
          clientX: 10,
          clientY: 10,
        }),
      );
      expect(component.low()).toBe(updatedLow);

      document.dispatchEvent(
        new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 1 }),
      );
    });

    it('should set the value from the left edge of the track when dragging in LTR', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      const lowThumb = screen.getByTestId('low-thumb');
      const track = screen.getByTestId('slider-track');
      vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(horizontalRect);
      // low thumb centred on its value (20)
      vi.spyOn(lowThumb, 'getBoundingClientRect').mockReturnValue(thumbRectAt(20));

      fixture.detectChanges();
      await fixture.whenStable();

      // Grab the thumb at its centre
      lowThumb.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          clientX: 20,
        }),
      );

      // Drag to 30% from the left edge
      document.dispatchEvent(
        new PointerEvent('pointermove', {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          clientX: 30,
          clientY: 10,
        }),
      );
      expect(component.low()).toBe(30);

      document.dispatchEvent(
        new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 1 }),
      );
    });

    it('should set the value from the right edge of the track when dragging in RTL', async () => {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;

      // apply RTL to the slider so getComputedStyle().direction resolves to 'rtl'
      screen.getByTestId('range-slider').setAttribute('dir', 'rtl');

      const lowThumb = screen.getByTestId('low-thumb');
      const track = screen.getByTestId('slider-track');
      vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(horizontalRect);
      // low thumb (20) is drawn at 80 from the left in RTL
      vi.spyOn(lowThumb, 'getBoundingClientRect').mockReturnValue(thumbRectAt(80));

      fixture.detectChanges();
      await fixture.whenStable();

      // Grab the thumb at its centre
      lowThumb.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          clientX: 80,
        }),
      );

      // Drag to 70% from the left edge, which is 30% from the right edge (min side in RTL)
      document.dispatchEvent(
        new PointerEvent('pointermove', {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          clientX: 70,
          clientY: 10,
        }),
      );
      expect(component.low()).toBe(30);

      document.dispatchEvent(
        new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 1 }),
      );
    });

    describe('thumb direction differs from track direction', () => {
      const offsetRect = {
        ...horizontalRect,
        left: 20,
        right: 120,
        x: 20,
      } as DOMRect;

      // renders a range slider where the slider (and therefore its track) are RTL, but the thumbs are LTR
      async function renderMixedDirections() {
        const view = await render(TestComponent);
        screen.getByTestId('range-slider').setAttribute('dir', 'rtl');
        screen.getByTestId('low-thumb').setAttribute('dir', 'ltr');
        screen.getByTestId('high-thumb').setAttribute('dir', 'ltr');
        vi.spyOn(screen.getByTestId('slider-track'), 'getBoundingClientRect').mockReturnValue(
          offsetRect,
        );
        // high thumb (80) is drawn at x=100 on a track from 20 to 120
        vi.spyOn(screen.getByTestId('high-thumb'), 'getBoundingClientRect').mockReturnValue(
          thumbRectAt(100),
        );
        view.fixture.detectChanges();
        await view.fixture.whenStable();
        return view.fixture.componentInstance;
      }

      it('should map a track click using the direction of the thumb', async () => {
        const component = await renderMixedDirections();

        screen
          .getByTestId('slider-track')
          .dispatchEvent(
            new MouseEvent('pointerdown', { bubbles: true, cancelable: true, clientX: 95 }),
          );

        // LTR thumb: x=95 on a track from 20 to 120 is 75%
        expect(component.high()).toBe(75);
      });

      it('should map a thumb drag using the direction of the thumb', async () => {
        const component = await renderMixedDirections();

        screen.getByTestId('high-thumb').dispatchEvent(
          new PointerEvent('pointerdown', {
            bubbles: true,
            cancelable: true,
            pointerId: 1,
            clientX: 100,
          }),
        );
        document.dispatchEvent(
          new PointerEvent('pointermove', {
            bubbles: true,
            cancelable: true,
            pointerId: 1,
            clientX: 95,
            clientY: 10,
          }),
        );
        document.dispatchEvent(
          new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 1 }),
        );

        // LTR thumb: x=95 on a track from 20 to 120 is 75%
        expect(component.high()).toBe(75);
      });
    });
  });

  describe('grabbing a thumb', () => {
    function pointer(type: string, clientX: number): PointerEvent {
      return new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        clientX,
        clientY: 10,
        pointerId: 1,
      });
    }

    async function setup(low: number, high: number) {
      const { fixture } = await render(TestComponent);
      const component = fixture.componentInstance;
      component.low.set(low);
      component.high.set(high);
      fixture.detectChanges();
      await fixture.whenStable();

      const lowThumb = screen.getByTestId('low-thumb');
      const highThumb = screen.getByTestId('high-thumb');
      vi.spyOn(screen.getByTestId('slider-track'), 'getBoundingClientRect').mockReturnValue(
        horizontalRect,
      );
      vi.spyOn(lowThumb, 'getBoundingClientRect').mockReturnValue(thumbRectAt(low));
      vi.spyOn(highThumb, 'getBoundingClientRect').mockReturnValue(thumbRectAt(high));
      return { component, fixture, lowThumb, highThumb };
    }

    it('should keep the point where the thumb was grabbed under the pointer', async () => {
      const { component, lowThumb } = await setup(20, 80);

      // grab 3px right of centre, then move 10px right
      lowThumb.dispatchEvent(pointer('pointerdown', 23));
      expect(component.low()).toBe(20);

      document.dispatchEvent(pointer('pointermove', 33));
      expect(component.low()).toBe(30);

      document.dispatchEvent(pointer('pointerup', 33));
    });

    it('should keep the point where the thumb was grabbed under the pointer in RTL', async () => {
      const { component, lowThumb } = await setup(20, 80);
      screen.getByTestId('range-slider').setAttribute('dir', 'rtl');
      // in RTL the low thumb (20) is drawn at 80 from the left
      vi.spyOn(lowThumb, 'getBoundingClientRect').mockReturnValue(thumbRectAt(80));

      // grab 3px right of centre, then move 10px right (towards min in RTL)
      lowThumb.dispatchEvent(pointer('pointerdown', 83));
      expect(component.low()).toBe(20);

      document.dispatchEvent(pointer('pointermove', 93));
      expect(component.low()).toBe(10);

      document.dispatchEvent(pointer('pointerup', 93));
    });

    it('should drag the low thumb when pressing thumbs stacked at the maximum', async () => {
      const { component, highThumb } = await setup(100, 100);

      // the high thumb is on top, but it cannot move: it is pinned at max and by low
      highThumb.dispatchEvent(pointer('pointerdown', 100));
      document.dispatchEvent(pointer('pointermove', 70));

      expect(component.low()).toBe(70);
      expect(component.high()).toBe(100);

      document.dispatchEvent(pointer('pointerup', 70));
    });

    it('should focus the low thumb when pressing thumbs stacked at the maximum', async () => {
      const { lowThumb, highThumb } = await setup(100, 100);

      highThumb.dispatchEvent(pointer('pointerdown', 100));

      expect(document.activeElement).toBe(lowThumb);

      document.dispatchEvent(pointer('pointerup', 100));
    });

    it('should keep focus on the pressed thumb when min and max are equal', async () => {
      const { component, fixture, highThumb } = await setup(50, 50);
      component.min.set(50);
      component.max.set(50);
      fixture.detectChanges();
      await fixture.whenStable();

      // a zero-width range draws the thumbs at opposite ends, so they are not stacked
      highThumb.dispatchEvent(pointer('pointerdown', 100));

      expect(document.activeElement).toBe(highThumb);

      document.dispatchEvent(pointer('pointerup', 100));
    });

    it('should drag the high thumb when pressing thumbs stacked at the minimum', async () => {
      const { component, lowThumb } = await setup(0, 0);

      lowThumb.dispatchEvent(pointer('pointerdown', 0));
      document.dispatchEvent(pointer('pointermove', 30));

      expect(component.high()).toBe(30);
      expect(component.low()).toBe(0);

      document.dispatchEvent(pointer('pointerup', 30));
    });

    it('should drag the high thumb when stacked mid-track thumbs are dragged up', async () => {
      const { component, highThumb } = await setup(50, 50);

      highThumb.dispatchEvent(pointer('pointerdown', 50));
      document.dispatchEvent(pointer('pointermove', 70));

      expect(component.high()).toBe(70);
      expect(component.low()).toBe(50);

      document.dispatchEvent(pointer('pointerup', 70));
    });

    it('should drag the low thumb when stacked mid-track thumbs are dragged down', async () => {
      const { component, lowThumb, highThumb } = await setup(50, 50);

      highThumb.dispatchEvent(pointer('pointerdown', 50));
      document.dispatchEvent(pointer('pointermove', 40));
      expect(component.low()).toBe(40);
      expect(component.high()).toBe(50);
      expect(document.activeElement).toBe(lowThumb);

      document.dispatchEvent(pointer('pointermove', 30));
      expect(component.low()).toBe(30);
      expect(component.high()).toBe(50);

      // reversing keeps the low thumb in charge rather than handing back
      document.dispatchEvent(pointer('pointermove', 45));
      expect(component.low()).toBe(45);
      expect(component.high()).toBe(50);
      expect(document.activeElement).toBe(lowThumb);

      document.dispatchEvent(pointer('pointerup', 45));
    });

    it('should keep the low thumb after a hand-off when the next move reverses', async () => {
      const { component, fixture, lowThumb, highThumb } = await setup(50, 50);

      highThumb.dispatchEvent(pointer('pointerdown', 50));
      document.dispatchEvent(pointer('pointermove', 40));
      // a real app runs change detection between pointer events
      fixture.detectChanges();
      document.dispatchEvent(pointer('pointermove', 45));
      fixture.detectChanges();

      expect(component.low()).toBe(45);
      expect(component.high()).toBe(50);
      expect(document.activeElement).toBe(lowThumb);

      document.dispatchEvent(pointer('pointerup', 45));
    });
  });

  describe('thumb drag events', () => {
    it('should hand the drag events to the low thumb when stacked mid-track thumbs are dragged down', async () => {
      const { fixture } = await render(DragEventsTestComponent);
      const component = fixture.componentInstance;
      component.low.set(50);
      component.high.set(50);
      fixture.detectChanges();
      await fixture.whenStable();

      const highThumb = screen.getByTestId('high-thumb');
      vi.spyOn(screen.getByTestId('slider-track'), 'getBoundingClientRect').mockReturnValue(
        horizontalRect,
      );
      vi.spyOn(highThumb, 'getBoundingClientRect').mockReturnValue(thumbRectAt(50));
      const move = (type: string, clientX: number) =>
        new PointerEvent(type, { bubbles: true, cancelable: true, clientX, pointerId: 1 });

      highThumb.dispatchEvent(move('pointerdown', 50));
      document.dispatchEvent(move('pointermove', 40));
      document.dispatchEvent(move('pointerup', 40));

      expect(component.highDragStartCount).toBe(1);
      expect(component.highDragEndCount).toBe(1);
      expect(component.lowDragStartCount).toBe(1);
      expect(component.lowDragEndCount).toBe(1);
    });

    it('should emit drag events on the thumb that moves when stacked at the maximum', async () => {
      const { fixture } = await render(DragEventsTestComponent);
      const component = fixture.componentInstance;
      component.low.set(100);
      component.high.set(100);
      fixture.detectChanges();
      await fixture.whenStable();

      fireEvent.pointerDown(screen.getByTestId('high-thumb'));
      fireEvent.pointerUp(document);

      expect(component.lowDragStartCount).toBe(1);
      expect(component.lowDragEndCount).toBe(1);
      expect(component.highDragStartCount).toBe(0);
      expect(component.highDragEndCount).toBe(0);
    });

    describe('when dragging from the track', () => {
      async function setup() {
        const { fixture } = await render(DragEventsTestComponent);
        const track = screen.getByTestId('slider-track');
        vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(horizontalRect);
        fixture.detectChanges();
        await fixture.whenStable();
        return { component: fixture.componentInstance, track };
      }

      function pointer(type: string, clientX: number): PointerEvent {
        return new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          clientX,
          clientY: 10,
          pointerId: 1,
        });
      }

      it('should emit dragStart and dragEnd on the low thumb when pressing near it', async () => {
        const { component, track } = await setup();

        track.dispatchEvent(pointer('pointerdown', 25));
        expect(component.lowDragStartCount).toBe(1);
        expect(component.highDragStartCount).toBe(0);

        document.dispatchEvent(pointer('pointerup', 25));
        expect(component.lowDragEndCount).toBe(1);
        expect(component.highDragEndCount).toBe(0);
      });

      it('should emit dragStart and dragEnd on the high thumb when pressing near it', async () => {
        const { component, track } = await setup();

        track.dispatchEvent(pointer('pointerdown', 75));
        expect(component.highDragStartCount).toBe(1);
        expect(component.lowDragStartCount).toBe(0);

        document.dispatchEvent(pointer('pointercancel', 75));
        expect(component.highDragEndCount).toBe(1);
        expect(component.lowDragEndCount).toBe(0);
      });

      it('should emit dragStart before the value jumps to the press', async () => {
        const { component, track } = await setup();

        track.dispatchEvent(pointer('pointerdown', 25));
        document.dispatchEvent(pointer('pointerup', 25));

        expect(component.events).toEqual(['lowDragStart', 'lowChange', 'lowDragEnd']);
      });

      it('should emit dragStart only once when pressing directly on a thumb', async () => {
        const { component } = await setup();

        screen.getByTestId('low-thumb').dispatchEvent(pointer('pointerdown', 20));
        expect(component.lowDragStartCount).toBe(1);

        document.dispatchEvent(pointer('pointerup', 20));
        expect(component.lowDragEndCount).toBe(1);
      });
    });

    it('should emit dragStart when pointer down on low thumb', async () => {
      const { fixture } = await render(DragEventsTestComponent);
      const component = fixture.componentInstance;

      fireEvent.pointerDown(screen.getByTestId('low-thumb'));

      expect(component.lowDragStartCount).toBe(1);
      expect(component.lowDragEndCount).toBe(0);

      fireEvent.pointerUp(document);
    });

    it('should emit dragEnd when pointer up after pointer down on low thumb', async () => {
      const { fixture } = await render(DragEventsTestComponent);
      const component = fixture.componentInstance;

      fireEvent.pointerDown(screen.getByTestId('low-thumb'));
      expect(component.lowDragStartCount).toBe(1);

      fireEvent.pointerUp(document);
      expect(component.lowDragEndCount).toBe(1);
    });

    it('should emit dragStart when pointer down on high thumb', async () => {
      const { fixture } = await render(DragEventsTestComponent);
      const component = fixture.componentInstance;

      fireEvent.pointerDown(screen.getByTestId('high-thumb'));

      expect(component.highDragStartCount).toBe(1);
      expect(component.highDragEndCount).toBe(0);

      fireEvent.pointerUp(document);
    });

    it('should emit dragEnd when pointer up after pointer down on high thumb', async () => {
      const { fixture } = await render(DragEventsTestComponent);
      const component = fixture.componentInstance;

      fireEvent.pointerDown(screen.getByTestId('high-thumb'));
      expect(component.highDragStartCount).toBe(1);

      fireEvent.pointerUp(document);
      expect(component.highDragEndCount).toBe(1);
    });

    it('should not emit drag events when slider is disabled', async () => {
      const { fixture } = await render(DragEventsTestComponent);
      const component = fixture.componentInstance;

      component.disabled.set(true);
      fixture.detectChanges();
      await fixture.whenStable();

      fireEvent.pointerDown(screen.getByTestId('low-thumb'));
      fireEvent.pointerUp(document);

      expect(component.lowDragStartCount).toBe(0);
      expect(component.lowDragEndCount).toBe(0);
    });

    it('should emit events independently for each thumb', async () => {
      const { fixture } = await render(DragEventsTestComponent);
      const component = fixture.componentInstance;

      fireEvent.pointerDown(screen.getByTestId('low-thumb'));
      fireEvent.pointerUp(document);

      fireEvent.pointerDown(screen.getByTestId('high-thumb'));
      fireEvent.pointerUp(document);

      expect(component.lowDragStartCount).toBe(1);
      expect(component.lowDragEndCount).toBe(1);
      expect(component.highDragStartCount).toBe(1);
      expect(component.highDragEndCount).toBe(1);
    });

    it('should ignore pointerup from a different pointer during drag', async () => {
      const { fixture } = await render(DragEventsTestComponent);
      const component = fixture.componentInstance;

      const lowThumb = screen.getByTestId('low-thumb');

      lowThumb.dispatchEvent(
        new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1 }),
      );
      expect(component.lowDragStartCount).toBe(1);

      document.dispatchEvent(
        new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 2 }),
      );
      expect(component.lowDragEndCount).toBe(0);

      document.dispatchEvent(
        new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 1 }),
      );
      expect(component.lowDragEndCount).toBe(1);
    });

    it('should ignore pointercancel from a different pointer during drag', async () => {
      const { fixture } = await render(DragEventsTestComponent);
      const component = fixture.componentInstance;

      const highThumb = screen.getByTestId('high-thumb');

      highThumb.dispatchEvent(
        new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1 }),
      );
      expect(component.highDragStartCount).toBe(1);

      document.dispatchEvent(
        new PointerEvent('pointercancel', { bubbles: true, cancelable: true, pointerId: 2 }),
      );
      expect(component.highDragEndCount).toBe(0);

      document.dispatchEvent(
        new PointerEvent('pointercancel', { bubbles: true, cancelable: true, pointerId: 1 }),
      );
      expect(component.highDragEndCount).toBe(1);
    });

    it('should focus the low thumb with mouse origin on pointerdown', async () => {
      await render(DragEventsTestComponent);

      const focusMonitor = TestBed.inject(FocusMonitor);
      const focusViaSpy = vi.spyOn(focusMonitor, 'focusVia');

      const lowThumb = screen.getByTestId('low-thumb');

      lowThumb.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true }));

      expect(focusViaSpy).toHaveBeenCalledWith(
        expect.objectContaining({ nativeElement: lowThumb }),
        'mouse',
        { preventScroll: true },
      );

      document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    });

    it('should focus the high thumb with mouse origin on pointerdown', async () => {
      await render(DragEventsTestComponent);

      const focusMonitor = TestBed.inject(FocusMonitor);
      const focusViaSpy = vi.spyOn(focusMonitor, 'focusVia');

      const highThumb = screen.getByTestId('high-thumb');

      highThumb.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true }));

      expect(focusViaSpy).toHaveBeenCalledWith(
        expect.objectContaining({ nativeElement: highThumb }),
        'mouse',
        { preventScroll: true },
      );

      document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    });

    it('should not focus the thumb on pointerdown when disabled', async () => {
      const { fixture } = await render(DragEventsTestComponent);
      const component = fixture.componentInstance;

      component.disabled.set(true);
      fixture.detectChanges();
      await fixture.whenStable();

      const focusMonitor = TestBed.inject(FocusMonitor);
      const focusViaSpy = vi.spyOn(focusMonitor, 'focusVia');

      const lowThumb = screen.getByTestId('low-thumb');

      lowThumb.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true }));

      expect(focusViaSpy).not.toHaveBeenCalled();
    });
  });

  describe('controlled mode (no round-trip)', () => {
    const imports = [NgpRangeSlider, NgpRangeSliderThumb, NgpRangeSliderTrack, NgpRangeSliderRange];

    it('should emit lowChange but not move the thumb when the parent does not update the binding', async () => {
      const onLowChange = vi.fn();
      const { fixture } = await render(
        `<div
          [ngpRangeSliderLow]="20"
          [ngpRangeSliderHigh]="80"
          [ngpRangeSliderMin]="0"
          [ngpRangeSliderMax]="100"
          (ngpRangeSliderLowChange)="onLowChange($event)"
          ngpRangeSlider
        >
          <div ngpRangeSliderTrack>
            <div ngpRangeSliderThumb data-testid="low-thumb"></div>
            <div ngpRangeSliderThumb data-testid="high-thumb"></div>
          </div>
        </div>`,
        { imports, componentProperties: { onLowChange } },
      );
      const lowThumb = screen.getByTestId('low-thumb');

      lowThumb.focus();
      await userEvent.keyboard('{arrowright}');
      await fixture.whenStable();

      expect(onLowChange).toHaveBeenCalledWith(21);
      expect(lowThumb).toHaveAttribute('aria-valuenow', '20');
    });
  });

  describe('defaultValue (uncontrolled)', () => {
    const imports = [NgpRangeSlider, NgpRangeSliderThumb, NgpRangeSliderTrack, NgpRangeSliderRange];

    it('should start from the default low/high and let interaction move a thumb', async () => {
      const { fixture } = await render(
        `<div
          [ngpRangeSliderDefaultLow]="20"
          [ngpRangeSliderDefaultHigh]="80"
          [ngpRangeSliderMin]="0"
          [ngpRangeSliderMax]="100"
          ngpRangeSlider
        >
          <div ngpRangeSliderTrack>
            <div ngpRangeSliderThumb data-testid="low-thumb"></div>
            <div ngpRangeSliderThumb data-testid="high-thumb"></div>
          </div>
        </div>`,
        { imports },
      );
      const lowThumb = screen.getByTestId('low-thumb');
      expect(lowThumb).toHaveAttribute('aria-valuenow', '20');

      lowThumb.focus();
      await userEvent.keyboard('{arrowright}');
      await fixture.whenStable();

      expect(lowThumb).toHaveAttribute('aria-valuenow', '21');
    });

    it('should fall back to the declared defaults when the default bindings are explicitly undefined', async () => {
      await render(
        `<div
          [ngpRangeSliderDefaultLow]="low"
          [ngpRangeSliderDefaultHigh]="high"
          [ngpRangeSliderMin]="0"
          [ngpRangeSliderMax]="100"
          ngpRangeSlider
        >
          <div ngpRangeSliderTrack>
            <div ngpRangeSliderThumb data-testid="low-thumb"></div>
            <div ngpRangeSliderThumb data-testid="high-thumb"></div>
          </div>
        </div>`,
        { imports, componentProperties: { low: undefined, high: undefined } },
      );
      // bound-undefined defaults must resolve to the declared defaults (0 / 100), not NaN
      expect(screen.getByTestId('low-thumb')).toHaveAttribute('aria-valuenow', '0');
      expect(screen.getByTestId('high-thumb')).toHaveAttribute('aria-valuenow', '100');
    });
  });
});
