// Reuse the saved storefront's React and Button, not a second runtime.
export function brandDropdownFactory(React, jsx, Button, Chevron) {
  return function Brands({ options, selected, counts, onToggle }) {
    const [open, setOpen] = React.useState(false);
    const [query, setQuery] = React.useState('');
    const search = React.useDeferredValue(query.trim().toLowerCase());
    const available = [...new Set([...options, ...selected])];
    return jsx.jsxs('div', { className: 'cm-brand-dropdown', children: [
      jsx.jsxs(Button, { variant: 'outline', className: 'cm-brand-trigger', 'aria-expanded': open, onClick: () => setOpen(!open), children: [
        jsx.jsx('span', { children: 'Brands' }),
        jsx.jsx('span', { className: 'cm-brand-total', children: selected.length || available.length }),
        jsx.jsx(Chevron, { className: open ? 'cm-brand-chevron is-open' : 'cm-brand-chevron' })
      ] }),
      selected.length > 0 && jsx.jsx('div', { className: 'cm-brand-selected', children: selected.map(name => jsx.jsxs(Button, { variant: 'ghost', className: 'cm-brand-chip', onClick: () => onToggle(name), 'aria-label': `Remove ${name}`, children: [name, ' ×'] }, name)) }),
      open && jsx.jsxs('div', { className: 'cm-brand-panel', children: [
        available.length > 8 && jsx.jsx('input', { type: 'search', value: query, onChange: e => setQuery(e.target.value), placeholder: 'Search brands', 'aria-label': 'Search brands' }),
        jsx.jsx('div', { className: 'cm-brand-options', children: available.filter(name => name.toLowerCase().includes(search)).map(name => jsx.jsxs('label', { children: [jsx.jsx('input', { type: 'checkbox', checked: selected.includes(name), onChange: () => onToggle(name) }), jsx.jsx('span', { children: name }), jsx.jsx('small', { children: counts.get(name) || 0 })] }, name)) }),
        !available.some(name => name.toLowerCase().includes(search)) && jsx.jsx('p', { children: 'No brands found' })
      ] })
    ] });
  };
}