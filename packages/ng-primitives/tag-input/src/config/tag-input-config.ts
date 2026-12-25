import { InjectionToken, Provider, inject } from '@angular/core';

export interface NgpTagInputConfig {
  /**
   * Builds the accessible name of a remove button from its tag.
   * @default tag => `Remove ${tag}`
   */
  removeLabel: (tag: string) => string;
  /**
   * The description of a tag that can be removed, which tells how. An empty text leaves it out.
   * @default 'Press Delete or Backspace to remove.'
   */
  removeDescription: string;
}

export const defaultTagInputConfig: NgpTagInputConfig = {
  removeLabel: tag => `Remove ${tag}`,
  removeDescription: 'Press Delete or Backspace to remove.',
};

export const NgpTagInputConfigToken = new InjectionToken<NgpTagInputConfig>(
  'NgpTagInputConfigToken',
);

/**
 * Provide the default TagInput configuration
 * @param config The TagInput configuration
 * @returns The provider
 */
export function provideTagInputConfig(config: Partial<NgpTagInputConfig>): Provider[] {
  return [
    {
      provide: NgpTagInputConfigToken,
      useValue: { ...defaultTagInputConfig, ...config },
    },
  ];
}

/**
 * Inject the TagInput configuration
 * @returns The global TagInput configuration
 */
export function injectTagInputConfig(): NgpTagInputConfig {
  return inject(NgpTagInputConfigToken, { optional: true }) ?? defaultTagInputConfig;
}
