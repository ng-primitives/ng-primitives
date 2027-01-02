/* eslint-disable @angular-eslint/no-uncalled-signals */
import { coerceElement } from '@angular/cdk/coercion';
import { isPlatformBrowser } from '@angular/common';
import {
  afterRenderEffect,
  ChangeDetectorRef,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  ErrorHandler,
  FactoryProvider,
  forwardRef,
  inject,
  InjectionToken,
  InjectOptions,
  Injector,
  InputSignal,
  InputSignalWithTransform,
  isSignal,
  linkedSignal,
  NgZone,
  PLATFORM_ID,
  ProviderToken,
  runInInjectionContext,
  signal,
  Signal,
  untracked,
  WritableSignal,
} from '@angular/core';
import { Observable, Subject } from 'rxjs';

/**
 * This converts the state object to a writable state object.
 * This means that inputs become signals which are writable.
 */
export type State<T> = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [K in keyof T]: T[K] extends InputSignalWithTransform<infer U, any>
    ? WritableSignal<U>
    : T[K] extends InputSignal<infer R>
      ? WritableSignal<R>
      : T[K];
};

/**
 * This is similar to the state object, but we don't expose properties that are not
 * inputs.
 */
export type CreatedState<T> = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [K in keyof T]: T[K] extends InputSignalWithTransform<infer U, any>
    ? WritableSignal<U>
    : T[K] extends InputSignal<infer R>
      ? WritableSignal<R>
      : never;
};

export type InjectedState<T> = Signal<State<T>>;

/**
 * Create a new injection token for the state.
 * @param description The description of the token
 */
export function createStateToken<T>(description: string): InjectionToken<T> {
  return new InjectionToken<Signal<State<T>>>(`Ngp${description}StateToken`);
}

export interface CreateStateProviderOptions {
  /**
   * Whether we should check for the state in the parent injector.
   */
  inherit?: boolean;
}

export type StateInjectionOptions =
  | {
      hoisted?: boolean;
      optional?: boolean;
      skipSelf?: boolean;
    }
  | undefined;

/**
 * Create a new provider for the state. It first tries to inject the state from the parent injector,
 * as this allows for the state to be hoisted to a higher level in the component tree. This can
 * be useful to avoid issues where the injector can't be shared in some cases when ng-content is used.
 * @param token The token for the state
 */
export function createStateProvider<T>(
  token: ProviderToken<T>,
): (options?: CreateStateProviderOptions) => FactoryProvider {
  return ({ inherit }: CreateStateProviderOptions = {}) => ({
    provide: token,
    useFactory: () => {
      if (inherit === false) {
        // if we are not checking the parent, we want to create a new state
        return signal({});
      }
      // if we are checking the parent, we want to check if the state is already defined
      return inject(token, { optional: true, skipSelf: true }) ?? signal({});
    },
  });
}

type CreateStateInjectorOptions = {
  /**
   * Whether the state may not be immediately available. This can happen when the child is instantiated before the parent.
   */
  deferred?: boolean;
};

/**
 * Create a new state injector for the state.
 * @param token The token for the state
 */
export function createStateInjector<T>(
  token: ProviderToken<State<T>>,
  options: { deferred: true },
): <U = T>(injectOptions?: InjectOptions) => Signal<State<U> | undefined>;
export function createStateInjector<T>(
  token: ProviderToken<State<T>>,
  options?: CreateStateInjectorOptions,
): <U = T>(injectOptions?: InjectOptions) => Signal<State<U>>;
export function createStateInjector<T>(
  token: ProviderToken<State<T>>,
  options: CreateStateInjectorOptions = {},
): <U = T>(injectOptions?: InjectOptions) => Signal<State<U> | undefined> {
  return <U = T>(injectOptions: InjectOptions = {}) => {
    const value = inject(token, injectOptions) as Signal<State<U> | undefined> | null;

    if (options.deferred) {
      return computed(() =>
        value && Object.keys(value() ?? {}).length === 0 ? undefined : value?.(),
      ) as Signal<State<U> | undefined>;
    }

    return (value as Signal<State<U>>) ?? signal(undefined);
  };
}

/**
 * Convert the original state object into a writable state object.
 * @param token The token for the state
 */
export function createState(token: ProviderToken<WritableSignal<State<unknown>>>) {
  return <U>(state: U): CreatedState<U> => {
    const internalState = inject(token);

    internalState.update(obj => {
      // Iterating over properties
      for (const key in state) {
        const value = state[key as keyof U];

        // We want to make this a controlled input if it is an InputSignal or InputSignalWithTransform
        if (isSignalInput(value)) {
          // @ts-ignore
          obj[key] = createControlledInput(value);
        } else {
          // @ts-ignore
          obj[key] = value;
        }
      }

      // Iterating over prototype methods
      const prototype = Object.getPrototypeOf(state);

      for (const key of Object.getOwnPropertyNames(prototype)) {
        const descriptor = Object.getOwnPropertyDescriptor(prototype, key);

        // if this is a getter or setter, we need to define it on the object
        if (descriptor?.get || descriptor?.set) {
          Object.defineProperty(obj, key, descriptor);
        } else if (typeof prototype[key as keyof U] === 'function') {
          (obj as Record<string, unknown>)[key] = prototype[key as keyof U].bind(state);
        } else {
          // @ts-ignore
          obj[key] = prototype[key as keyof U];
        }
      }

      return { ...obj };
    });

    return internalState() as unknown as CreatedState<U>;
  };
}

// this is a bit hacky, but we need to do it to track whether this is controlled
function createControlledInput(
  property: InputSignal<unknown> | InputSignalWithTransform<unknown, unknown>,
): WritableSignal<unknown> {
  const value = signal(property());
  let isControlled = false;

  const symbol = Object.getOwnPropertySymbols(property).find(s => s.description === 'SIGNAL');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const inputDefinition = symbol ? (property as any)[symbol] : undefined;

  if (
    !symbol ||
    !inputDefinition ||
    typeof inputDefinition.applyValueToInputSignal !== 'function'
  ) {
    console.warn(
      'Angular has changed its internal Input implementation, report this issue to ng-primitives.',
    );
    // fallback to a linked signal which is partially controlled
    return linkedSignal(() => property());
  }

  const originalApply = inputDefinition.applyValueToInputSignal.bind(inputDefinition);
  const originalSet = value.set.bind(value);
  const originalUpdate = value.update.bind(value);

  inputDefinition.applyValueToInputSignal = (inputSignalNode: unknown, newValue: unknown) => {
    isControlled = true;
    originalSet(newValue);
    originalApply(inputSignalNode, newValue);
  };

  value.set = (newValue: unknown) => {
    if (!isControlled) {
      originalSet(newValue);
    }
  };

  value.update = (updateFn: (value: unknown) => unknown) => {
    if (!isControlled) {
      originalUpdate(updateFn);
    }
  };

  return value;
}

function isSignalInput(
  property: unknown,
): property is InputSignal<unknown> | InputSignalWithTransform<unknown, unknown> {
  if (!isSignal(property)) {
    return false;
  }

  const symbol = Object.getOwnPropertySymbols(property).find(s => s.description === 'SIGNAL');

  if (!symbol) {
    return false;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const inputDefinition = symbol ? (property as any)[symbol] : undefined;

  if (!inputDefinition) {
    return false;
  }

  return 'transformFn' in inputDefinition || 'applyValueToInputSignal' in inputDefinition;
}

export interface CreatePrimitiveOptions {
  injector?: Injector;
  elementRef?: ElementRef<HTMLElement>;
}

type PrimitiveState<TFactory extends (...args: any[]) => unknown> = TFactory extends (
  props: unknown,
) => infer R
  ? R
  : TFactory extends (...args: any[]) => infer R
    ? R
    : never;

type BasePrimitiveInjectionFn<TState> = {
  (): Signal<TState>;
  (options: StateInjectionOptions): Signal<TState | null>;
  (options?: StateInjectionOptions): Signal<TState | null> | Signal<TState>;
};

type PrimitiveInjectionFn<TFactory extends (...args: any[]) => unknown> = TFactory extends (
  props: unknown,
) => infer R
  ? {
      (): Signal<R>;
      (options: StateInjectionOptions): Signal<R | null>;
      (options?: StateInjectionOptions): Signal<R | null> | Signal<R>;
    }
  : BasePrimitiveInjectionFn<PrimitiveState<TFactory>>;

export function createPrimitive<TFactory extends (...args: any[]) => unknown>(
  name: string,
  fn: TFactory,
  options?: CreatePrimitiveOptions,
): [
  InjectionToken<WritableSignal<PrimitiveState<TFactory>>>,
  TFactory,
  PrimitiveInjectionFn<TFactory>,
  (opts?: { inherit?: boolean }) => FactoryProvider,
];
export function createPrimitive<TFactory extends (...args: any[]) => unknown>(
  name: string,
  fn: TFactory,
  options: CreatePrimitiveOptions = {},
): [
  InjectionToken<WritableSignal<PrimitiveState<TFactory>>>,
  TFactory,
  PrimitiveInjectionFn<TFactory>,
  (opts?: { inherit?: boolean }) => FactoryProvider,
] {
  // Create a unique injection token for the primitive's state signal
  const token = new InjectionToken<WritableSignal<PrimitiveState<TFactory>>>(`Primitive: ${name}`);

  // Create the state signal within the appropriate injection context
  const factory = ((props: Parameters<TFactory>[0]) => {
    // determine the injector to use
    let injector = options.injector ?? inject(Injector);

    // If an ElementRef is provided in options, create a child injector
    if (options.elementRef) {
      injector = Injector.create({
        providers: [{ provide: ElementRef, useValue: options.elementRef }],
        parent: injector,
      });
    }

    return runInInjectionContext(injector, () => {
      const state = inject(token, { optional: true });
      const instance = fn(props);
      state?.set(instance as PrimitiveState<TFactory>);
      return instance;
    });
  }) as TFactory;

  // create an injection function that provides the state signal
  function injectFn<T = PrimitiveState<TFactory>>(): Signal<T>;
  function injectFn<T = PrimitiveState<TFactory>>(
    options: { hoisted: true } & InjectOptions,
  ): Signal<T | null>;
  function injectFn<T = PrimitiveState<TFactory>>(
    options?: StateInjectionOptions,
  ): Signal<T | null> | Signal<T> {
    const hoisted = options?.hoisted ?? false;
    const optional = options?.optional ?? false;
    const skipSelf = options?.skipSelf ?? false;

    if (hoisted || optional) {
      return (inject(token, { optional: true, skipSelf }) ??
        signal(null)) as unknown as Signal<T | null>;
    }

    return inject(token, { optional, skipSelf }) as unknown as Signal<T>;
  }

  // create a function to provide the state
  const provideFn = (opts?: { inherit?: boolean }): FactoryProvider => {
    const inherit = opts?.inherit ?? true;
    return {
      provide: token,
      useFactory: () => {
        if (inherit === false) {
          return signal(null);
        }

        return inject(token, { optional: true, skipSelf: true }) ?? signal(null);
      },
    };
  };

  return [token, factory as TFactory, injectFn as PrimitiveInjectionFn<TFactory>, provideFn];
}

/**
 * Wraps an external signal in a `linkedSignal` so it can be written to internally
 * while still re-syncing whenever the source input changes.
 *
 * Only use this when the primitive needs to mutate the value internally (e.g. a
 * setter, toggle, or other internal update) but must also remain in sync with the
 * input. If the value is read-only — passed straight through to bindings or exposed
 * to consumers without internal mutation — use the input signal directly instead.
 *
 * When `value` is `undefined`, falls back to a plain writable signal seeded with
 * `defaultValue`, supporting uncontrolled usage.
 *
 * @param value - The external signal to synchronize with
 * @param defaultValue - The default value to use when `value` is `undefined`
 * @returns A writable signal linked to the external signal
 */
export function controlled<T>(value: Signal<T>): WritableSignal<T>;
export function controlled<T>(value: Signal<T> | undefined, defaultValue: T): WritableSignal<T>;
export function controlled<T>(value: Signal<T> | undefined, defaultValue?: T): WritableSignal<T> {
  return value ? linkedSignal(() => value()) : signal(defaultValue as T);
}

export interface ControlledStateOptions<T> {
  /**
   * The controlled value signal. When defined (not `undefined`), the component
   * is in controlled mode and this value always wins.
   */
  readonly value: Signal<T | undefined>;
  /**
   * The default value signal for uncontrolled mode. Also used when a controlled
   * value is set back to `undefined`.
   */
  readonly defaultValue?: Signal<T>;
  /**
   * Callback fired when the value changes.
   */
  readonly onChange?: (value: T) => void;
}

export interface SetterOptions {
  /**
   * Whether to fire `onChange` and emit on the `change` observable.
   * Defaults to `true`. Set to `false` for cases like form `writeValue`
   * where the internal state should sync without notifying listeners.
   */
  readonly emit?: boolean;
}

export type ControlledState<T> = [
  value: Signal<T>,
  set: (value: T, options?: SetterOptions) => void,
  change: Observable<T>,
];

export function controlledState<T>({
  value,
  onChange,
  defaultValue,
}: ControlledStateOptions<T>): ControlledState<T> {
  const change = emitter<T>();
  const UNSET = Symbol('UNSET');
  const userValue = signal<T | typeof UNSET>(UNSET);

  // Latching flag: once the controlled value has been defined, the component
  // is permanently controlled and set() must not update internal state.
  // This is intentionally mutated inside `resolved` — it must latch
  // synchronously during signal evaluation so that set() sees the correct
  // state. A pure computation cannot express "once true, always true" without
  // external state.
  let isControlled = value() !== undefined;

  const resolved = linkedSignal(() => {
    const v = value();
    if (v !== undefined) {
      isControlled = true;
      return v;
    }
    // the parent cleared the value, so don't bring back what the user set before it was controlled
    if (isControlled) {
      return defaultValue?.();
    }
    const uv = userValue();
    return uv !== UNSET ? (uv as T) : defaultValue?.();
  });

  // latch even when nothing else reads the value before the parent clears it
  effect(() => void resolved());

  function set(newValue: T, options?: SetterOptions) {
    // the parent holds `undefined`, not the default shown in its place, so it still has to be told
    const isCleared = isControlled && value() === undefined;
    if (resolved() === newValue && !isCleared && options?.emit !== false) {
      return;
    }
    if (!isControlled) {
      userValue.set(newValue);
    }
    if (options?.emit !== false) {
      onChange?.(newValue);
      change.emit(newValue);
    }
  }

  return [resolved.asReadonly() as Signal<T>, set, change.asObservable()];
}

function setAttribute(
  element: ElementRef<HTMLElement>,
  attr: string,
  value: string | null | undefined,
): void {
  // if the attribute is "disabled" and the value is 'false', we need to remove the attribute
  if (attr === 'disabled' && value === 'false') {
    element.nativeElement.removeAttribute(attr);
    return;
  }

  if (value !== null && value !== undefined) {
    element.nativeElement.setAttribute(attr, value);
  } else {
    element.nativeElement.removeAttribute(attr);
  }
}

export function attrBinding(
  element: ElementRef<HTMLElement>,
  attr: string,
  value:
    | (() => string | number | boolean | null | undefined)
    | string
    | number
    | boolean
    | null
    | undefined,
): void {
  // If the value is static (not a function), set it immediately without an effect
  if (typeof value !== 'function') {
    setAttribute(element, attr, value?.toString() ?? null);
    return;
  }

  bindingEffect(element, value, valueResult =>
    setAttribute(element, attr, valueResult?.toString() ?? null),
  );
}

function getStyleUnit(style: string): string {
  const parts = style.split('.');

  if (parts.length > 1) {
    const unit = parts[parts.length - 1];

    switch (unit) {
      case 'px':
      case 'em':
      case 'rem':
      case '%':
      case 'vh':
      case 'vw':
      case 'vmin':
      case 'vmax':
      case 'cm':
      case 'mm':
      case 'in':
      case 'pt':
      case 'pc':
      case 'ex':
      case 'ch':
        return unit;
      default:
        return '';
    }
  }

  return '';
}

export function styleBinding(
  element: ElementRef<HTMLElement>,
  style: string,
  value: (() => string | number | null) | string | number | null,
): void {
  // we should look for units in the style name, just like Angular does e.g. width.px
  const styleUnit = getStyleUnit(style);
  const styleName = styleUnit ? style.replace(`.${styleUnit}`, '') : style;

  bindingEffect(
    element,
    () => (typeof value === 'function' ? value() : value),
    styleValue => {
      if (styleValue !== null) {
        element.nativeElement.style.setProperty(styleName, styleValue + styleUnit);
      } else {
        element.nativeElement.style.removeProperty(styleName);
      }
    },
  );
}

export function dataBinding(
  element: ElementRef<HTMLElement>,
  attr: string,
  value: (() => string | boolean | null) | string | boolean | null,
): void {
  if (!attr.startsWith('data-')) {
    throw new Error(`dataBinding: attribute "${attr}" must start with "data-"`);
  }

  bindingEffect(
    element,
    () => {
      const valueResult = typeof value === 'function' ? value() : value;

      if (valueResult === false) {
        return null;
      } else if (valueResult === true) {
        return '';
      } else if (valueResult !== null && typeof valueResult !== 'string') {
        return String(valueResult);
      }

      return valueResult;
    },
    valueResult => setAttribute(element, attr, valueResult),
  );
}

export function listener<K extends keyof HTMLElementEventMap>(
  element: HTMLElement | ElementRef<HTMLElement> | Document,
  event: K,
  handler: (event: HTMLElementEventMap[K]) => void,
  options?: { injector?: Injector; config?: AddEventListenerOptions | boolean },
): () => void;
export function listener(
  element: HTMLElement | ElementRef<HTMLElement> | Document,
  event: string,
  handler: (event: Event) => void,
  options?: { injector?: Injector; config?: AddEventListenerOptions | boolean },
): () => void;
export function listener<K extends keyof HTMLElementEventMap>(
  element: HTMLElement | ElementRef<HTMLElement> | Document,
  event: K | string,
  handler: (event: HTMLElementEventMap[K] | Event) => void,
  options?: { injector?: Injector; config?: AddEventListenerOptions | boolean },
): () => void {
  return runInInjectionContext(options?.injector ?? inject(Injector), () => {
    const ngZone = inject(NgZone);
    const destroyRef = inject(DestroyRef);
    const nativeElement = coerceElement(element);

    // A browser can dispatch an event synchronously while Angular renders, so the
    // handler would inherit the active reactive consumer and any signal write would
    // throw NG0600. Angular wraps its own template listeners the same way.
    const wrappedHandler = ((eventObject: Event) =>
      untracked(() => handler(eventObject))) as EventListener;

    const removeListener = () =>
      nativeElement.removeEventListener(event, wrappedHandler, options?.config);
    destroyRef.onDestroy(removeListener);
    ngZone.runOutsideAngular(() =>
      nativeElement.addEventListener(event, wrappedHandler, options?.config),
    );

    return removeListener;
  });
}

export function onMount(callback: () => void): void {
  const injector = inject(Injector);
  afterRenderEffect(() => runInInjectionContext(injector, callback), { injector });
}

export function onDestroy(callback: () => void): void {
  const destroyRef = inject(DestroyRef);
  destroyRef.onDestroy(callback);
}

/**
 * Previously, with our state approach, we allowed signals to be written directly using their setters.
 * However, with our new approach, we want people to use the appropriate set method instead. This function takes in a writable
 * signal and returns a proxy that warns the user when set is called directly.
 */
export function deprecatedSetter<T>(
  signal: WritableSignal<T>,
  methodName: string,
): WritableSignal<T>;
export function deprecatedSetter<T>(
  signal: Signal<T>,
  methodName: string,
  setter: (value: T) => void,
): WritableSignal<T>;
export function deprecatedSetter<T>(
  signal: Signal<T>,
  methodName: string,
  setter?: (value: T) => void,
): WritableSignal<T> {
  return new Proxy(signal as WritableSignal<T>, {
    get(target, prop) {
      if (prop === 'set') {
        return (value: T) => {
          console.warn(
            `Deprecation warning: Use ${methodName}() instead of setting the value directly.`,
          );
          if (setter) {
            setter(value);
          } else {
            (target as WritableSignal<T>).set(value);
          }
        };
      }
      if (prop === 'update') {
        return (updateFn: (value: T) => T) => {
          console.warn(
            `Deprecation warning: Use ${methodName}() instead of setting the value directly.`,
          );
          const newValue = updateFn(target());
          if (setter) {
            setter(newValue);
          } else {
            (target as WritableSignal<T>).set(newValue);
          }
        };
      }
      if (prop === 'asReadonly') {
        return () => readonlyView(target);
      }
      return target[prop as keyof WritableSignal<T>];
    },
  });
}

/**
 * The source's own read-only view, or the source itself: `deprecatedSetter` accepts a read-only
 * source, which has no `asReadonly` of its own and is already the read-only view.
 */
function readonlyView<T>(source: Signal<T> & { asReadonly?: () => Signal<T> }): Signal<T> {
  return source.asReadonly?.() ?? source;
}

/**
 * A utility function to inject an inherited state from a parent injector. This is useful for cases
 * where a primitive needs to inherit state from a parent primitive, such as in roving focus groups.
 * We could use inject with a forwardRef, but forwardRef returns an any - no thanks...
 */
export function injectInheritedState<T>(
  token: () => InjectionToken<T>,
  injectOptions: InjectOptions = {},
): T | null {
  return (
    inject<T>(
      forwardRef(() => token()),
      { optional: true, skipSelf: true, ...injectOptions },
    ) ?? null
  );
}

export interface Emitter<T> {
  emit(value: T): void;
  asObservable(): Observable<T>;
}

/**
 * An emitter is a simple wrapper around a Subject that ensures
 * that change detection is run when an event is emitted and that
 * the subject is automatically completed when the component is destroyed.
 */
export function emitter<T>({
  injector = inject(Injector),
}: { injector?: Injector } = {}): Emitter<T> {
  return runInInjectionContext(injector, () => {
    const eventEmitter = new Subject<T>();
    const changeDetector = inject(ChangeDetectorRef);

    // Complete the subject on destroy
    onDestroy(() => eventEmitter.complete());

    return {
      emit(value: T): void {
        eventEmitter.next(value);
        queueMicrotask(() => changeDetector.markForCheck());
      },
      asObservable(): Observable<T> {
        return eventEmitter.asObservable();
      },
    };
  });
}

/** One evaluation of a binding: the value it read, or what reading it threw. */
type BindingOutcome = { readonly value: unknown } | { readonly error: unknown };

interface HostBinding {
  /** A new outcome each time the binding's signals change, so an unchanged binding reads the same one. */
  readonly outcome: Signal<BindingOutcome>;
  readonly write: (value: unknown) => void;
  last: BindingOutcome | null;
}

interface HostBindingGroup {
  readonly bindings: HostBinding[];
  /** Bumped when a binding joins, so a group whose effect already ran picks it up. */
  readonly size: WritableSignal<number>;
}

/**
 * The bindings on each primitive's host element. Angular walks every live `afterRenderEffect` on
 * each render, so an effect per binding made a page with thousands of primitives pay for all of
 * them on every render, changed or not. The bindings of one host element share an effect instead:
 * they also share that element's lifecycle, since every directive on an element lives and dies
 * with the view that holds it.
 */
const hostBindingGroups = new WeakMap<HTMLElement, HostBindingGroup>();

/**
 * Writes `read()` with `write` after render, and again whenever the signals it reads change, as an
 * effect of its own would. On the primitive's own host element it joins the element's shared
 * effect; any other element, and the server, keeps an effect of its own.
 * @internal
 */
export function bindingEffect<T>(
  element: ElementRef<HTMLElement>,
  read: () => T,
  write: (value: T) => void,
): void {
  const injector = inject(Injector);
  const host = inject(ElementRef, { optional: true })?.nativeElement;

  if (!isPlatformBrowser(injector.get(PLATFORM_ID)) || host !== element.nativeElement) {
    isomorphicEffect(() => write(read()));
    return;
  }

  const binding: HostBinding = {
    outcome: computed(
      (): BindingOutcome => {
        try {
          return { value: read() };
        } catch (error) {
          return { error };
        }
      },
      { equal: () => false },
    ),
    write: write as (value: unknown) => void,
    last: null,
  };
  const existing = hostBindingGroups.get(host);

  if (existing) {
    existing.bindings.push(binding);
    untracked(() => existing.size.update(size => size + 1));
    return;
  }

  const group: HostBindingGroup = { bindings: [binding], size: signal(1) };
  hostBindingGroups.set(host, group);
  inject(DestroyRef).onDestroy(() => hostBindingGroups.delete(host));

  const errorHandler = injector.get(ErrorHandler);

  afterRenderEffect(() => {
    group.size();

    // Each outcome is handled once: a sibling's change does not rewrite a binding or report its
    // failure again, while a change to its own signals does, even if it throws the same value.
    // A failing binding cannot stop the others, and neither can an ErrorHandler that throws, as
    // reporting waits until every binding has run.
    const failures: unknown[] = [];

    for (const item of group.bindings) {
      const outcome = item.outcome();

      if (outcome === item.last) {
        continue;
      }

      item.last = outcome;

      if ('error' in outcome) {
        failures.push(outcome.error);
        continue;
      }

      try {
        item.write(outcome.value);
      } catch (error) {
        failures.push(error);
      }
    }

    const handlerFailures: unknown[] = [];

    for (const error of failures) {
      try {
        errorHandler.handleError(error);
      } catch (caught) {
        handlerFailures.push(caught);
      }
    }

    if (handlerFailures.length > 0) {
      throw handlerFailures[0];
    }
  });
}

function isomorphicEffect(callback: () => void): void {
  const injector = inject(Injector);
  const platformId = injector.get(PLATFORM_ID);

  if (isPlatformBrowser(platformId)) {
    afterRenderEffect(() => callback());
  } else {
    // On the server, we just run the effect immediately
    effect(() => callback());
  }
}
