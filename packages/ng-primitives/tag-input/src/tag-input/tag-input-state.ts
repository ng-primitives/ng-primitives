import { FocusOrigin } from '@angular/cdk/a11y';
import {
  afterNextRender,
  computed,
  inject,
  Injector,
  Signal,
  signal,
  WritableSignal,
} from '@angular/core';
import { domSort, injectElementRef } from 'ng-primitives/internal';
import {
  controlled,
  controlledState,
  createPrimitive,
  dataBinding,
  deprecatedSetter,
  emitter,
  SetterOptions,
} from 'ng-primitives/state';
import { Observable } from 'rxjs';
import type { NgpTagInputItemState } from '../tag-input-item/tag-input-item-state';

/**
 * Public state surface for the TagInput primitive.
 */
export interface NgpTagInputState {
  /**
   * The tags.
   */
  readonly value: WritableSignal<string[]>;
  /**
   * Whether the tag input is disabled.
   */
  readonly disabled: WritableSignal<boolean>;
  /**
   * Whether the tag input is read-only.
   */
  readonly readonly: WritableSignal<boolean>;
  /**
   * The characters that turn the typed text into a tag.
   */
  readonly delimiters: Signal<readonly string[]>;
  /**
   * Emits when the tags change.
   */
  readonly valueChange: Observable<string[]>;
  /**
   * Set the tags.
   */
  setValue(value: string[], options?: SetterOptions): void;
  /**
   * Set the default tags.
   */
  setDefaultValue(value: string[]): void;
  /**
   * Set the disabled state.
   */
  setDisabled(value: boolean): void;
  /**
   * Set the read-only state.
   */
  setReadonly(value: boolean): void;
  /**
   * Add a text as one tag: trimmed, transformed and validated as a typed text is, but not split
   * on the delimiters. The field is left as it is.
   * @returns Whether the text became a tag. It is false, with no event, for an empty text, a
   * text the transform empties, and a disabled or read-only tag input.
   */
  add(text: string): boolean;
  /**
   * Move focus to the field.
   */
  focus(): void;
  /**
   * Add each text as a tag, as one value change.
   * @param keep Receives the refused texts once the value has changed, before they are emitted.
   * @returns How many tags were added.
   * @internal
   */
  addTags(texts: readonly string[], keep?: (refused: string[]) => void): number;
  /**
   * Remove the tag an item shows.
   * @internal
   */
  removeItem(item: NgpTagInputItemState, origin?: FocusOrigin): void;
  /**
   * The item that comes last on screen.
   * @internal
   */
  lastItem(): NgpTagInputItemState | undefined;
  /** @internal */
  registerItem(item: NgpTagInputItemState): void;
  /** @internal */
  unregisterItem(item: NgpTagInputItemState): void;
  /** @internal */
  registerField(field: HTMLInputElement): void;
  /** @internal */
  unregisterField(field: HTMLInputElement): void;
}

/**
 * Inputs for configuring the TagInput primitive.
 */
export interface NgpTagInputProps {
  /**
   * The tags. When defined the tag input is controlled.
   */
  readonly value?: Signal<string[] | undefined>;
  /**
   * The default tags for uncontrolled usage.
   */
  readonly defaultValue?: Signal<string[]>;
  /**
   * Whether the tag input is disabled.
   */
  readonly disabled?: Signal<boolean>;
  /**
   * Whether the tag input is read-only.
   */
  readonly readonly?: Signal<boolean>;
  /**
   * The characters that turn the typed text into a tag.
   */
  readonly delimiters?: Signal<readonly string[]>;
  /**
   * Changes a text before it is validated and added. It receives the tags so far.
   */
  readonly transform?: Signal<(text: string, tags: readonly string[]) => string>;
  /**
   * Decides whether a tag may be added to the tags.
   */
  readonly validate?: Signal<(tag: string, tags: readonly string[]) => boolean>;
  /**
   * Callback fired when the tags change.
   */
  readonly onValueChange?: (value: string[]) => void;
  /**
   * Callback fired when a tag is refused.
   */
  readonly onRejected?: (tag: string) => void;
}

export const [NgpTagInputStateToken, ngpTagInput, injectTagInputState, provideTagInputState] =
  createPrimitive(
    'NgpTagInput',
    ({
      value: _value = signal<string[] | undefined>(undefined),
      defaultValue: _defaultValue,
      disabled: _disabled = signal(false),
      readonly: _readonly = signal(false),
      delimiters: _delimiters = signal([',']),
      transform = signal((text: string) => text),
      validate = signal(() => true),
      onValueChange,
      onRejected,
    }: NgpTagInputProps): NgpTagInputState => {
      const element = injectElementRef();
      const injector = inject(Injector);
      const defaultValue = controlled(_defaultValue, []);
      // The changes are emitted here and not by the controlled state, so that one made from
      // inside a handler reaches every listener after the change that handler was told of.
      const [value, setControlledValue] = controlledState<string[]>({
        value: _value,
        defaultValue,
      });
      const valueChange = emitter<string[]>();
      const disabled = controlled(_disabled);
      const readonly = controlled(_readonly);

      // A delimiter is matched against one typed character, so a key name such as "Tab" can
      // never match, and an empty string would split a pasted text between every character.
      const delimiters = computed(() => _delimiters().filter(delimiter => delimiter.length === 1));

      const items = new Set<NgpTagInputItemState>();
      let field: HTMLInputElement | null = null;

      // A bound value follows a change only once the host has rendered, and keys can arrive
      // faster than that. Until then the next change builds on this one, or the first is lost.
      let pending: string[] | null = null;

      // The positions on screen of the tags removed since the last render. The items after them
      // are still where they were, one place further than their tags.
      let removed: number[] = [];

      let emitting = false;
      const queued: string[][] = [];
      // focus moves that wait for the host to render, by where their tag was on screen
      const moves: { rendered: number; position: number }[] = [];

      dataBinding(element, 'data-disabled', disabled);
      dataBinding(element, 'data-readonly', readonly);

      function setValue(tags: string[], options?: SetterOptions): void {
        if (options?.emit === false) {
          setControlledValue(tags, options);

          // a bound value does not take a value its host is not told of
          if (value() !== tags) {
            return;
          }

          // the tags on screen no longer say where a tag of this value is
          removed = [];
          // the host does not hear of this value, so it has nothing to render
          pending = null;
          // nor of the changes it takes the place of
          queued.length = 0;
          return;
        }

        // A value that is the current one is not written: the tag input would then hold it as
        // its own, and stop following its default value.
        if ((pending ?? value()) === tags) {
          return;
        }

        removed = [];
        change(tags);
      }

      function change(tags: string[]): void {
        // set before the change is emitted: a handler may add or set a value in turn
        pending = tags;
        afterNextRender(
          () => {
            pending = null;
            hostRendered();
          },
          { injector },
        );
        setControlledValue(tags, { emit: false });
        emit(tags);
      }

      function emit(tags: string[]): void {
        if (emitting) {
          queued.push(tags);
          return;
        }

        emitting = true;

        try {
          onValueChange?.(tags);
          valueChange.emit(tags);
        } finally {
          emitting = false;

          // also when a listener throws: the change it made is in the value by now
          const next = queued.shift();

          if (next) {
            emit(next);
          }
        }
      }

      function itemsInOrder(): NgpTagInputItemState[] {
        return domSort([...items], item => item.element.nativeElement);
      }

      function lastItem(): NgpTagInputItemState | undefined {
        return itemsInOrder().at(-1);
      }

      function focus(): void {
        field?.focus();
      }

      function add(text: string): boolean {
        return addTags([text]) > 0;
      }

      function addTags(texts: readonly string[], keep?: (refused: string[]) => void): number {
        if (disabled() || readonly()) {
          return 0;
        }

        const before = pending ?? value();
        const tags = [...before];
        const refused: string[] = [];
        const refusedTags: string[] = [];

        for (const text of texts) {
          const trimmed = text.trim();
          const tag = trimmed && transform()(trimmed, tags);

          if (!tag) {
            continue;
          }

          // transformed and validated against the tags so far, so two equal pieces of one paste
          // are caught
          if (validate()(tag, tags)) {
            tags.push(tag);
          } else {
            refused.push(trimmed);
            refusedTags.push(tag);
          }
        }

        if (tags.length !== before.length) {
          change(tags);
        }

        // The field is rewritten before a refusal is emitted: a host that clears its message as
        // the user types would clear this one with it.
        keep?.(refused);
        refusedTags.forEach(tag => onRejected?.(tag));

        return tags.length - before.length;
      }

      function removeItem(item: NgpTagInputItemState, origin: FocusOrigin = 'program'): void {
        if (disabled() || readonly()) {
          return;
        }

        const rendered = itemsInOrder().indexOf(item);

        // removed already, and still on screen until the host renders
        if (removed.includes(rendered)) {
          return;
        }

        const position = rendered - removed.filter(earlier => earlier < rendered).length;
        const tags = pending ?? value();
        // Two tags can be equal, so the position decides. The value is the fallback for a host
        // that renders the tags in another order.
        const index = tags[position] === item.value() ? position : tags.indexOf(item.value());

        if (index === -1) {
          return;
        }

        // the root node's active element, since the document's is retargeted to a shadow host
        const root = item.element.nativeElement.getRootNode() as Node &
          Partial<DocumentOrShadowRoot>;
        const hadFocus = item.element.nativeElement.contains(root.activeElement ?? null);
        const hadTabStop = item.isTabStop();

        if (rendered !== -1) {
          removed.push(rendered);

          // a tag removed before the one a focus move waits for brings it one place forward
          for (const move of moves) {
            if (move.rendered > rendered) {
              move.position--;
            }
          }
        }

        // noted before the change is emitted: a handler may remove a tag in turn
        const move = hadFocus || hadTabStop ? { rendered, position } : null;

        if (move) {
          moves.push(move);
        }

        change(tags.filter((_, i) => i !== index));

        if (!move) {
          return;
        }

        // The neighbour is only known once the host has rendered the new value. Roving focus
        // falls back to the item it created first, which need not be the first on screen.
        afterNextRender(
          () => {
            moves.splice(moves.indexOf(move), 1);

            const remaining = itemsInOrder();
            const neighbour = remaining[move.position] ?? remaining.at(-1);
            // A change handler may have moved focus, and it stays where it was put. Focus that
            // is still on the tag removed, or that fell to the page with it, is the tag input's.
            // a shadow root has no active element once focus has left it, and the document does
            const active =
              root.activeElement ?? item.element.nativeElement.ownerDocument.activeElement;
            const moved =
              active !== null &&
              active !== active.ownerDocument.body &&
              !item.element.nativeElement.contains(active);

            if (!hadFocus || moved) {
              // Tab comes back to the tag that holds focus, if one does
              const focused = remaining.find(tag => tag.element.nativeElement.contains(active));
              (focused ?? neighbour)?.setTabStop();
            } else if (neighbour) {
              neighbour.focus(origin);
            } else {
              focus();
            }
          },
          { injector },
        );
      }

      function setDisabled(isDisabled: boolean): void {
        disabled.set(isDisabled);
      }

      function setReadonly(isReadonly: boolean): void {
        readonly.set(isReadonly);
      }

      // The positions noted belong to the items that were on screen until the host rendered. A
      // tag that waits for focus is now at the position it was moved to.
      function hostRendered(): void {
        removed = [];

        for (const move of moves) {
          move.rendered = move.position;
        }
      }

      // a host can render inside its change handler, before the next render is announced
      function registerItem(item: NgpTagInputItemState): void {
        items.add(item);
        hostRendered();
      }

      function unregisterItem(item: NgpTagInputItemState): void {
        items.delete(item);
        hostRendered();
      }

      function registerField(input: HTMLInputElement): void {
        field = input;
      }

      function unregisterField(input: HTMLInputElement): void {
        // a newer field may have taken over
        if (field === input) {
          field = null;
        }
      }

      return {
        value: deprecatedSetter(value, 'setValue', setValue),
        disabled: deprecatedSetter(disabled, 'setDisabled', setDisabled),
        readonly: deprecatedSetter(readonly, 'setReadonly', setReadonly),
        delimiters,
        valueChange: valueChange.asObservable(),
        setValue,
        setDefaultValue: defaultValue.set,
        setDisabled,
        setReadonly,
        add,
        focus,
        addTags,
        removeItem,
        lastItem,
        registerItem,
        unregisterItem,
        registerField,
        unregisterField,
      } satisfies NgpTagInputState;
    },
  );
