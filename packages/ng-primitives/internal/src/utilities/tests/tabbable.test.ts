import { InteractivityChecker } from '@angular/cdk/a11y';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { createFocusFilter, getTabbableCandidates } from '../tabbable';

const containers: HTMLElement[] = [];

/** The test ids of the elements in `html` that Tab can reach, in DOM order. */
function tabbableIds(html: string): (string | null)[] {
  const container = document.createElement('div');
  container.innerHTML = html;
  document.body.appendChild(container);
  containers.push(container);

  const checker = TestBed.inject(InteractivityChecker);
  const canTakeFocus = createFocusFilter(checker, container);

  return getTabbableCandidates(container, checker)
    .filter(canTakeFocus)
    .map(element => element.getAttribute('data-testid'));
}

describe('tabbable', () => {
  afterEach(() => {
    containers.splice(0).forEach(container => container.remove());
  });

  it('should include a native summary', () => {
    expect(
      tabbableIds(`
        <details>
          <summary data-testid="summary">More</summary>
          <p>Details</p>
        </details>
      `),
    ).toEqual(['summary']);
  });

  it('should leave out a control in a disabled fieldset', () => {
    expect(
      tabbableIds(`
        <fieldset disabled><button type="button">in disabled fieldset</button></fieldset>
        <button type="button" data-testid="enabled">enabled</button>
      `),
    ).toEqual(['enabled']);
  });

  it('should leave out hidden elements', () => {
    expect(
      tabbableIds(`
        <button type="button" hidden>hidden attribute</button>
        <button type="button" style="display: none">display none</button>
        <button type="button" style="visibility: hidden">visibility hidden</button>
        <button type="button" data-testid="visible">visible</button>
      `),
    ).toEqual(['visible']);
  });

  it('should leave out an element with a negative tabindex', () => {
    expect(
      tabbableIds(`
        <button type="button" tabindex="-1">negative tabindex</button>
        <div tabindex="0" data-testid="tabindex-zero">tabindex zero</div>
      `),
    ).toEqual(['tabindex-zero']);
  });

  it('should leave out inert content and the content of a closed details', () => {
    expect(
      tabbableIds(`
        <div inert><button type="button">inert</button></div>
        <details>
          <summary data-testid="summary">More</summary>
          <a href="#">in closed details</a>
        </details>
        <a>not a link</a>
      `),
    ).toEqual(['summary']);
  });
});
