import { afterRenderEffect, Signal, signal, untracked } from '@angular/core';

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

  /** Closes the overlay for the binding (`hide({ immediate: true, fromOwner: true })`). */
  readonly closeOverlay: () => void;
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
  // Set while the binding has an open request to answer: only an open in the render right
  // after the request answers it.
  let answeringOpenRequest = false;
  const declinedRequests = signal(0);
  let defaultOpenApplied = false;

  // Runs after render, so a bound or default open never runs during server rendering.
  afterRenderEffect(() => {
    const bound = open?.();
    // Tracked so that a binding already `true`, or `defaultOpen`, opens once the content arrives.
    const content = hasContent();
    const applyDefaultOpen = content && !defaultOpenApplied;
    defaultOpenApplied ||= content;

    untracked(() => {
      if (bound === false) {
        closeOverlay();
      } else if (content && (bound === true || (applyDefaultOpen && defaultOpen()))) {
        const answering = answeringOpenRequest;
        answeringOpenRequest = false;
        openOverlay(answering);
      }
    });
  });

  // Runs after the effect above in the same render, so a request the binding has not answered
  // by then lapses, and a later open from the binding starts fresh.
  afterRenderEffect(() => {
    declinedRequests();
    answeringOpenRequest = false;
  });

  function isOpenControlled(): boolean {
    return open?.() !== undefined;
  }

  function requestOpenChange(next: boolean): boolean {
    const bound = open?.();
    answeringOpenRequest = false;

    if (bound === undefined || bound === next) {
      return true;
    }

    answeringOpenRequest = next;
    declinedRequests.update(count => count + 1);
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
