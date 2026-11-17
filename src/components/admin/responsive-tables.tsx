import { useEffect } from 'react';

/** Preserve table actions and semantics while labelling phone-sized record lists. */
export function ResponsiveTables() {
  useEffect(() => {
    const root = document.querySelector('.admin-content');
    if (!root) return;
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
            const label = headers[index]?.textContent?.trim() || 'Select';
            if (cell.getAttribute('data-label') !== label) cell.setAttribute('data-label', label);
          });
        });
      });
    };
    labelTables();
    const observer = new MutationObserver(labelTables);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  return null;
}