import { afterEveryRender, computed, inject, Injector, signal, Signal } from '@angular/core';
import { claimEscapeKey, injectElementRef } from 'ng-primitives/internal';
import { createPrimitive, dataBinding, listener } from 'ng-primitives/state';

export interface NgpSearchState {
  /**
   * Whether the search field is empty.
   * @internal
   */
  readonly empty: Signal<boolean>;
  /**
   * Whether the search field cannot be cleared, because the input is disabled or read-only.
   * @internal
   */
  readonly disabled: Signal<boolean>;

  /**
   * Clear the search field.
   */
  clear(): void;

  /**
   * Register the input field with the search.
   * @internal
   */
  registerInput(input: HTMLInputElement): void;
}

export const [NgpSearchStateToken, ngpSearch, injectSearchState, provideSearchState] =
  createPrimitive('NgpSearch', (): NgpSearchState => {
    const element = injectElementRef<HTMLElement>();
    const injector = inject(Injector);

    /** The registered input field. */
    const input = signal<HTMLInputElement | null>(null);

    /** The current value of the input. */
    const value = signal<string>('');

    /** Whether the input field is empty. */
    const empty = computed(() => value() === '');

    const disabled = signal<boolean>(false);

    // Reflect the empty state on the host.
    dataBinding(element, 'data-empty', empty);

    // Clear the field on Escape. The listener sits on the container, so the
    // keydown bubbles up from the input.
    listener(element, 'keydown', (event: KeyboardEvent) => {
      // an Escape that cancels an IME composition is the IME's; Safari reports it
      // after the composition has ended, with only the key code to tell it apart
      if (event.key === 'Escape' && !event.isComposing && event.keyCode !== 229) {
        clear();
      }
    });

    // An Escape that clears text should not also close a surrounding overlay
    claimEscapeKey(
      event => element.nativeElement.contains(event.target as Node | null) && canClear(),
    );

    // Bindings, forms and signal forms write the input's properties without an
    // event, so re-read them after each render.
    afterEveryRender({
      read: () => {
        const el = input();
        if (el) {
          value.set(el.value);
          disabled.set(isLocked(el));
        }
      },
    });

    function isLocked(el: HTMLInputElement): boolean {
      return el.disabled || el.readOnly;
    }

    // only clear what the user could clear by hand, and skip the input event
    // when there is nothing to clear (it would mark a pristine form dirty)
    function canClear(): boolean {
      const el = input();
      return !!el && !isLocked(el) && el.value !== '';
    }

    function clear(): void {
      const el = input();

      if (!el || !canClear()) {
        return;
      }

      el.value = '';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }

    function registerInput(el: HTMLInputElement): void {
      input.set(el);
      value.set(el.value);

      // Track the value as the user types. Cleanup is tied to the search's
      // lifecycle via its injector, not the input's.
      listener(el, 'input', () => value.set(el.value), { injector });
    }

    return { empty, disabled, clear, registerInput } satisfies NgpSearchState;
  });
