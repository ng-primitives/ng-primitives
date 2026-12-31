import { afterNextRender, effect, inject, Injector, Signal } from '@angular/core';

/**
 * What a trigger with a two-way open input gives `overlayOpenBinding`.
 * @internal
 */
export interface NgpOverlayOpenBindingProps {
  /** The bound open state, `undefined` while it is not bound. */
  readonly open?: Signal<boolean | undefined>;

  /** Whether the overlay opens on the first render that has content while `open` is not bound. */
  readonly defaultOpen: Signal<boolean>;

  /** Whether the trigger has content to show. */
  readonly hasContent: Signal<boolean>;

  /** Reports an open or close, or, while `open` is bound, a request to open or close. */
  readonly onOpenChange?: (open: boolean) => void;

  /**
   * Opens the overlay for the binding or `defaultOpen`, without a delay or a report.
   * `answering` is true when the open answers a request the binding declined, so it may take
   * the press that asked for it (`show({ fromOwner: true })`).
   */
  readonly openOverlay: (answering: boolean) => void;

  /**
   * Closes the overlay for the binding, without a delay. `answering` is true when the close
   * answers a request the binding declined, so it may return focus as that request would have
   * (`hide({ immediate: true, fromOwner: answering })`).
   */
  readonly closeOverlay: (answering: boolean) => void;
}

/**
 * The trigger's side of a two-way open input, passed on to `NgpOverlayConfig`.
 * @internal
 */
export interface NgpOverlayOpenBinding {
  /** Whether `open` is bound. Pass as `NgpOverlayConfig.isOpenControlled`. */
  isOpenControlled(): boolean;

  /**
   * Let a change through when it matches the binding, and report any other one through
   * `onOpenChange`, leaving it to the binding. Pass as `NgpOverlayConfig.requestOpenChange`.
   */
  requestOpenChange(open: boolean): boolean;

  /**
   * Report a change the overlay made on its own. While bound, only a close can be one: every
   * open is the binding's own, or a request `requestOpenChange` has already reported.
   */
  announce(open: boolean): void;
}

/**
 * Keep an overlay in step with a two-way open input: open or close it when the binding changes,
 * apply `defaultOpen` on the first render that has content, and decline any other change while
 * the binding is set. Call it in the trigger's injection context.
 * @internal
 */
export function overlayOpenBinding({
  open,
  defaultOpen,
  hasContent,
  onOpenChange,
  openOverlay,
  closeOverlay,
}: NgpOverlayOpenBindingProps): NgpOverlayOpenBinding {
  // What the binding was last asked for, until it answers: only a change in the render right
  // after the request answers it.
  let requested: { open: boolean } | null = null;
  let defaultOpenApplied = false;
  const injector = inject(Injector);

  let applyScheduled = false;

  // An `afterRenderEffect` would make every trigger, bound or not, add to the work Angular does
  // after each render, so a change schedules a single after-render pass instead.
  effect(() => {
    const bound = open?.();

    // Nothing is left to do for a trigger that does not bind its open state.
    if (bound === undefined && defaultOpenApplied) {
      return;
    }

    // Tracked so that a binding already `true`, or `defaultOpen`, opens once the content arrives.
    hasContent();

    if (!applyScheduled) {
      applyScheduled = true;
      afterNextRender(applyBinding, { injector });
    }
  });

  /** Runs after render, so a bound or default open never runs during server rendering. */
  function applyBinding(): void {
    applyScheduled = false;
    const bound = open?.();
    const content = hasContent();
    const applyDefaultOpen = content && !defaultOpenApplied;
    defaultOpenApplied ||= content;

    if (bound === false) {
      closeOverlay(takeRequest(false));
    } else if (content && (bound === true || (applyDefaultOpen && defaultOpen()))) {
      openOverlay(takeRequest(true));
    }
  }

  /** Whether a change of the binding answers the last request, which it then settles. */
  function takeRequest(next: boolean): boolean {
    const answering = requested?.open === next;
    requested = null;
    return answering;
  }

  function isOpenControlled(): boolean {
    return open?.() !== undefined;
  }

  function requestOpenChange(next: boolean): boolean {
    const bound = open?.();

    if (bound === undefined || bound === next) {
      return true;
    }

    const request = { open: next };
    requested = request;
    // The `read` phase runs after `applyBinding` in the next render, so a request the binding has
    // not answered by then lapses, and a later change of the binding starts fresh.
    afterNextRender(
      {
        read: () => {
          // a newer request, made during that render, lapses on its own
          if (requested === request) {
            requested = null;
          }
        },
      },
      { injector },
    );
    onOpenChange?.(next);
    return false;
  }

  function announce(value: boolean): void {
    const bound = open?.();

    if (bound === undefined || (bound && !value)) {
      onOpenChange?.(value);
    }
  }

  return { isOpenControlled, requestOpenChange, announce };
}
