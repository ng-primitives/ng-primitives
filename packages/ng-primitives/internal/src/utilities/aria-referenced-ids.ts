import {
  addAriaReferencedId,
  getAriaReferenceIds,
  removeAriaReferencedId,
} from '@angular/cdk/a11y';
import { isPlatformServer } from '@angular/common';
import {
  afterRenderEffect,
  effect,
  EffectCleanupRegisterFn,
  ElementRef,
  inject,
  PLATFORM_ID,
} from '@angular/core';

type AriaReferenceAttribute = `aria-${string}`;

/**
 * Keep a primitive's ids in an ARIA id-reference attribute of the element, next to the ids that
 * the consumer or another primitive wrote there. A binding of the consumer writes the whole
 * attribute when its value changes: the primitive's ids are added back the next time they change.
 * One value can hold several ids, separated by spaces, or none. Must be called in an injection
 * context.
 */
export function addAriaReferencedIds(
  element: ElementRef<HTMLElement>,
  attr: AriaReferenceAttribute,
  ids: () => string[] | string | null | undefined,
): void {
  const host = element.nativeElement;

  function add(onCleanup: EffectCleanupRegisterFn): string[] {
    // An id the attribute already holds is not the primitive's to remove.
    const present = getAriaReferenceIds(host, attr);
    const added = idsOf(ids()).filter(id => !present.includes(id));
    added.forEach(id => addAriaReferencedId(host, attr, id));
    onCleanup(() => added.forEach(id => removeAriaReferencedId(host, attr, id)));
    return added;
  }

  if (isPlatformServer(inject(PLATFORM_ID))) {
    effect(onCleanup => recordServerIds(host, attr, add(onCleanup)));
  } else {
    removeServerIds(host, attr);
    // After render, like `attrBinding`: the consumer's binding has written its value by then.
    afterRenderEffect(add);
  }
}

/** The ids of the values, as the attribute lists them: one id each, without the blank ones. */
function idsOf(values: string[] | string | null | undefined): string[] {
  return [values ?? []].flat().flatMap(value => value.match(/\S+/g) ?? []);
}

/**
 * Where the server lists the ids it added to the attribute. The browser generates ids of its own,
 * so after hydration it has to tell the server's from the consumer's to remove them.
 */
const serverIdsAttribute = (attr: AriaReferenceAttribute) => `data-ngp-server-${attr}`;

function recordServerIds(host: HTMLElement, attr: AriaReferenceAttribute, ids: string[]): void {
  if (ids.length > 0) {
    const recorded = host.getAttribute(serverIdsAttribute(attr))?.split(' ') ?? [];
    host.setAttribute(serverIdsAttribute(attr), [...new Set([...recorded, ...ids])].join(' '));
  }
}

function removeServerIds(host: HTMLElement, attr: AriaReferenceAttribute): void {
  const recorded = host.getAttribute(serverIdsAttribute(attr))?.split(' ') ?? [];
  recorded.forEach(id => removeAriaReferencedId(host, attr, id));
  host.removeAttribute(serverIdsAttribute(attr));
}
