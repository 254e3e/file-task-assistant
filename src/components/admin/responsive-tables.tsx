import { useEffect } from 'react';

const COMPACT_TEXT = 18;

/**
 * Preserve table actions and semantics while switching record tables to labelled
 * cards whenever the available admin area is narrower than the table needs.
 */
export function ResponsiveTables() {
  useEffect(() => {
    const root = document.querySelector('.admin-content');
    if (!root) return;
    let frame = 0;
    let labelFrame = 0;
    const layout = () => {
      frame = 0;
      const phone = window.innerWidth < 768;
      root.querySelectorAll<HTMLTableElement>('table.admin-record-table').forEach(table => {
        const box = table.parentElement;
        if (!box) return;
        const available = box.clientWidth;
        const cards = table.hasAttribute('data-cards');
        if (!cards) {
          const need = Math.max(table.scrollWidth, parseFloat(getComputedStyle(table).minWidth) || 0);
          table.dataset['need'] = String(Math.ceil(need));
          if (phone || need > available + 1) table.setAttribute('data-cards', '');
        } else if (!phone && available >= Number(table.dataset['need'] || Infinity)) {
          table.removeAttribute('data-cards');
          // Re-measure as a table in case rows changed while shown as cards.
          if (table.scrollWidth > box.clientWidth + 1) table.setAttribute('data-cards', '');
        }
      });
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(layout); };
    const labelTables = () => {
      document.querySelectorAll('[role="dialog"], [role="alertdialog"]').forEach(dialog => dialog.classList.add('admin-theme'));
      root.querySelectorAll('table').forEach(table => {
        const headers = Array.from(table.querySelectorAll('thead th'));
        if (!headers.length) return;
        table.classList.add('admin-record-table');
        table.setAttribute('role', 'table');
        table.querySelectorAll('thead, tbody').forEach(group => group.setAttribute('role', 'rowgroup'));
        headers.forEach(header => header.setAttribute('role', 'columnheader'));
        table.querySelectorAll('tr').forEach(row => row.setAttribute('role', 'row'));
        table.querySelectorAll('tbody tr').forEach(row => {
          Array.from(row.children).forEach((cell, index) => {
            cell.setAttribute('role', 'cell');
            const label = headers[index]?.textContent?.trim() || (cell.querySelector('input[type="checkbox"], [role="checkbox"]') ? 'Select' : 'Actions');
            if (cell.getAttribute('data-label') !== label) cell.setAttribute('data-label', label);
            // Prices, statuses and short codes stay on one line instead of breaking mid-value.
            const text = cell.textContent?.trim() ?? '';
            const compact = text.length > 0 && text.length <= COMPACT_TEXT;
            if (compact !== cell.hasAttribute('data-compact')) cell.toggleAttribute('data-compact', compact);
          });
        });
      });
      schedule();
    };
    labelTables();
    const observer = new MutationObserver(records => {
      const relevant = records.some(record => root.contains(record.target) || Array.from(record.addedNodes).some(node => node instanceof Element && (node.matches('[role="dialog"], [role="alertdialog"]') || node.querySelector('[role="dialog"], [role="alertdialog"]'))));
      if (relevant && !labelFrame) labelFrame = requestAnimationFrame(() => { labelFrame = 0; labelTables(); });
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    const resize = new ResizeObserver(schedule);
    resize.observe(root);
    window.addEventListener('resize', schedule);
    return () => { observer.disconnect(); resize.disconnect(); window.removeEventListener('resize', schedule); if (frame) cancelAnimationFrame(frame); if (labelFrame) cancelAnimationFrame(labelFrame); };
  }, []);
  return null;
}
