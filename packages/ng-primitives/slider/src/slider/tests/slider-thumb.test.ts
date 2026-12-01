import { FocusMonitor } from '@angular/cdk/a11y';
import { TestBed } from '@angular/core/testing';
import { fireEvent, render } from '@testing-library/angular';
import { NgpSlider, NgpSliderRange, NgpSliderThumb, NgpSliderTrack } from 'ng-primitives/slider';
import { describe, expect, it, vi } from 'vitest';

describe('NgpSliderThumb', () => {
  function createTemplate(extraProps = ''): string {
    return `
      <div
        ngpSlider
        data-testid="slider"
        [ngpSliderValue]="value"
        [ngpSliderMin]="0"
        [ngpSliderMax]="100"
        ${extraProps}>
        <div ngpSliderTrack data-testid="track"></div>
        <div ngpSliderRange data-testid="range"></div>
        <div
          ngpSliderThumb
          data-testid="thumb"
          (ngpSliderThumbDragStart)="onDragStart()"
          (ngpSliderThumbDragEnd)="onDragEnd()">
        </div>
      </div>
    `;
  }

  it('should emit dragStart when pointer down on thumb', async () => {
    const onDragStart = vi.fn();
    const onDragEnd = vi.fn();

    const { getByTestId } = await render(createTemplate(), {
      imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
      componentProperties: { value: 50, onDragStart, onDragEnd },
    });

    const thumb = getByTestId('thumb');

    fireEvent.pointerDown(thumb);

    expect(onDragStart).toHaveBeenCalledTimes(1);
    expect(onDragEnd).not.toHaveBeenCalled();
  });

  it('should emit dragEnd when pointer up after pointer down', async () => {
    const onDragStart = vi.fn();
    const onDragEnd = vi.fn();

    const { getByTestId } = await render(createTemplate(), {
      imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
      componentProperties: { value: 50, onDragStart, onDragEnd },
    });

    const thumb = getByTestId('thumb');

    fireEvent.pointerDown(thumb);
    expect(onDragStart).toHaveBeenCalledTimes(1);

    fireEvent.pointerUp(document);
    expect(onDragEnd).toHaveBeenCalledTimes(1);
  });

  it('should emit dragEnd when pointer cancel after pointer down', async () => {
    const onDragStart = vi.fn();
    const onDragEnd = vi.fn();

    const { getByTestId } = await render(createTemplate(), {
      imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
      componentProperties: { value: 50, onDragStart, onDragEnd },
    });

    const thumb = getByTestId('thumb');

    fireEvent.pointerDown(thumb);
    expect(onDragStart).toHaveBeenCalledTimes(1);

    fireEvent.pointerCancel(document);
    expect(onDragEnd).toHaveBeenCalledTimes(1);
  });

  it('should not emit dragStart when slider is disabled', async () => {
    const onDragStart = vi.fn();
    const onDragEnd = vi.fn();

    const { getByTestId } = await render(createTemplate(`[ngpSliderDisabled]="true"`), {
      imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
      componentProperties: { value: 50, onDragStart, onDragEnd },
    });

    const thumb = getByTestId('thumb');

    fireEvent.pointerDown(thumb);

    expect(onDragStart).not.toHaveBeenCalled();
    expect(onDragEnd).not.toHaveBeenCalled();
  });

  it('should emit both events during a complete drag operation', async () => {
    const onDragStart = vi.fn();
    const onDragEnd = vi.fn();

    const { getByTestId, fixture } = await render(createTemplate(), {
      imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
      componentProperties: { value: 50, onDragStart, onDragEnd },
    });

    const thumb = getByTestId('thumb');
    const track = getByTestId('track');

    // Mock track dimensions
    vi.spyOn(track, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 100,
      bottom: 20,
      width: 100,
      height: 20,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    fixture.detectChanges();
    await fixture.whenStable();

    // Start drag
    fireEvent.pointerDown(thumb);
    expect(onDragStart).toHaveBeenCalledTimes(1);

    // Move pointer (simulating drag)
    fireEvent.pointerMove(document, { clientX: 75, clientY: 10 });

    // End drag
    fireEvent.pointerUp(document);
    expect(onDragEnd).toHaveBeenCalledTimes(1);

    // Verify each event was called exactly once
    expect(onDragStart).toHaveBeenCalledTimes(1);
    expect(onDragEnd).toHaveBeenCalledTimes(1);
  });

  it('should ignore pointermove from a different pointer during drag', async () => {
    const onDragStart = vi.fn();
    const onDragEnd = vi.fn();

    const { getByTestId, fixture } = await render(createTemplate(), {
      imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
      componentProperties: { value: 50, onDragStart, onDragEnd },
    });

    const thumb = getByTestId('thumb');
    const track = getByTestId('track');

    // Mock track dimensions
    vi.spyOn(track, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 100,
      bottom: 20,
      width: 100,
      height: 20,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    fixture.detectChanges();
    await fixture.whenStable();

    // Start drag with pointer ID 1
    thumb.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1 }),
    );
    expect(onDragStart).toHaveBeenCalledTimes(1);

    // Move with the same pointer ID - should update value
    document.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        clientX: 75,
        clientY: 10,
      }),
    );

    // Move with a different pointer ID - should be ignored
    document.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        cancelable: true,
        pointerId: 2,
        clientX: 25,
        clientY: 10,
      }),
    );

    // End drag with original pointer
    document.dispatchEvent(
      new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 1 }),
    );
    expect(onDragEnd).toHaveBeenCalledTimes(1);
  });

  it('should ignore pointerup from a different pointer during drag', async () => {
    const onDragStart = vi.fn();
    const onDragEnd = vi.fn();

    const { getByTestId } = await render(createTemplate(), {
      imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
      componentProperties: { value: 50, onDragStart, onDragEnd },
    });

    const thumb = getByTestId('thumb');

    // Start drag with pointer ID 1
    thumb.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1 }),
    );
    expect(onDragStart).toHaveBeenCalledTimes(1);

    // Try to end drag with a different pointer ID - should be ignored
    document.dispatchEvent(
      new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 2 }),
    );
    expect(onDragEnd).not.toHaveBeenCalled();

    // End drag with the correct pointer ID
    document.dispatchEvent(
      new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 1 }),
    );
    expect(onDragEnd).toHaveBeenCalledTimes(1);
  });

  it('should ignore pointercancel from a different pointer during drag', async () => {
    const onDragStart = vi.fn();
    const onDragEnd = vi.fn();

    const { getByTestId } = await render(createTemplate(), {
      imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
      componentProperties: { value: 50, onDragStart, onDragEnd },
    });

    const thumb = getByTestId('thumb');

    // Start drag with pointer ID 1
    thumb.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1 }),
    );
    expect(onDragStart).toHaveBeenCalledTimes(1);

    // Try to cancel drag with a different pointer ID - should be ignored
    document.dispatchEvent(
      new PointerEvent('pointercancel', { bubbles: true, cancelable: true, pointerId: 2 }),
    );
    expect(onDragEnd).not.toHaveBeenCalled();

    // Cancel drag with the correct pointer ID
    document.dispatchEvent(
      new PointerEvent('pointercancel', { bubbles: true, cancelable: true, pointerId: 1 }),
    );
    expect(onDragEnd).toHaveBeenCalledTimes(1);
  });

  it('should focus the thumb with mouse origin on pointerdown', async () => {
    const { getByTestId } = await render(createTemplate(), {
      imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
      componentProperties: { value: 50, onDragStart: vi.fn(), onDragEnd: vi.fn() },
    });

    const focusMonitor = TestBed.inject(FocusMonitor);
    const focusViaSpy = vi.spyOn(focusMonitor, 'focusVia');

    const thumb = getByTestId('thumb');

    thumb.dispatchEvent(
      new MouseEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
      }),
    );

    expect(focusViaSpy).toHaveBeenCalledWith(
      expect.objectContaining({ nativeElement: thumb }),
      'mouse',
      { preventScroll: true },
    );

    // Clean up drag
    document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
  });

  it('should focus the thumb with touch origin on touch pointerdown', async () => {
    const { getByTestId } = await render(createTemplate(), {
      imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
      componentProperties: { value: 50, onDragStart: vi.fn(), onDragEnd: vi.fn() },
    });

    const focusMonitor = TestBed.inject(FocusMonitor);
    const focusViaSpy = vi.spyOn(focusMonitor, 'focusVia');

    const thumb = getByTestId('thumb');

    thumb.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
        pointerType: 'touch',
      }),
    );

    expect(focusViaSpy).toHaveBeenCalledWith(
      expect.objectContaining({ nativeElement: thumb }),
      'touch',
      { preventScroll: true },
    );

    // Clean up drag
    document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
  });

  it('should not focus the thumb on pointerdown when disabled', async () => {
    const { getByTestId } = await render(createTemplate(`[ngpSliderDisabled]="true"`), {
      imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
      componentProperties: { value: 50, onDragStart: vi.fn(), onDragEnd: vi.fn() },
    });

    const focusMonitor = TestBed.inject(FocusMonitor);
    const focusViaSpy = vi.spyOn(focusMonitor, 'focusVia');

    const thumb = getByTestId('thumb');

    thumb.dispatchEvent(
      new MouseEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
      }),
    );

    expect(focusViaSpy).not.toHaveBeenCalled();
  });

  it('should set the value from the left edge of the track when dragging in LTR', async () => {
    const valueChange = vi.fn();

    const { getByTestId, fixture } = await render(
      createTemplate(`(ngpSliderValueChange)="valueChange($event)"`),
      {
        imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
        componentProperties: { value: 50, valueChange, onDragStart: vi.fn(), onDragEnd: vi.fn() },
      },
    );

    const thumb = getByTestId('thumb');
    const track = getByTestId('track');

    // Mock track dimensions
    vi.spyOn(track, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 100,
      bottom: 20,
      width: 100,
      height: 20,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    fixture.detectChanges();
    await fixture.whenStable();

    // Drag to 75% from the left edge
    fireEvent.pointerDown(thumb);
    fireEvent.pointerMove(document, { clientX: 75, clientY: 10 });
    fireEvent.pointerUp(document);

    expect(valueChange).toHaveBeenCalledWith(75);
  });

  it('should set the value from the right edge of the track when dragging in RTL', async () => {
    const valueChange = vi.fn();

    const { getByTestId, fixture } = await render(
      createTemplate(`dir="rtl" (ngpSliderValueChange)="valueChange($event)"`),
      {
        imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
        componentProperties: { value: 50, valueChange, onDragStart: vi.fn(), onDragEnd: vi.fn() },
      },
    );

    const thumb = getByTestId('thumb');
    const track = getByTestId('track');

    // Mock track dimensions
    vi.spyOn(track, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 100,
      bottom: 20,
      width: 100,
      height: 20,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    fixture.detectChanges();
    await fixture.whenStable();

    // Drag to 75% from the left edge, which is 25% from the right edge (min side in RTL)
    fireEvent.pointerDown(thumb);
    fireEvent.pointerMove(document, { clientX: 75, clientY: 10 });
    fireEvent.pointerUp(document);

    expect(valueChange).toHaveBeenCalledWith(25);
  });

  describe('thumb direction differs from the track direction', () => {
    // renders a range slider where the slider (and therefore its track) are RTL, but the thumbs are LTR
    async function renderMixedDirections() {
      const valueChange = vi.fn();

      const { getByTestId, fixture } = await render(
        createTemplate(`dir="rtl" (ngpSliderValueChange)="valueChange($event)"`),
        {
          imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
          componentProperties: {
            value: 50,
            valueChange,
            onDragStart: vi.fn(),
            onDragEnd: vi.fn(),
          },
        },
      );

      const thumb = getByTestId('thumb');
      const track = getByTestId('track');
      thumb.setAttribute('dir', 'ltr');

      vi.spyOn(track, 'getBoundingClientRect').mockReturnValue({
        left: 20,
        top: 0,
        right: 120,
        bottom: 20,
        width: 100,
        height: 20,
        x: 20,
        y: 0,
        toJSON: () => ({}),
      });

      fixture.detectChanges();
      await fixture.whenStable();

      return { thumb, track, valueChange };
    }

    it('should map a track click using the direction of the thumb', async () => {
      const { track, valueChange } = await renderMixedDirections();

      fireEvent.pointerDown(track, { clientX: 95, clientY: 10 });

      // LTR thumb: x=95 on a track from 20 to 120 is 75%
      expect(valueChange).toHaveBeenCalledWith(75);
    });

    it('should map a thumb drag using the direction of the thumb', async () => {
      const { thumb, valueChange } = await renderMixedDirections();

      fireEvent.pointerDown(thumb);
      fireEvent.pointerMove(document, { clientX: 95, clientY: 10 });
      fireEvent.pointerUp(document);

      // LTR thumb: x=95 on a track from 20 to 120 is 75%
      expect(valueChange).toHaveBeenCalledWith(75);
    });
  });
});
