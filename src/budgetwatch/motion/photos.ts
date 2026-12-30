import type { Loop } from './loop';
import { smooth } from './presence';

/**
 * The photos arrive with the scroll and leave the same way: `--in` runs from 0 to 1 while the photo's top comes up from
 * the foot of the window to its middle. Their edges move by CSS alone (art/bubbles.css), and only while the photo is in
 * the window (`data-near`) and the page does not scroll (`data-scrolling` on the root): that keeps scrolling smooth.
 */
export function startPhotos({ now, each, onLayout }: Loop) {
  const photos = [...document.querySelectorAll<HTMLElement>('.photo')].map((element) => ({ element, shape: element.querySelector<HTMLElement>('.photo-shape')!, top: 0, last: '' }));
  if (!photos.length) return;
  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) target.closest('.photo')!.toggleAttribute('data-near', isIntersecting);
  });
  for (const { shape } of photos) observer.observe(shape);

  onLayout(() => {
    for (const photo of photos) {
      // The place of the shape in the layout, without the scale it has at this moment.
      let top = 0;
      for (let at: HTMLElement | null = photo.shape; at; at = at.offsetParent as HTMLElement | null) top += at.offsetTop;
      photo.top = top;
    }
  });
  let scrolling = false;
  each(() => {
    if (now.scrolling !== scrolling) {
      scrolling = now.scrolling;
      document.documentElement.toggleAttribute('data-scrolling', scrolling);
    }
    for (const photo of photos) {
      const text = smooth((now.y + now.height * 1.02 - photo.top) / (now.height * 0.5)).toFixed(3);
      if (text === photo.last) continue;
      photo.last = text;
      photo.element.style.setProperty('--in', text);
    }
    return scrolling;
  });
}
