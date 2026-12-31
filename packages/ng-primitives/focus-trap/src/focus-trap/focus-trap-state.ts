import { FocusMonitor, FocusOrigin, InteractivityChecker } from '@angular/cdk/a11y';
import {
  AfterRenderRef,
  afterNextRender,
  inject,
  Injector,
  NgZone,
  signal,
  Signal,
} from '@angular/core';
import { explicitEffect, injectElementRef } from 'ng-primitives/internal';
import { NgpOverlay, NgpOverlayRegistry } from 'ng-primitives/portal';
import {
  attrBinding,
  createPrimitive,
  dataBinding,
  listener,
  onDestroy,
} from 'ng-primitives/state';
import { safeTakeUntilDestroyed } from 'ng-primitives/utils';

class FocusTrap {
  /**
   * Whether the focus trap is active.
   */
  active: boolean = false;

  /**
   * Activates the focus trap.
   */
  activate(): void {
    this.active = true;
  }

  /**
   * Deactivates the focus trap.
   */
  deactivate(): void {
    this.active = false;
  }
}

class FocusTrapStack {
  /**
   * The stack of focus traps.
   */
  private readonly stack: FocusTrap[] = [];

  /**
   * Adds a focus trap to the stack.
   */
  add(focusTrap: FocusTrap): void {
    // deactivate the previous focus trap
    this.stack.forEach(t => t.deactivate());

    // add the new focus trap and activate it
    this.stack.push(focusTrap);
    focusTrap.activate();
  }

  /**
   * Removes a focus trap from the stack.
   */
  remove(focusTrap: FocusTrap): void {
    // remove the focus trap
    const index = this.stack.indexOf(focusTrap);

    if (index < 0) {
      return;
    }

    // Only reactivate the previous trap if we're removing from the top of the stack.
    // This prevents reactivating a parent trap when closing all overlays (where the
    // parent is removed first, leaving the child at the top).
    const wasOnTop = index === this.stack.length - 1;

    // Deactivate the removed focus trap so its event listeners don't interfere
    focusTrap.deactivate();
    this.stack.splice(index, 1);

    // activate the previous focus trap only if removed from top
    if (wasOnTop) {
      const previous = this.stack[this.stack.length - 1];

      if (previous) {
        previous.activate();
      }
    }
  }
}

// create a global stack of focus traps
const focusTrapStack = new FocusTrapStack();

/**
 * The state for the FocusTrap primitive.
 */
export interface NgpFocusTrapState {
  // No public API
}

/**
 * The props for the FocusTrap primitive.
 */
export interface NgpFocusTrapProps {
  /**
   * Whether the focus trap is disabled.
   */
  readonly disabled?: Signal<boolean>;

  /**
   * The focus origin to use when programmatically focusing elements.
   * If not provided, falls back to the FocusMonitor's last known origin.
   */
  readonly focusOrigin?: Signal<FocusOrigin>;

  /**
   * The element to focus when the trap activates, if no `[autofocus]` element takes focus first.
   * When it returns nothing, the first tabbable element is focused.
   */
  readonly initialFocus?: () => HTMLElement | null | undefined;
}

export const [NgpFocusTrapStateToken, ngpFocusTrap, injectFocusTrapState, provideFocusTrapState] =
  createPrimitive(
    'NgpFocusTrap',
    ({ disabled = signal(false), focusOrigin, initialFocus }: NgpFocusTrapProps) => {
      const element = injectElementRef();
      const overlay = inject(NgpOverlay, { optional: true });
      const injector = inject(Injector);
      const focusMonitor = inject(FocusMonitor);
      const interactivityChecker = inject(InteractivityChecker);
      const ngZone = inject(NgZone);
      const overlayRegistry = inject(NgpOverlayRegistry);

      // Create a new focus trap
      const focusTrap = new FocusTrap();

      // Store the mutation observer
      let mutationObserver: MutationObserver | null = null;

      // Store the last focused element
      let lastFocusedElement: HTMLElement | null = null;

      // Whether the trap is currently armed - on the stack, observing, and listening.
      // Setup and teardown can each be reached more than once (an overlay closing, then
      // being shown again with the same view), so both are idempotent.
      let armed = false;
      let initialFocusRender: AfterRenderRef | undefined;

      // Host bindings
      attrBinding(element, 'tabindex', '-1');
      dataBinding(element, 'data-focus-trap', () => (disabled() ? null : ''));

      // Setup the focus trap
      function setupFocusTrap(): void {
        if (armed) {
          return;
        }

        armed = true;
        focusTrapStack.add(focusTrap);

        // zone.js binds an observer's callback to the zone it is constructed in
        mutationObserver = ngZone.runOutsideAngular(() => new MutationObserver(handleMutations));

        // Setup event listeners
        ngZone.runOutsideAngular(() => {
          mutationObserver!.observe(element.nativeElement, {
            childList: true,
            subtree: true,
          });
          document.addEventListener('focusin', handleFocusIn);
          document.addEventListener('focusout', handleFocusOut);
        });

        const previouslyFocusedElement = getFocusedElement();
        const hasFocusedCandidate = element.nativeElement.contains(getFocusedElementInTrapTree());

        // Only perform initial focusing if the focus trap is not disabled
        if (!hasFocusedCandidate && !disabled?.()) {
          // we do this to ensure the content is rendered before we try to find the first focusable element
          // and focus it
          const isCurrent = overlay?.captureOpenCycle();
          initialFocusRender = afterNextRender(
            {
              write: () => {
                initialFocusRender = undefined;
                if (isInInjectedOverlay() && isCurrent?.() === false) {
                  return;
                }
                if (!focusAutofocusElement() && !focusInitialElement()) {
                  focusFirst();
                }

                // if the focus didn't change, focus the container
                if (getFocusedElement() === previouslyFocusedElement) {
                  focus(element.nativeElement);
                }
              },
            },
            { injector },
          );
        }
      }

      function teardownFocusTrap(): void {
        if (!armed) {
          return;
        }

        armed = false;
        initialFocusRender?.destroy();
        initialFocusRender = undefined;

        // Remove from stack (this also deactivates the trap)
        focusTrapStack.remove(focusTrap);
        mutationObserver?.disconnect();
        mutationObserver = null;

        // Remove event listeners
        document.removeEventListener('focusin', handleFocusIn);
        document.removeEventListener('focusout', handleFocusOut);
      }

      function handleFocusIn(event: FocusEvent): void {
        if (!focusTrap.active) {
          return;
        }

        const target = event.target as HTMLElement | null;

        if (element.nativeElement.contains(target)) {
          // Recorded while disabled too: focus can already be inside when the trap is enabled,
          // and then no other `focusin` names the element to bring it back to.
          lastFocusedElement = target;
        } else if (disabled?.()) {
          return;
        } else if (isAllowedExternalTarget(target)) {
          // Don't interfere — see `isAllowedExternalTarget` for details.
        } else {
          pullFocusBack();
        }
      }

      /**
       * Handles the `focusout` event.
       */
      function handleFocusOut(event: FocusEvent) {
        if (!focusTrap.active || disabled?.()) {
          return;
        }

        if (event.relatedTarget === null) {
          // Disabling the focused control leaves focus on the body, where the next Tab
          // would miss the trap's keydown handler.
          // The document sees the shadow host and misses focus moves within the root,
          // so the last recorded focus may not be the control that just lost it.
          const target = event.composedPath()[0];
          if (
            target instanceof HTMLElement &&
            target.matches(':disabled') &&
            getFocusedElement() === document.body &&
            canRecoverToContainer(target)
          ) {
            focus(element.nativeElement);
          }
          return;
        }

        const relatedTarget = event.relatedTarget as HTMLElement;

        if (
          !element.nativeElement.contains(relatedTarget) &&
          !isAllowedExternalTarget(relatedTarget)
        ) {
          pullFocusBack();
        }
      }

      function canRecoverToContainer(target: HTMLElement): boolean {
        const container = element.nativeElement;
        if (container.contains(target)) {
          return true;
        }

        // The walker skips shadow content. After recovery, Tab can only reach
        // the host if the trap's first and last tabbable elements surround it.
        for (let node = getFlatTreeParent(target); node; node = getFlatTreeParent(node)) {
          if (container.contains(node)) {
            const [first, last] = getTabbableEdges(container, target);
            return !!first && !!last && follows(node, first) && follows(last, node);
          }
        }
        return false;
      }

      /** Return focus to where it last was in the trap, or to the container if it is gone or disabled. */
      function pullFocusBack(): void {
        const unavailable =
          lastFocusedElement &&
          (!element.nativeElement.contains(lastFocusedElement) ||
            lastFocusedElement.matches(':disabled'));
        focus(unavailable ? element.nativeElement : lastFocusedElement);
      }

      /**
       * Whether the given element belongs to another focus trap, a CDK overlay
       * container, or an open ng-primitives overlay (e.g. a combobox/menu/popover
       * dropdown rendered into a portal).
       *
       * When focus moves to these elements we must not redirect it back, because
       * they manage their own focus or are an intentional escape hatch from the
       * trapped region. Without this check, opening a combobox dropdown from
       * inside a focus-trapped dialog would yank focus back into the dialog as
       * soon as the user tried to focus the dropdown's search input, making it
       * unusable.
       *
       * See https://github.com/ng-primitives/ng-primitives/issues/682
       * and https://github.com/ng-primitives/ng-primitives/issues/687
       */
      function isAllowedExternalTarget(target: HTMLElement | null): boolean {
        if (!target) {
          return false;
        }
        if (target.closest?.('[data-focus-trap]') || target.closest?.('.cdk-overlay-container')) {
          return true;
        }
        // toasts stay reachable from inside a trap (F6, see NgpToastManager)
        if (target.closest?.('[data-ngp-toast-container]')) {
          return true;
        }
        return overlayRegistry.findContainingOverlay(target) !== null;
      }

      /**
       * If the focused element gets removed from the DOM, browsers move focus back to the document.body.
       * We move focus to the container to keep focus trapped correctly.
       */
      function handleMutations(mutations: MutationRecord[]): void {
        // Don't handle mutations if the focus trap is not active (e.g., during overlay close)
        if (!focusTrap.active || disabled?.()) {
          return;
        }

        const focusedElement = getFocusedElement();

        if (focusedElement !== document.body) {
          return;
        }

        for (const mutation of mutations) {
          if (mutation.removedNodes.length > 0) {
            focus(element.nativeElement);
          }
        }
      }

      /**
       * Handles the `keydown` event.
       */
      function handleKeyDown(event: KeyboardEvent): void {
        // Leave a Tab that a handler inside the trap has already handled, for example by
        // moving focus itself.
        if (!focusTrap.active || disabled?.() || event.defaultPrevented) {
          return;
        }

        const isTabKey = event.key === 'Tab' && !event.altKey && !event.ctrlKey && !event.metaKey;
        const focusedElement = getFocusedElementInTrapTree();

        if (!isTabKey || !focusedElement) {
          return;
        }

        // The tabbable walker does not enter nested shadow roots, so from inside one the trap
        // cannot tell where Tab should go; leave it to the browser.
        if (focusedElement !== getFocusedElement()) {
          return;
        }

        const container = event.currentTarget as HTMLElement;
        const [first, last] = getTabbableEdges(container, focusedElement);

        if (!first || !last) {
          if (container.contains(focusedElement)) {
            event.preventDefault();
          }
          return;
        }

        // Wrap when no tabbable lies ahead of focus in DOM order, rather than only from the
        // edges: focus can sit on a non-tabbable element, such as a `tabindex="-1"` autofocus
        // target or the container itself. Comparing with the edges is enough, and keeps the
        // layout reads of `isVisible()` to the two ends of the list.
        // WebKit can still start Tab from the disabled control after we focus the container.
        if (!event.shiftKey && (focusedElement === container || !follows(last, focusedElement))) {
          event.preventDefault();
          focus(first);
        } else if (event.shiftKey && !follows(focusedElement, first)) {
          event.preventDefault();
          focus(last);
        }
      }

      /**
       * Returns the first and last tabbable elements in a container, skipping those that can't take
       * focus.
       */
      function getTabbableEdges(container: HTMLElement, focusedElement: Element) {
        const candidates = getTabbableCandidates(container);
        // While modals are open, everything outside the topmost one is inert, so focus is inside
        // it. Reading it from focus, unlike a document query, also finds one in a shadow root. The
        // nearest modal around focus is taken as the topmost, which misreads a modal shown after
        // one nested inside it.
        const activeModal = getModalDialogAncestor(focusedElement);
        // `isTabbable()` checks neither `disabled` nor `inert`, accepts a link without an `href`
        // that Tab skips, and `isVisible()` misses collapsed content, such as a closed `<details>`,
        // which `checkVisibility()` catches. The visibility checks read layout, so the scan stops
        // at the first match from each end. Unlike `[disabled]`, `:disabled` also matches a
        // control in a disabled `<fieldset>`.
        const canTakeFocus = (candidate: HTMLElement) =>
          !candidate.matches(':disabled, a:not([href]):not([tabindex])') &&
          !isInert(candidate, activeModal) &&
          interactivityChecker.isVisible(candidate) &&
          candidate.checkVisibility?.() !== false;
        const firstIndex = candidates.findIndex(canTakeFocus);

        if (firstIndex === -1) {
          return [undefined, undefined] as const;
        }

        // Scan back only down to the first edge, so each candidate is checked once at most.
        let lastIndex = candidates.length - 1;
        while (lastIndex > firstIndex && !canTakeFocus(candidates[lastIndex])) {
          lastIndex--;
        }

        return [candidates[firstIndex], candidates[lastIndex]] as const;
      }

      /**
       * Returns the focused element, looking through shadow roots: inside one,
       * `document.activeElement` is the shadow host rather than the element itself. A closed
       * root can't be entered from its host, so start from the trap's own root when it holds focus.
       */
      function getFocusedElement(): HTMLElement | null {
        const trapRoot = element.nativeElement.getRootNode();
        let focusedElement = (
          trapRoot instanceof ShadowRoot && trapRoot.activeElement
            ? trapRoot.activeElement
            : document.activeElement
        ) as HTMLElement | null;

        while (focusedElement?.shadowRoot?.activeElement) {
          focusedElement = focusedElement.shadowRoot.activeElement as HTMLElement;
        }

        return focusedElement;
      }

      /**
       * Returns the focused element, or the shadow host that contains it, in the trap's own
       * tree, so it can be compared with the trap's descendants.
       */
      function getFocusedElementInTrapTree(): HTMLElement | null {
        const trapRoot = element.nativeElement.getRootNode();
        let focusedElement: Element | null = getFocusedElement();

        while (focusedElement && focusedElement.getRootNode() !== trapRoot) {
          const root = focusedElement.getRootNode();
          focusedElement = root instanceof ShadowRoot ? root.host : null;
        }

        return focusedElement as HTMLElement | null;
      }

      /**
       * Whether `node` comes after `reference` in DOM order.
       */
      function follows(node: Node, reference: Node): boolean {
        return (reference.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
      }

      /**
       * Returns a list of potential focusable elements inside a container.
       */
      function getTabbableCandidates(container: HTMLElement) {
        const nodes: HTMLElement[] = [];
        const walker = document.createTreeWalker(container, NodeFilter.SHOW_ELEMENT, {
          acceptNode: (node: HTMLElement) =>
            interactivityChecker.isTabbable(node)
              ? NodeFilter.FILTER_ACCEPT
              : NodeFilter.FILTER_SKIP,
        });
        while (walker.nextNode()) {
          nodes.push(walker.currentNode as HTMLElement);
        }
        return nodes;
      }

      /**
       * Whether `candidate` is inert. Walks the flat tree: the nearest `inert` ancestor wins
       * unless the active modal `<dialog>` sits in between, and while a modal is active,
       * everything outside it is inert. Slots inside a closed shadow root can't be seen.
       */
      function isInert(candidate: Element, activeModal: HTMLDialogElement | null): boolean {
        for (let node: Element | null = candidate; node; node = getFlatTreeParent(node)) {
          if (node instanceof HTMLElement && node.inert) {
            return true;
          }
          if (node === activeModal) {
            return false;
          }
        }
        return activeModal !== null;
      }

      /**
       * Returns the nearest modal `<dialog>` in the flat tree that holds `element` or is it.
       */
      function getModalDialogAncestor(element: Element): HTMLDialogElement | null {
        for (let node: Element | null = element; node; node = getFlatTreeParent(node)) {
          if (isModalDialog(node)) {
            return node;
          }
        }
        return null;
      }

      /**
       * Whether `node` is a `<dialog>` opened with `showModal()`.
       */
      function isModalDialog(node: Element): node is HTMLDialogElement {
        if (!(node instanceof HTMLDialogElement) || !node.open) {
          return false;
        }
        try {
          return node.matches(':modal');
        } catch {
          // jsdom before v27 rejects `:modal`, and has no `showModal()` either.
          return false;
        }
      }

      /**
       * Returns the parent in the flat tree: the slot a node is assigned to, else its parent,
       * else the host of the shadow root it sits in.
       */
      function getFlatTreeParent(node: Element): Element | null {
        if (node.assignedSlot) {
          return node.assignedSlot;
        }
        const parent = node.parentNode;
        return parent instanceof ShadowRoot ? parent.host : node.parentElement;
      }

      function focus(element: HTMLElement | null): void {
        if (!armed || !element) {
          return;
        }
        // Use the provided focus origin if available, otherwise fall back to FocusMonitor's last origin
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const origin = focusOrigin?.() ?? (focusMonitor as any)._lastFocusOrigin ?? 'program';
        focusMonitor.focusVia(element, origin, {
          preventScroll: true,
        });
      }

      /**
       * Focuses the first focusable `[autofocus]` descendant, as a native `<dialog>` does on
       * `showModal()`. Angular does not apply `autofocus` to dynamically inserted content.
       * Returns whether an element received focus.
       */
      function focusAutofocusElement(): boolean {
        const candidates = element.nativeElement.querySelectorAll<HTMLElement>('[autofocus]');

        for (const candidate of Array.from(candidates)) {
          if (candidate.matches(':disabled')) {
            continue;
          }

          // Let the browser decide focusability: CDK's checker rejects some natively focusable
          // elements (e.g. `<summary>`), and the browser refuses hidden or inert ones.
          focus(candidate);

          // a host that delegates focus hands it to a control in its own shadow root
          if (getFocusedElement() === candidate || candidate.shadowRoot?.activeElement) {
            return true;
          }
        }

        return false;
      }

      /** Focuses the element `initialFocus` names. Returns whether it received focus. */
      function focusInitialElement(): boolean {
        const target = initialFocus?.();
        focus(target ?? null);
        // a host that delegates focus hands it to a control in its own shadow root
        return !!target && (getFocusedElement() === target || !!target.shadowRoot?.activeElement);
      }

      function focusFirst(): void {
        const previouslyFocusedElement = getFocusedElement();

        for (const candidate of getTabbableCandidates(element.nativeElement)) {
          focus(candidate);

          if (getFocusedElement() !== previouslyFocusedElement) {
            return;
          }
        }
      }

      /** Content of a dialog opened from a menu item injects the menu without being in it. */
      function isInInjectedOverlay(): boolean {
        let current = element.nativeElement;
        let owner = overlayRegistry.findPanelOwner(current);

        // `findPanelOwner` does not see into shadow roots, so go on from their hosts.
        for (let root = current.getRootNode(); !owner && root instanceof ShadowRoot; ) {
          current = root.host as HTMLElement;
          owner = overlayRegistry.findPanelOwner(current);
          root = current.getRootNode();
        }
        return owner?.overlay === overlay;
      }

      // Setup the focus trap
      setupFocusTrap();

      // Teardown the focus trap on destroy
      onDestroy(teardownFocusTrap);

      // Listen to keydown events
      listener(element, 'keydown', handleKeyDown);

      // if this is used within an overlay we must tear the focus trap down as soon as the
      // overlay is closing rather than waiting for destruction - this prevents reactivation
      // of parent focus traps during component destruction
      overlay?.closing.pipe(safeTakeUntilDestroyed()).subscribe(() => {
        if (isInInjectedOverlay()) {
          teardownFocusTrap();
        }
      });

      // An overlay that keeps its content mounted reuses this view when shown again, so the
      // factory - and the `setupFocusTrap()` above - does not run a second time. Re-arm on
      // each open instead, or a reopened overlay would neither move focus inside nor trap it.
      if (overlay) {
        explicitEffect([overlay.activeOpenGeneration], ([generation]) => {
          if (generation !== null) {
            setupFocusTrap();
          }
        });
      }

      return {} satisfies NgpFocusTrapState;
    },
  );
