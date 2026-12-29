/**
 * Press a bar and a thin line drops from its end across the other bars of the same chart. Press the
 * court-ordered return and it slides off, so the rest can be compared with the bars below. Press
 * again to undo. Every label and amount stays visible in both positions.
 */
export function startCharts() {
  for (const chart of document.querySelectorAll<HTMLElement>('[data-compare]')) {
    const bars = [...chart.querySelectorAll<HTMLButtonElement>('button[data-bar]')];
    for (const bar of bars) {
      bar.addEventListener('click', () => {
        const on = bar.getAttribute('aria-pressed') !== 'true';
        if ('returned' in bar.dataset) {
          bar.setAttribute('aria-pressed', String(on));
          chart.toggleAttribute('data-apart', on);
          return;
        }
        for (const other of bars) if (!('returned' in other.dataset)) other.setAttribute('aria-pressed', String(other === bar && on));
        chart.toggleAttribute('data-guided', on);
        chart.style.setProperty('--bw-guide', bar.style.getPropertyValue('--bw-share'));
      });
    }
  }
}
