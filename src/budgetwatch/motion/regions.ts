/**
 * The regions list. A press on a row opens the sum behind its amount and closes the one before. The two
 * buttons sort the list; the rows move to their new places, or are simply there for readers who asked
 * for less motion. The text above the list changes in the same step, and screen readers hear the new one.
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
  const texts = [...document.querySelectorAll<HTMLElement>('[data-order]')];
  const spoken = chart.querySelector<HTMLElement>('[data-order-spoken]')!;
  let order = 'poverty';
  let quiet = 0;
  for (const button of buttons) {
    button.addEventListener('click', () => {
      if (button.dataset.sort === order) return;
      order = button.dataset.sort!;
      const before = new Map(rows.map((row) => [row, row.getBoundingClientRect().top]));
      table.append(...(button.dataset.sort === 'money' ? byMoney : rows));
      for (const other of buttons) other.setAttribute('aria-pressed', String(other === button));
      for (const text of texts) text.hidden = text.dataset.order !== order;
      spoken.textContent = texts.find((text) => !text.hidden)!.textContent;
      window.clearTimeout(quiet);
      quiet = window.setTimeout(() => { spoken.textContent = ''; }, 8000);
      if (still) return;
      for (const row of rows) {
        const moved = before.get(row)! - row.getBoundingClientRect().top;
        if (moved) row.animate([{ transform: `translateY(${moved}px)` }, { transform: 'none' }], { duration: 700, easing: 'cubic-bezier(0.3, 0.7, 0.2, 1)' });
      }
    });
  }
}
