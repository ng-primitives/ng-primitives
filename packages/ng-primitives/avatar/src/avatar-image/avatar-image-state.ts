import { ngpVisuallyHidden } from 'ng-primitives/a11y';
import { injectElementRef } from 'ng-primitives/internal';
import { createPrimitive, listener, onDestroy } from 'ng-primitives/state';
import { injectAvatarState, NgpAvatarStatus } from '../avatar/avatar-state';

export interface NgpAvatarImageState {}

export interface NgpAvatarImageProps {}

export const [
  NgpAvatarImageStateToken,
  ngpAvatarImage,
  injectAvatarImageState,
  provideAvatarImageState,
] = createPrimitive('NgpAvatarImage', ({}: NgpAvatarImageProps) => {
  const avatar = injectAvatarState();
  const element = injectElementRef<HTMLImageElement>();
  const visuallyHidden = ngpVisuallyHidden({});

  avatar().registerImage(element.nativeElement);

  // initially mark the avatar as loading
  setStatus(NgpAvatarStatus.Loading);

  // if there is no src, we can report this as an error
  if (!element.nativeElement.src) {
    setStatus(NgpAvatarStatus.Error);
  }

  // if the image has already loaded, we can report this to the avatar. `complete` is also true
  // for an image with no src or one that failed to load, so we additionally require a decoded
  // image (naturalWidth > 0) to distinguish a genuine load from an error state.
  if (element.nativeElement.complete && element.nativeElement.naturalWidth > 0) {
    setStatus(NgpAvatarStatus.Loaded);
  }

  // host listeners
  listener(element, 'load', () => setStatus(NgpAvatarStatus.Loaded));
  listener(element, 'error', () => setStatus(NgpAvatarStatus.Error));

  // without an image the avatar is idle again, so a removed image does not leave it `loaded`
  // and keep the fallback hidden
  onDestroy(() => avatar().unregisterImage(element.nativeElement));

  function setStatus(state: NgpAvatarStatus) {
    avatar().setStatus(state);
    visuallyHidden.setVisibility(state === NgpAvatarStatus.Loaded);
  }

  return {} satisfies NgpAvatarImageState;
});
