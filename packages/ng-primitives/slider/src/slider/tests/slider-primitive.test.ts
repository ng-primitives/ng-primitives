import { FocusMonitor } from '@angular/cdk/a11y';
import { TestBed } from '@angular/core/testing';
import { fireEvent, render } from '@testing-library/angular';
import { NgpSlider, NgpSliderRange, NgpSliderThumb, NgpSliderTrack } from 'ng-primitives/slider';
import { describe, expect, it, vi } from 'vitest';

describe('NgpSlider', () => {
  function createTemplate(extraProps = ''): string {
    return `
      <div
        ngpSlider
        data-testid="slider"
        (ngpSliderValueChange)="valueChange($event)"
        ${extraProps}>
        <div ngpSliderTrack data-testid="track"></div>
        <div ngpSliderRange data-testid="range"></div>
        <div ngpSliderThumb data-testid="thumb"></div>
      </div>
    `;
  }

  it('should render with generated id and orientation', async () => {
    const { getByTestId } = await render(createTemplate(), {
      imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
      componentProperties: { valueChange: vi.fn() },
    });

    const slider = getByTestId('slider');
    expect(slider.id).toMatch(/^ngp-slider/);
    expect(slider).toHaveAttribute('data-orientation', 'horizontal');
  });

  it('should respect disabled state (attributes and interactions)', async () => {
    const valueChange = vi.fn();
    const { getByTestId, rerender, fixture } = await render(
      createTemplate(`[ngpSliderDisabled]="disabled"`),
      {
        imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
        componentProperties: { disabled: true, valueChange },
      },
    );

    const slider = getByTestId('slider');
    const thumb = getByTestId('thumb');

    expect(slider).toHaveAttribute('data-disabled', '');
    expect(thumb).toHaveAttribute('data-disabled', '');
    expect(thumb).toHaveAttribute('tabindex', '-1');

    fireEvent.pointerDown(getByTestId('track'));
    expect(valueChange).not.toHaveBeenCalled();

    await rerender({ componentProperties: { disabled: false, valueChange } });
    fixture.detectChanges();
    expect(thumb).toHaveAttribute('tabindex', '0');
  });

  it('should adjust value with keyboard on thumb', async () => {
    const valueChange = vi.fn();
    const { getByTestId } = await render(
      createTemplate(`[ngpSliderDefaultValue]="value" [ngpSliderMin]="0" [ngpSliderMax]="10"`),
      {
        imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
        componentProperties: { value: 5, valueChange },
      },
    );

    const thumb = getByTestId('thumb');

    fireEvent.keyDown(thumb, { key: 'ArrowRight' });
    expect(valueChange).toHaveBeenCalledWith(6);
    expect(thumb).toHaveAttribute('aria-valuenow', '6');
  });

  describe('keyboard navigation (RTL)', () => {
    const imports = [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb];

    async function renderRtl(value = 50) {
      const valueChange = vi.fn();
      const view = await render(
        createTemplate(
          `dir="rtl" [ngpSliderValue]="value" [ngpSliderMin]="0" [ngpSliderMax]="100" [ngpSliderStep]="10"`,
        ),
        { imports, componentProperties: { value, valueChange } },
      );
      return { valueChange, thumb: view.getByTestId('thumb') };
    }

    it('should increase the value on ArrowLeft in RTL', async () => {
      const { thumb, valueChange } = await renderRtl(50);
      fireEvent.keyDown(thumb, { key: 'ArrowLeft' });
      expect(valueChange).toHaveBeenCalledWith(60);
    });

    it('should decrease the value on ArrowRight in RTL', async () => {
      const { thumb, valueChange } = await renderRtl(50);
      fireEvent.keyDown(thumb, { key: 'ArrowRight' });
      expect(valueChange).toHaveBeenCalledWith(40);
    });

    it('should increase the value on ArrowUp regardless of RTL', async () => {
      const { thumb, valueChange } = await renderRtl(50);
      fireEvent.keyDown(thumb, { key: 'ArrowUp' });
      expect(valueChange).toHaveBeenCalledWith(60);
    });

    it('should decrease the value on ArrowDown regardless of RTL', async () => {
      const { thumb, valueChange } = await renderRtl(50);
      fireEvent.keyDown(thumb, { key: 'ArrowDown' });
      expect(valueChange).toHaveBeenCalledWith(40);
    });

    it('should move to the minimum on Home regardless of RTL', async () => {
      const { thumb, valueChange } = await renderRtl(50);
      fireEvent.keyDown(thumb, { key: 'Home' });
      expect(valueChange).toHaveBeenCalledWith(0);
    });

    it('should move to the maximum on End regardless of RTL', async () => {
      const { thumb, valueChange } = await renderRtl(50);
      fireEvent.keyDown(thumb, { key: 'End' });
      expect(valueChange).toHaveBeenCalledWith(100);
    });
  });

  it('should render vertical orientation styles', async () => {
    const { getByTestId } = await render(
      createTemplate(`[ngpSliderOrientation]="'vertical'" [ngpSliderValue]="25"`),
      {
        imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
        componentProperties: { valueChange: vi.fn() },
      },
    );

    await Promise.resolve();

    const slider = getByTestId('slider');
    const range = getByTestId('range');
    const thumb = getByTestId('thumb');

    expect(slider).toHaveAttribute('data-orientation', 'vertical');
    expect(range.style.height).toBe('25%');
    expect(thumb.style.getPropertyValue('inset-block-start')).toBeDefined();
  });

  it('should invert thumb position for vertical orientation (higher value = lower inset)', async () => {
    const { getByTestId } = await render(
      createTemplate(
        `[ngpSliderOrientation]="'vertical'" [ngpSliderValue]="75" [ngpSliderMin]="0" [ngpSliderMax]="100"`,
      ),
      {
        imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
        componentProperties: { valueChange: vi.fn() },
      },
    );

    await Promise.resolve();

    const thumb = getByTestId('thumb');
    // 75% value should have 25% inset-block-start (100 - 75 = 25)
    expect(thumb.style.getPropertyValue('inset-block-start')).toBe('25%');
  });

  it('should position thumb at top (0% inset) for max value in vertical orientation', async () => {
    const { getByTestId } = await render(
      createTemplate(
        `[ngpSliderOrientation]="'vertical'" [ngpSliderValue]="100" [ngpSliderMin]="0" [ngpSliderMax]="100"`,
      ),
      {
        imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
        componentProperties: { valueChange: vi.fn() },
      },
    );

    await Promise.resolve();

    const thumb = getByTestId('thumb');
    expect(thumb.style.getPropertyValue('inset-block-start')).toBe('0%');
  });

  it('should position thumb at bottom (100% inset) for min value in vertical orientation', async () => {
    const { getByTestId } = await render(
      createTemplate(
        `[ngpSliderOrientation]="'vertical'" [ngpSliderValue]="0" [ngpSliderMin]="0" [ngpSliderMax]="100"`,
      ),
      {
        imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
        componentProperties: { valueChange: vi.fn() },
      },
    );

    await Promise.resolve();

    const thumb = getByTestId('thumb');
    expect(thumb.style.getPropertyValue('inset-block-start')).toBe('100%');
  });

  it('should anchor range at bottom with inset-block-end and correct height for vertical orientation', async () => {
    const { getByTestId } = await render(
      createTemplate(`[ngpSliderOrientation]="'vertical'" [ngpSliderValue]="50"`),
      {
        imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
        componentProperties: { valueChange: vi.fn() },
      },
    );

    await Promise.resolve();

    const range = getByTestId('range');
    expect(range.style.getPropertyValue('inset-block-end')).toBe('0%');
    expect(range.style.height).toBe('50%');
  });

  it('should set higher value when clicking near top of vertical track', async () => {
    const valueChange = vi.fn();
    const { getByTestId, fixture } = await render(
      createTemplate(
        `[ngpSliderOrientation]="'vertical'" [ngpSliderValue]="50" [ngpSliderMin]="0" [ngpSliderMax]="100"`,
      ),
      {
        imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
        componentProperties: { value: 50, valueChange },
      },
    );

    const track = getByTestId('track');

    // Mock getBoundingClientRect for vertical track
    vi.spyOn(track, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 20,
      bottom: 100,
      width: 20,
      height: 100,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    fixture.detectChanges();
    await fixture.whenStable();

    // Click near the top (y=10 out of 100 height = 10% from top = 90% value)
    const pointerEvent = new MouseEvent('pointerdown', {
      bubbles: true,
      cancelable: true,
      clientX: 10,
      clientY: 10,
    });
    track.dispatchEvent(pointerEvent);

    expect(valueChange).toHaveBeenCalledWith(90);
  });

  it('should set lower value when clicking near bottom of vertical track', async () => {
    const valueChange = vi.fn();
    const { getByTestId, fixture } = await render(
      createTemplate(
        `[ngpSliderOrientation]="'vertical'" [ngpSliderValue]="50" [ngpSliderMin]="0" [ngpSliderMax]="100"`,
      ),
      {
        imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
        componentProperties: { value: 50, valueChange },
      },
    );

    const track = getByTestId('track');

    // Mock getBoundingClientRect for vertical track
    vi.spyOn(track, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 20,
      bottom: 100,
      width: 20,
      height: 100,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    fixture.detectChanges();
    await fixture.whenStable();

    // Click near the bottom (y=90 out of 100 height = 90% from top = 10% value)
    const pointerEvent = new MouseEvent('pointerdown', {
      bubbles: true,
      cancelable: true,
      clientX: 10,
      clientY: 90,
    });
    track.dispatchEvent(pointerEvent);

    expect(valueChange).toHaveBeenCalledWith(10);
  });

  it('should respect step value when adjusting with keyboard', async () => {
    const valueChange = vi.fn();
    const { getByTestId } = await render(
      createTemplate(
        `[ngpSliderDefaultValue]="value" [ngpSliderMin]="0" [ngpSliderMax]="10" [ngpSliderStep]="2"`,
      ),
      {
        imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
        componentProperties: { value: 4, valueChange },
      },
    );

    const thumb = getByTestId('thumb');

    fireEvent.keyDown(thumb, { key: 'ArrowRight' });
    expect(valueChange).toHaveBeenCalledWith(6);
    expect(thumb).toHaveAttribute('aria-valuenow', '6');

    fireEvent.keyDown(thumb, { key: 'ArrowLeft' });
    expect(valueChange).toHaveBeenCalledWith(4);
    expect(thumb).toHaveAttribute('aria-valuenow', '4');
  });

  it('should focus the thumb with mouse origin when clicking the track', async () => {
    const valueChange = vi.fn();
    const { getByTestId, fixture } = await render(
      createTemplate(`[ngpSliderValue]="value" [ngpSliderMin]="0" [ngpSliderMax]="100"`),
      {
        imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
        componentProperties: { value: 50, valueChange },
      },
    );

    const focusMonitor = TestBed.inject(FocusMonitor);
    const focusViaSpy = vi.spyOn(focusMonitor, 'focusVia');

    const track = getByTestId('track');
    const thumbEl = getByTestId('thumb');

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

    // Click the track
    const pointerEvent = new MouseEvent('pointerdown', {
      bubbles: true,
      cancelable: true,
      clientX: 30,
      clientY: 10,
    });
    track.dispatchEvent(pointerEvent);

    expect(focusViaSpy).toHaveBeenCalledWith(
      expect.objectContaining({ nativeElement: thumbEl }),
      'mouse',
      { preventScroll: true },
    );
  });

  it('should use touch focus origin when track is tapped', async () => {
    const valueChange = vi.fn();
    const { getByTestId, fixture } = await render(
      createTemplate(`[ngpSliderValue]="value" [ngpSliderMin]="0" [ngpSliderMax]="100"`),
      {
        imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
        componentProperties: { value: 50, valueChange },
      },
    );

    const focusMonitor = TestBed.inject(FocusMonitor);
    const focusViaSpy = vi.spyOn(focusMonitor, 'focusVia');

    const track = getByTestId('track');
    const thumbEl = getByTestId('thumb');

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

    track.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
        clientX: 30,
        clientY: 10,
        pointerType: 'touch',
      }),
    );

    expect(focusViaSpy).toHaveBeenCalledWith(
      expect.objectContaining({ nativeElement: thumbEl }),
      'touch',
      { preventScroll: true },
    );
  });

  it('should allow arrow key interaction after clicking the track', async () => {
    const valueChange = vi.fn();
    const { getByTestId, fixture } = await render(
      createTemplate(
        `[ngpSliderDefaultValue]="value" [ngpSliderMin]="0" [ngpSliderMax]="100" [ngpSliderStep]="1"`,
      ),
      {
        imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
        componentProperties: { value: 50, valueChange },
      },
    );

    const track = getByTestId('track');
    const thumbEl = getByTestId('thumb');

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

    // Click the track at 30%
    track.dispatchEvent(
      new MouseEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
        clientX: 30,
        clientY: 10,
      }),
    );

    fixture.detectChanges();

    // Verify focus landed on the thumb
    expect(document.activeElement).toBe(thumbEl);

    // Press ArrowRight — should increase value by 1
    thumbEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));

    fixture.detectChanges();

    expect(thumbEl).toHaveAttribute('aria-valuenow', '31');
  });

  it('should prevent mousedown default to preserve thumb focus after track click', async () => {
    const valueChange = vi.fn();
    const { getByTestId, fixture } = await render(
      createTemplate(`[ngpSliderValue]="value" [ngpSliderMin]="0" [ngpSliderMax]="100"`),
      {
        imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
        componentProperties: { value: 50, valueChange },
      },
    );

    const track = getByTestId('track');

    fixture.detectChanges();
    await fixture.whenStable();

    // In real browsers, mousedown fires after pointerdown and its default
    // action steals focus from the thumb. The track must prevent it.
    const mousedownEvent = new MouseEvent('mousedown', {
      bubbles: true,
      cancelable: true,
    });
    track.dispatchEvent(mousedownEvent);

    expect(mousedownEvent.defaultPrevented).toBe(true);
  });

  it('should not focus the thumb when clicking the track while disabled', async () => {
    const valueChange = vi.fn();
    const { getByTestId, fixture } = await render(
      createTemplate(
        `[ngpSliderValue]="value" [ngpSliderMin]="0" [ngpSliderMax]="100" [ngpSliderDisabled]="true"`,
      ),
      {
        imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
        componentProperties: { value: 50, valueChange },
      },
    );

    const focusMonitor = TestBed.inject(FocusMonitor);
    const focusViaSpy = vi.spyOn(focusMonitor, 'focusVia');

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

    const pointerEvent = new MouseEvent('pointerdown', {
      bubbles: true,
      cancelable: true,
      clientX: 30,
      clientY: 10,
    });
    track.dispatchEvent(pointerEvent);

    expect(focusViaSpy).not.toHaveBeenCalled();
  });

  it('should respect step value when setting value via pointer', async () => {
    const valueChange = vi.fn();
    const { getByTestId, fixture } = await render(
      createTemplate(
        `[ngpSliderValue]="value" [ngpSliderMin]="0" [ngpSliderMax]="100" [ngpSliderStep]="10"`,
      ),
      {
        imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
        componentProperties: { value: 50, valueChange },
      },
    );

    const track = getByTestId('track');

    // Mock getBoundingClientRect to return realistic dimensions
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

    // Wait for change detection to complete
    fixture.detectChanges();
    await fixture.whenStable();

    // Create and dispatch a MouseEvent at 73% of the track (should snap to 70)
    const pointerEvent = new MouseEvent('pointerdown', {
      bubbles: true,
      cancelable: true,
      clientX: 73,
      clientY: 10,
    });
    track.dispatchEvent(pointerEvent);

    expect(valueChange).toHaveBeenCalledWith(70);
  });

  it('should respect step value when setting value via pointer in RTL', async () => {
    const valueChange = vi.fn();
    const { getByTestId, fixture } = await render(
      createTemplate(
        `dir="rtl" [ngpSliderValue]="value" [ngpSliderMin]="0" [ngpSliderMax]="100" [ngpSliderStep]="10"`,
      ),
      {
        imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
        componentProperties: { value: 50, valueChange },
      },
    );

    const track = getByTestId('track');

    // Mock getBoundingClientRect to return realistic dimensions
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

    // Wait for change detection to complete
    fixture.detectChanges();
    await fixture.whenStable();

    // Create and dispatch a MouseEvent at 73% from the left, which is 27% from the right edge (min side in RTL, should snap to 30)
    const pointerEvent = new MouseEvent('pointerdown', {
      bubbles: true,
      cancelable: true,
      clientX: 73,
      clientY: 10,
    });
    track.dispatchEvent(pointerEvent);

    expect(valueChange).toHaveBeenCalledWith(30);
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

    async function setup(extraProps = '') {
      const valueChange = vi.fn();
      const { getByTestId, fixture } = await render(
        createTemplate(`[ngpSliderMin]="0" [ngpSliderMax]="100" ${extraProps}`),
        {
          imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
          componentProperties: { valueChange },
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
      fixture.detectChanges();
      await fixture.whenStable();
      return { track, thumb: getByTestId('thumb'), valueChange, fixture };
    }

    it('should jump to the press position and follow the pointer while held', async () => {
      const { track, thumb, valueChange, fixture } = await setup();

      track.dispatchEvent(pointer('pointerdown', 30));
      expect(valueChange).toHaveBeenLastCalledWith(30);

      document.dispatchEvent(pointer('pointermove', 60));
      expect(valueChange).toHaveBeenLastCalledWith(60);
      fixture.detectChanges();
      expect(thumb).toHaveAttribute('aria-valuenow', '60');

      document.dispatchEvent(pointer('pointerup', 60));
    });

    it('should jump to the press position and follow the pointer while held in RTL', async () => {
      const { track, valueChange } = await setup('dir="rtl"');

      track.dispatchEvent(pointer('pointerdown', 30));
      expect(valueChange).toHaveBeenLastCalledWith(70);

      document.dispatchEvent(pointer('pointermove', 60));
      expect(valueChange).toHaveBeenLastCalledWith(40);

      document.dispatchEvent(pointer('pointerup', 60));
    });

    it('should stop following the pointer after pointerup', async () => {
      const { track, valueChange } = await setup();

      track.dispatchEvent(pointer('pointerdown', 30));
      document.dispatchEvent(pointer('pointerup', 30));
      document.dispatchEvent(pointer('pointermove', 90));

      expect(valueChange).toHaveBeenLastCalledWith(30);
    });

    it('should stop following the pointer after pointercancel', async () => {
      const { track, valueChange } = await setup();

      track.dispatchEvent(pointer('pointerdown', 30));
      document.dispatchEvent(pointer('pointercancel', 30));
      document.dispatchEvent(pointer('pointermove', 90));

      expect(valueChange).toHaveBeenLastCalledWith(30);
    });

    it('should ignore moves from a different pointer', async () => {
      const { track, valueChange } = await setup();

      track.dispatchEvent(pointer('pointerdown', 30, 1));
      document.dispatchEvent(pointer('pointermove', 90, 2));
      expect(valueChange).toHaveBeenLastCalledWith(30);

      document.dispatchEvent(pointer('pointerup', 30, 1));
    });

    it('should clamp to the track bounds while dragging', async () => {
      const { track, valueChange } = await setup();

      track.dispatchEvent(pointer('pointerdown', 30));
      document.dispatchEvent(pointer('pointermove', 150));
      expect(valueChange).toHaveBeenLastCalledWith(100);

      document.dispatchEvent(pointer('pointerup', 150));
    });

    it('should ignore presses from a non-primary mouse button', async () => {
      const { track, valueChange } = await setup();

      track.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          clientX: 30,
          clientY: 10,
          pointerId: 1,
          button: 2,
        }),
      );
      document.dispatchEvent(pointer('pointermove', 60));

      expect(valueChange).not.toHaveBeenCalled();
      document.dispatchEvent(pointer('pointerup', 60));
    });

    it('should not drag when disabled', async () => {
      const { track, valueChange } = await setup('[ngpSliderDisabled]="true"');

      track.dispatchEvent(pointer('pointerdown', 30));
      document.dispatchEvent(pointer('pointermove', 60));

      expect(valueChange).not.toHaveBeenCalled();
    });
  });

  describe('controlled mode (no round-trip)', () => {
    it('should emit valueChange but not update the DOM when the parent does not update the binding', async () => {
      const valueChange = vi.fn();
      const { getByTestId } = await render(
        createTemplate(`[ngpSliderValue]="value" [ngpSliderMin]="0" [ngpSliderMax]="10"`),
        {
          imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
          componentProperties: { value: 5, valueChange },
        },
      );
      const thumb = getByTestId('thumb');

      fireEvent.keyDown(thumb, { key: 'ArrowRight' });

      expect(valueChange).toHaveBeenCalledWith(6);
      expect(thumb).toHaveAttribute('aria-valuenow', '5');
    });
  });

  describe('two-way binding', () => {
    it('should round-trip a two-way binding and move the thumb on interaction', async () => {
      const { getByTestId } = await render(
        `<div ngpSlider [(ngpSliderValue)]="value" [ngpSliderMin]="0" [ngpSliderMax]="10" data-testid="slider">
          <div ngpSliderTrack></div>
          <div ngpSliderThumb data-testid="thumb"></div>
        </div>`,
        {
          imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
          componentProperties: { value: 5 },
        },
      );
      const thumb = getByTestId('thumb');
      expect(thumb).toHaveAttribute('aria-valuenow', '5');

      fireEvent.keyDown(thumb, { key: 'ArrowRight' });
      expect(thumb).toHaveAttribute('aria-valuenow', '6');

      fireEvent.keyDown(thumb, { key: 'ArrowLeft' });
      expect(thumb).toHaveAttribute('aria-valuenow', '5');
    });
  });

  describe('defaultValue (uncontrolled)', () => {
    it('should start from the default value and let interaction override it', async () => {
      const { getByTestId } = await render(
        createTemplate(`[ngpSliderDefaultValue]="5" [ngpSliderMin]="0" [ngpSliderMax]="10"`),
        {
          imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
          componentProperties: { valueChange: vi.fn() },
        },
      );
      const thumb = getByTestId('thumb');
      expect(thumb).toHaveAttribute('aria-valuenow', '5');

      fireEvent.keyDown(thumb, { key: 'ArrowRight' });
      expect(thumb).toHaveAttribute('aria-valuenow', '6');
    });

    it('should prefer a controlled value over the default value', async () => {
      const { getByTestId } = await render(
        createTemplate(
          `[ngpSliderValue]="3" [ngpSliderDefaultValue]="8" [ngpSliderMin]="0" [ngpSliderMax]="10"`,
        ),
        {
          imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
          componentProperties: { valueChange: vi.fn() },
        },
      );
      expect(getByTestId('thumb')).toHaveAttribute('aria-valuenow', '3');
    });

    it('should stay uncontrolled when the value binding is explicitly undefined', async () => {
      const { getByTestId } = await render(
        createTemplate(
          `[ngpSliderValue]="value" [ngpSliderDefaultValue]="5" [ngpSliderMin]="0" [ngpSliderMax]="10"`,
        ),
        {
          imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
          componentProperties: { value: undefined, valueChange: vi.fn() },
        },
      );
      const thumb = getByTestId('thumb');
      // an explicit `undefined` must not coerce to NaN — it stays uncontrolled at the default
      expect(thumb).toHaveAttribute('aria-valuenow', '5');

      fireEvent.keyDown(thumb, { key: 'ArrowRight' });
      expect(thumb).toHaveAttribute('aria-valuenow', '6');
    });

    it('should fall back to the declared default when defaultValue is explicitly undefined', async () => {
      const { getByTestId } = await render(
        createTemplate(`[ngpSliderDefaultValue]="value" [ngpSliderMin]="0" [ngpSliderMax]="10"`),
        {
          imports: [NgpSlider, NgpSliderTrack, NgpSliderRange, NgpSliderThumb],
          componentProperties: { value: undefined, valueChange: vi.fn() },
        },
      );
      // a bound-undefined default must resolve to the declared default (0), not NaN
      expect(getByTestId('thumb')).toHaveAttribute('aria-valuenow', '0');
    });
  });
});
