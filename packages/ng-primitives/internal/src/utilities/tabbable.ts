import type { InteractivityChecker } from '@angular/cdk/a11y';

/**
 * Walks the elements in `container` that CDK's `isTabbable()` accepts, in DOM order, starting after
 * `from`. Not all of them can take focus: filter them with `createFocusFilter`. Positive `tabindex`
 * values and shadow roots are not taken into account.
 */
export function* walkTabbableCandidates(
  container: HTMLElement,
  checker: InteractivityChecker,
  from: Node = container,
): Generator<HTMLElement> {
  const walker = container.ownerDocument.createTreeWalker(container, NodeFilter.SHOW_ELEMENT, {
    acceptNode: (node: HTMLElement) =>
      checker.isTabbable(node) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP,
  });
  walker.currentNode = from;

  while (walker.nextNode()) {
    yield walker.currentNode as HTMLElement;
  }
}

/** All the elements `walkTabbableCandidates` finds in `container`. */
export function getTabbableCandidates(
  container: HTMLElement,
  checker: InteractivityChecker,
): HTMLElement[] {
  return [...walkTabbableCandidates(container, checker)];
}

/**
 * Returns whether a candidate from `getTabbableCandidates` can take focus while focus is at
 * `focused`.
 *
 * `isTabbable()` checks neither `disabled` nor `inert`, accepts a link without an `href` that Tab
 * skips, and `isVisible()` misses collapsed content, such as a closed `<details>`, which
 * `checkVisibility()` catches. Unlike `[disabled]`, `:disabled` also matches a control in a
 * disabled `<fieldset>`. The visibility checks read layout, so check as few candidates as needed.
 */
export function createFocusFilter(
  checker: InteractivityChecker,
  focused: Element,
): (candidate: HTMLElement) => boolean {
  // While modals are open, everything outside the topmost one is inert, so focus is inside it.
  // Reading it from focus, unlike a document query, also finds one in a shadow root. The nearest
  // modal around focus is taken as the topmost, which misreads a modal shown after one nested
  // inside it.
  const activeModal = getModalDialogAncestor(focused);

  return candidate =>
    !candidate.matches(':disabled, a:not([href]):not([tabindex])') &&
    !isInert(candidate, activeModal) &&
    checker.isVisible(candidate) &&
    candidate.checkVisibility?.() !== false;
}

/**
 * Whether `candidate` is inert. Walks the flat tree: the nearest `inert` ancestor wins unless the
 * active modal `<dialog>` sits in between, and while a modal is active, everything outside it is
 * inert. Slots inside a closed shadow root can't be seen.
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

/** Returns the nearest modal `<dialog>` in the flat tree that holds `element` or is it. */
function getModalDialogAncestor(element: Element): HTMLDialogElement | null {
  for (let node: Element | null = element; node; node = getFlatTreeParent(node)) {
    if (isModalDialog(node)) {
      return node;
    }
  }
  return null;
}

/** Whether `node` is a `<dialog>` opened with `showModal()`. */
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
 * Returns the parent in the flat tree: the slot a node is assigned to, else its parent, else the
 * host of the shadow root it sits in.
 */
function getFlatTreeParent(node: Element): Element | null {
  if (node.assignedSlot) {
    return node.assignedSlot;
  }
  const parent = node.parentNode;
  return parent instanceof ShadowRoot ? parent.host : node.parentElement;
}
