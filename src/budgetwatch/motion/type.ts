import type { Loop } from './loop';

/**
 * Moves the light in the large words (.lit-type in art/type.css) as they pass through the window, and
 * gives the largest ones a thin wireframe body behind their face. Without this script the light rests.
 */
export function startType({ now, each, onLayout }: Loop) {
  for (const element of document.querySelectorAll<HTMLElement>('[data-deep]')) {
    const body = document.createElement('span');
    body.className = 'bw-deep';
    body.setAttribute('aria-hidden', 'true');
    body.innerHTML = element.innerHTML;
    body.querySelectorAll('[data-question]').forEach((mark) => mark.removeAttribute('data-question'));
    body.querySelectorAll('.lit-type').forEach((word) => word.classList.remove('lit-type'));
    element.append(body);
  }

  let words: Array<{ element: HTMLElement; body: HTMLElement | null; top: number; height: number; last: string }> = [];
  onLayout(() => {
    words = [...document.querySelectorAll<HTMLElement>('.lit-type')].map((element) => {
      const { top, height } = element.getBoundingClientRect();
      return { element, body: element.closest<HTMLElement>('[data-deep]'), top: top + window.scrollY, height, last: '' };
    });
  });
  let waited = 0;
  each((seconds) => {
    waited += seconds;
    if (waited < 1 / 32) return true;
    waited = 0;
    for (const word of words) {
      const middle = (word.top + word.height / 2 - now.y) / now.height;
      if (middle < -0.4 || middle > 1.4) continue;
      const light = Math.max(0, Math.min(1, 1.05 - middle * 1.1 + Math.sin(now.time * 0.3 + word.top) * 0.14)).toFixed(3);
      if (light === word.last) continue;
      word.last = light;
      word.element.style.setProperty('--light', light);
      word.body?.style.setProperty('--light', light);
    }
    return false;
  });
}
