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

  it('should emit dragStart before the value jumps to a track press', async () => {
    const events: string[] = [];
    const { getByTestId } = await render(
      createTemplate(`(ngpSliderValueChange)="onValueChange()"`),
      {
        imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
        componentProperties: {
          value: 50,
          onDragStart: () => events.push('dragStart'),
          onDragEnd: () => events.push('dragEnd'),
          onValueChange: () => events.push('valueChange'),
        },
      },
    );
    const track = getByTestId('track');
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

    const press = { bubbles: true, cancelable: true, clientX: 30, clientY: 10, pointerId: 1 };
    track.dispatchEvent(new PointerEvent('pointerdown', press));
    document.dispatchEvent(new PointerEvent('pointerup', press));

    expect(events).toEqual(['dragStart', 'valueChange', 'dragEnd']);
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

  describe('when dragging from the track', () => {
    async function setup() {
      const onDragStart = vi.fn();
      const onDragEnd = vi.fn();
      const { getByTestId, fixture } = await render(createTemplate(), {
        imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
        componentProperties: { value: 50, onDragStart, onDragEnd },
      });
      const track = getByTestId('track');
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
      return { track, onDragStart, onDragEnd };
    }

    function pointer(type: string, pointerId = 1): PointerEvent {
      return new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        clientX: 30,
        clientY: 10,
        pointerId,
      });
    }

    it('should emit dragStart on the thumb when the track is pressed', async () => {
      const { track, onDragStart, onDragEnd } = await setup();

      track.dispatchEvent(pointer('pointerdown'));

      expect(onDragStart).toHaveBeenCalledTimes(1);
      expect(onDragEnd).not.toHaveBeenCalled();

      document.dispatchEvent(pointer('pointerup'));
    });

    it('should emit dragEnd on the thumb when the pointer is released', async () => {
      const { track, onDragEnd } = await setup();

      track.dispatchEvent(pointer('pointerdown'));
      document.dispatchEvent(pointer('pointerup'));

      expect(onDragEnd).toHaveBeenCalledTimes(1);
    });

    it('should emit dragEnd on the thumb when the pointer is cancelled', async () => {
      const { track, onDragEnd } = await setup();

      track.dispatchEvent(pointer('pointerdown'));
      document.dispatchEvent(pointer('pointercancel'));

      expect(onDragEnd).toHaveBeenCalledTimes(1);
    });
  });

  describe('grab offset', () => {
    it('should keep the point where the thumb was grabbed under the pointer', async () => {
      const valueChange = vi.fn();
      const { getByTestId, fixture } = await render(
        createTemplate('(ngpSliderValueChange)="valueChange($event)"'),
        {
          imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
          componentProperties: { value: 50, onDragStart: vi.fn(), onDragEnd: vi.fn(), valueChange },
        },
      );
      const track = getByTestId('track');
      const thumb = getByTestId('thumb');
      vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(
        DOMRect.fromRect({ x: 0, y: 0, width: 100, height: 20 }),
      );
      // thumb centred on the value (50)
      vi.spyOn(thumb, 'getBoundingClientRect').mockReturnValue(
        DOMRect.fromRect({ x: 45, y: 0, width: 10, height: 20 }),
      );
      fixture.detectChanges();
      await fixture.whenStable();

      // grab 5px right of centre, then move 10px right
      thumb.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          clientX: 55,
          pointerId: 1,
        }),
      );
      expect(valueChange).not.toHaveBeenCalled();

      document.dispatchEvent(
        new PointerEvent('pointermove', {
          bubbles: true,
          cancelable: true,
          clientX: 65,
          pointerId: 1,
        }),
      );
      expect(valueChange).toHaveBeenLastCalledWith(60);

      document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }));
    });

    it('should use the grab offset vertically', async () => {
      const valueChange = vi.fn();
      const { getByTestId, fixture } = await render(
        createTemplate(
          'ngpSliderOrientation="vertical" (ngpSliderValueChange)="valueChange($event)"',
        ),
        {
          imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
          componentProperties: { value: 50, onDragStart: vi.fn(), onDragEnd: vi.fn(), valueChange },
        },
      );
      const track = getByTestId('track');
      const thumb = getByTestId('thumb');
      vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(
        DOMRect.fromRect({ x: 0, y: 0, width: 20, height: 100 }),
      );
      vi.spyOn(thumb, 'getBoundingClientRect').mockReturnValue(
        DOMRect.fromRect({ x: 0, y: 45, width: 20, height: 10 }),
      );
      fixture.detectChanges();
      await fixture.whenStable();

      // grab 5px below centre, then move 10px up (towards max)
      thumb.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          clientY: 55,
          pointerId: 1,
        }),
      );
      document.dispatchEvent(
        new PointerEvent('pointermove', {
          bubbles: true,
          cancelable: true,
          clientY: 45,
          pointerId: 1,
        }),
      );
      expect(valueChange).toHaveBeenLastCalledWith(60);

      document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }));
    });

    it('should use the grab offset in RTL', async () => {
      const valueChange = vi.fn();
      const { getByTestId, fixture } = await render(
        createTemplate('dir="rtl" (ngpSliderValueChange)="valueChange($event)"'),
        {
          imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
          componentProperties: { value: 50, onDragStart: vi.fn(), onDragEnd: vi.fn(), valueChange },
        },
      );
      const track = getByTestId('track');
      const thumb = getByTestId('thumb');
      vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(
        DOMRect.fromRect({ x: 0, y: 0, width: 100, height: 20 }),
      );
      // thumb centred on the value (50)
      vi.spyOn(thumb, 'getBoundingClientRect').mockReturnValue(
        DOMRect.fromRect({ x: 45, y: 0, width: 10, height: 20 }),
      );
      fixture.detectChanges();
      await fixture.whenStable();

      // grab 5px right of centre, then move 10px right (towards min in RTL)
      thumb.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          clientX: 55,
          pointerId: 1,
        }),
      );
      document.dispatchEvent(
        new PointerEvent('pointermove', {
          bubbles: true,
          cancelable: true,
          clientX: 65,
          pointerId: 1,
        }),
      );
      expect(valueChange).toHaveBeenLastCalledWith(40);

      document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }));
    });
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

    // Mock the thumb as centred on the value (50)
    vi.spyOn(thumb, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({ x: 45, y: 0, width: 10, height: 20 }),
    );

    fixture.detectChanges();
    await fixture.whenStable();

    // Grab the thumb at its centre and drag to 75% from the left edge
    fireEvent.pointerDown(thumb, { clientX: 50, clientY: 10 });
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

    // Mock the thumb as centred on the value (50)
    vi.spyOn(thumb, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({ x: 45, y: 0, width: 10, height: 20 }),
    );

    fixture.detectChanges();
    await fixture.whenStable();

    // Grab the thumb at its centre and drag to 75% from the left edge,
    // which is 25% from the right edge (min side in RTL)
    fireEvent.pointerDown(thumb, { clientX: 50, clientY: 10 });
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

      // Mock the thumb as on the value (50) of the track from 20 to 120
      vi.spyOn(thumb, 'getBoundingClientRect').mockReturnValue(
        DOMRect.fromRect({ x: 65, y: 0, width: 10, height: 20 }),
      );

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

      fireEvent.pointerDown(thumb, { clientX: 70, clientY: 10 });
      fireEvent.pointerMove(document, { clientX: 95, clientY: 10 });
      fireEvent.pointerUp(document);

      // LTR thumb: x=95 on a track from 20 to 120 is 75%
      expect(valueChange).toHaveBeenCalledWith(75);
    });
  });
});
