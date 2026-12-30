import { startCharts } from './charts';
import { startField, startGrain } from './field';
import { startHorizon } from './horizon';
import { startLand } from './land';
import { startLights } from './lights';
import { startLoop, type Loop } from './loop';
import { startObjects } from './objects';
import { readPalette } from './palette';
import { startPhotos } from './photos';
import { startPlays } from './presence';
import { startRegions } from './regions';
import { startWays } from './road';
import { startScrollScenes } from './scroll';
import { startType } from './type';
import { startWheel } from './wheel';

function startPauseButton(loop: Loop) {
  const button = document.querySelector<HTMLButtonElement>('.bw-pause');
  const label = button?.querySelector('span');
  if (!button || !label) return;
  button.hidden = false;
  button.addEventListener('click', () => {
    const paused = !loop.now.paused;
    document.documentElement.toggleAttribute('data-paused', paused);
    label.textContent = paused ? 'Play motion' : 'Pause motion';
    loop.setPaused(paused);
  });
}

/**
 * Brings the page to life. The HTML and CSS are the finished page, so nothing here is needed to read
 * it. With reduced motion the drawings appear finished and still, and only the bars answer.
 */
export function startMotion() {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  startCharts();
  startRegions(still);
  if (!document.querySelector('[data-field]')) return;
  const palette = readPalette();
  const loop = startLoop(still);
  if (!still) {
    startPauseButton(loop);
    startWheel(loop);
    startPlays(loop);
    startScrollScenes(loop);
    startPhotos(loop);
    startType(loop);
  }
  startWays(loop, palette);
  startObjects(loop, palette);
  startLights(loop, palette);
  startLand(loop, palette);
  startHorizon(loop, palette);
  document.documentElement.dataset.motion = '';
  // The words and the still field come first.
  const later = window.requestIdleCallback ?? ((run: () => void) => window.setTimeout(run, 200));
  const begin = () => later(() => {
    startGrain(palette);
    if (!still) later(() => startField(loop, palette));
  });
  if (document.readyState === 'complete') begin();
  else window.addEventListener('load', begin);
}
