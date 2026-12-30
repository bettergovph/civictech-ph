import type { PhotoId } from '../photos';

/** The lines behind and in front of a photo, as the inside of an <svg> that is as large as the photo. */
export function behindPhoto(id: PhotoId): string;
export function beforePhoto(id: PhotoId): string;
