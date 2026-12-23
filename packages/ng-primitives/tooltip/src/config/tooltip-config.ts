import { InjectionToken, Provider, inject } from '@angular/core';
import { NgpFlip, NgpOffset, NgpPlacement, NgpShift } from 'ng-primitives/portal';

export interface NgpTooltipConfig {
  /**
   * Define the offset of the tooltip relative to the trigger.
   * Can be a number (applies to mainAxis) or an object with mainAxis, crossAxis, and alignmentAxis.
   * @default 4
   */
  offset: NgpOffset;

  /**
   * Define the placement of the tooltip relative to the trigger.
   * @default 'top'
   */
  placement: NgpPlacement;

  /**
   * Define the delay before the tooltip is shown on hover or by `show()`. Keyboard,
   * screen-reader and programmatic focus skip it.
   * @default 0
   */
  showDelay: number;

  /**
   * Define the delay before the tooltip is hidden.
   * @default 500
   */
  hideDelay: number;

  /**
   * Define whether the tooltip should flip when there is not enough space for the tooltip.
   * Can be a boolean to enable/disable, or an object with padding and fallbackPlacements options.
   * @default true
   */
  flip: NgpFlip;

  /**
   * Define the container element or selector into which the tooltip should be attached.
   * @default 'body'
   */
  container: HTMLElement | string | null;

  /**
   * Whether the tooltip should only show when the trigger element overflows.
   * @default false
   */
  showOnOverflow: boolean;

  /**
   * Whether to use the text content of the trigger element as the tooltip content.
   * @default true
   */
  useTextContent: boolean;

  /**
   * Configure shift behavior to keep the tooltip in view.
   * Can be a boolean to enable/disable, or an object with padding and limiter options.
   * @default undefined (enabled by default in overlay)
   */
  shift: NgpShift;

  /**
   * Whether to track the trigger element position on every animation frame.
   * Useful for moving elements like slider thumbs.
   * @default false
   */
  trackPosition: boolean;

  /**
   * Defines how the tooltip behaves when the window is scrolled.
   * @default 'reposition'
   */
  scrollBehavior: 'reposition' | 'close';

  /**
   * Cooldown duration in milliseconds.
   * When moving from one tooltip to another within this duration,
   * the showDelay is skipped for the new tooltip.
   * @default 300
   */
  cooldown: number;

  /**
   * Whether hovering the tooltip content keeps it open while moving from the trigger.
   * @default false
   */
  hoverableContent: boolean;

  /**
   * Whether pressing the trigger closes the tooltip, including one still waiting for its show
   * delay. A press is a pointer down, or Enter or Space outside a text field.
   * @default false
   */
  closeOnPress: boolean;
}

export const defaultTooltipConfig: NgpTooltipConfig = {
  offset: 4,
  placement: 'top',
  showDelay: 0,
  hideDelay: 500,
  flip: true,
  container: 'body',
  showOnOverflow: false,
  useTextContent: true,
  shift: undefined,
  trackPosition: false,
  scrollBehavior: 'reposition',
  cooldown: 300,
  hoverableContent: false,
  closeOnPress: false,
};

export const NgpTooltipConfigToken = new InjectionToken<NgpTooltipConfig>('NgpTooltipConfigToken');

/**
 * Provide the default Tooltip configuration
 * @param config The Tooltip configuration
 * @returns The provider
 */
export function provideTooltipConfig(config: Partial<NgpTooltipConfig>): Provider[] {
  return [
    {
      provide: NgpTooltipConfigToken,
      useValue: { ...defaultTooltipConfig, ...config },
    },
  ];
}

/**
 * Inject the Tooltip configuration
 * @returns The global Tooltip configuration
 */
export function injectTooltipConfig(): NgpTooltipConfig {
  return inject(NgpTooltipConfigToken, { optional: true }) ?? defaultTooltipConfig;
}
