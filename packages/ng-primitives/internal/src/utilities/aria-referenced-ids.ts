import {
  addAriaReferencedId,
  getAriaReferenceIds,
  removeAriaReferencedId,
} from '@angular/cdk/a11y';
import { isPlatformServer } from '@angular/common';
import { ElementRef, inject, PLATFORM_ID } from '@angular/core';
import { bindingEffect } from 'ng-primitives/state';

type AriaReferenceAttribute = `aria-${string}`;

/**
 * Keep a primitive's ids in an ARIA id-reference attribute of the element, next to the ids that
 * the consumer or another primitive wrote there. A binding of the consumer writes the whole
 * attribute when its value changes: the primitive's ids are added back the next time they change.
 * Must be called in an injection context.
 */
export function addAriaReferencedIds(
  element: ElementRef<HTMLElement>,
  attr: AriaReferenceAttribute,
  ids: () => string[] | string | null | undefined,
): void {
  const host = element.nativeElement;
  const isServer = isPlatformServer(inject(PLATFORM_ID));
  let added: string[] = [];

  if (!isServer) {
    removeServerIds(host, attr);
  }

  bindingEffect(element, ids, value => {
    added.forEach(id => removeAriaReferencedId(host, attr, id));
    // An id the attribute already holds is not the primitive's to remove.
    const present = getAriaReferenceIds(host, attr);
    added = [value ?? []].flat().filter(id => !present.includes(id));
    added.forEach(id => addAriaReferencedId(host, attr, id));

    if (isServer) {
      recordServerIds(host, attr, added);
    }
  });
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
