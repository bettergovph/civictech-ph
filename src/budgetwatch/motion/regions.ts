/**
 * The regions list. A press on a row opens the sum behind its amount and closes the one before. The two
 * buttons sort the list; the rows move to their new places, or are simply there for readers who asked
 * for less motion.
 */
export function startRegions(still: boolean) {
  const chart = document.querySelector<HTMLElement>('[data-regions]');
  const table = chart?.querySelector('table');
  if (!chart || !table) return;
  const rows = [...table.querySelectorAll<HTMLElement>('[data-region]')];

  const show = (row: HTMLElement, open: boolean) => {
    row.querySelector('button')!.setAttribute('aria-expanded', String(open));
    row.querySelector('.bw-s4-sum')!.toggleAttribute('data-closed', !open);
  };
  for (const row of rows) {
    row.querySelector('button')!.addEventListener('click', () => {
      const open = row.querySelector('button')!.getAttribute('aria-expanded') !== 'true';
      for (const other of rows) show(other, other === row && open);
    });
  }

  const sorting = chart.querySelector<HTMLElement>('.bw-s4-sort')!;
  sorting.hidden = false;
  const byMoney = [...rows].sort((a, b) => Number(b.dataset.money) - Number(a.dataset.money));
  const buttons = [...sorting.querySelectorAll('button')];
  for (const button of buttons) {
    button.addEventListener('click', () => {
      const before = new Map(rows.map((row) => [row, row.getBoundingClientRect().top]));
      table.append(...(button.dataset.sort === 'money' ? byMoney : rows));
      for (const other of buttons) other.setAttribute('aria-pressed', String(other === button));
      if (still) return;
      for (const row of rows) {
        const moved = before.get(row)! - row.getBoundingClientRect().top;
        if (moved) row.animate([{ transform: `translateY(${moved}px)` }, { transform: 'none' }], { duration: 700, easing: 'cubic-bezier(0.3, 0.7, 0.2, 1)' });
      }
    });
  }
}
