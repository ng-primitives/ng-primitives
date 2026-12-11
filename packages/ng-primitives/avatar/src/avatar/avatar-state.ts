import { signal, Signal } from '@angular/core';
import { injectElementRef } from 'ng-primitives/internal';
import { createPrimitive, dataBinding } from 'ng-primitives/state';

export interface NgpAvatarState {
  /**
   * The avatar status.
   */
  status: Signal<NgpAvatarStatus>;

  /**
   * Set the avatar status.
   */
  setStatus(status: NgpAvatarStatus): void;

  /**
   * Make the image the one whose removal resets the avatar to idle.
   * @internal
   */
  registerImage(image: HTMLElement): void;

  /**
   * Reset the avatar to idle, unless another image has already replaced this one.
   * @internal
   */
  unregisterImage(image: HTMLElement): void;
}

export interface NgpAvatarProps {}

export const [NgpAvatarStateToken, ngpAvatar, injectAvatarState, provideAvatarState] =
  createPrimitive('NgpAvatar', ({}: NgpAvatarProps) => {
    const element = injectElementRef();
    const status = signal(NgpAvatarStatus.Idle);

    // Host bindings
    dataBinding(element, 'data-status', status);

    function setStatus(newStatus: NgpAvatarStatus): void {
      status.set(newStatus);
    }

    // A keyed swap creates the new image before it destroys the old one, so only the current
    // image may reset the status.
    let currentImage: HTMLElement | null = null;

    function registerImage(image: HTMLElement): void {
      currentImage = image;
    }

    function unregisterImage(image: HTMLElement): void {
      if (currentImage === image) {
        currentImage = null;
        status.set(NgpAvatarStatus.Idle);
      }
    }

    return {
      status,
      setStatus,
      registerImage,
      unregisterImage,
    } satisfies NgpAvatarState;
  });

export enum NgpAvatarStatus {
  Idle = 'idle',
  Loading = 'loading',
  Loaded = 'loaded',
  Error = 'error',
}
