import {
  Directive,
  inject,
  Injector,
  OnDestroy,
  signal,
  TemplateRef,
  ViewContainerRef,
} from '@angular/core';
import { createOverlay, NgpOverlay, NgpOverlayConfig } from 'ng-primitives/portal';
import { injectComboboxState } from '../combobox/combobox-state';

@Directive({
  selector: '[ngpComboboxPortal]',
  exportAs: 'ngpComboboxPortal',
})
export class NgpComboboxPortal implements OnDestroy {
  /** Access the combobox state. */
  private readonly state = injectComboboxState();
  /** Access the view container reference. */
  private readonly viewContainerRef = inject(ViewContainerRef);

  /** Access the template reference. */
  // the portal renders its own template, which never changes
  private readonly templateRef = signal(inject(TemplateRef));

  /** Access the injector. */
  private readonly injector = inject(Injector);

  /**
   * The overlay that manages the popover
   * @internal
   */
  readonly overlay = signal<NgpOverlay<void> | null>(null);

  constructor() {
    this.state().registerPortal(this);
  }

  /** Cleanup the portal. */
  ngOnDestroy(): void {
    this.overlay()?.destroy();
  }

  /**
   * Whether `show()` would be accepted now, e.g. not from a popover that is closing.
   * @internal
   */
  canShow(): boolean {
    return this.getOverlay().canShow();
  }

  /**
   * Attach the portal.
   * @internal
   */
  show(): Promise<void> {
    return this.getOverlay().show();
  }

  /**
   * Detach the portal.
   * @internal
   */
  async detach(): Promise<void> {
    this.overlay()?.hide();
  }

  /** The overlay, created on first use. */
  private getOverlay(): NgpOverlay<void> {
    return this.overlay() ?? this.createOverlay();
  }

  /**
   * Create the overlay that will contain the dropdown
   */
  private createOverlay(): NgpOverlay<void> {
    // Create config for the overlay
    const config: NgpOverlayConfig<void> = {
      content: this.templateRef,
      viewContainerRef: this.viewContainerRef,
      triggerElement: this.state().elementRef.nativeElement,
      injector: this.injector,
      placement: this.state().placement,
      offset: this.state().offset(),
      flip: this.state().flip(),
      closeOnOutsideClick: true,
      closeOnEscape: true,
      restoreFocus: false,
      scrollBehaviour: 'reposition',
      container: this.state().container,
      onClose: () => this.state().onOverlayClosed(),
    };

    const overlay = createOverlay(config);
    this.overlay.set(overlay);
    return overlay;
  }
}
