// Reuse the saved storefront's React and Button, not a second runtime.
function filterHeader(jsx, Button, Chevron, title, total, open, toggle, panelId) {
  return jsx.jsxs(Button, { variant: 'outline', className: 'cm-brand-trigger', 'aria-expanded': open, 'aria-controls': panelId, onClick: toggle, children: [
    jsx.jsx('span', { className: 'cm-filter-symbol', 'aria-hidden': true, children: title === 'Brands' ? '◈' : '▦' }),
    jsx.jsx('span', { className: 'cm-filter-title', children: title }),
    jsx.jsx('span', { className: 'cm-brand-total', children: total }),
    jsx.jsx(Chevron, { className: open ? 'cm-brand-chevron is-open' : 'cm-brand-chevron' })
  ] });
}
export function brandDropdownFactory(React, jsx, Button, Chevron) {
  return function Brands({ options, selected, counts, onToggle }) {
    const [open, setOpen] = React.useState(false);
    const [query, setQuery] = React.useState('');
    const panelId = React.useId();
    const search = React.useDeferredValue(query.trim().toLowerCase());
    const available = React.useMemo(() => [...new Set([...options, ...selected])], [options, selected]);
    const matches = React.useMemo(() => available.filter(name => name.toLowerCase().includes(search)), [available, search]);
    return jsx.jsxs('div', { className: 'cm-brand-dropdown', onKeyDown: e => { if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); e.currentTarget.querySelector('.cm-brand-trigger')?.focus(); } }, children: [
      filterHeader(jsx, Button, Chevron, 'Brands', selected.length || available.length, open, () => setOpen(!open), panelId),
      selected.length > 0 && jsx.jsx('div', { className: 'cm-brand-selected', children: selected.map(name => jsx.jsxs(Button, { variant: 'ghost', className: 'cm-brand-chip', onClick: () => onToggle(name), 'aria-label': `Remove ${name}`, children: [name, ' ×'] }, name)) }),
      open && jsx.jsxs('div', { id: panelId, className: 'cm-brand-panel', children: [
        jsx.jsx('input', { type: 'search', value: query, onChange: e => setQuery(e.target.value), placeholder: 'Search brands', 'aria-label': 'Search brands' }),
        jsx.jsx('div', { className: 'cm-brand-options', children: matches.map(name => jsx.jsxs('label', { className: selected.includes(name) ? 'is-selected' : '', children: [jsx.jsx('input', { type: 'checkbox', checked: selected.includes(name), onChange: () => onToggle(name) }), jsx.jsx('span', { children: name }), jsx.jsx('small', { children: counts.get(name) || 0 })] }, name)) }),
        !matches.length && jsx.jsx('p', { className: 'cm-filter-empty', children: 'No brands found' })
      ] })
    ] });
  };
}
export function categoryDropdownFactory(React, jsx, Button, Chevron) {
  return function Categories({ options, selected, index, expanded, onExpand, onSelect, total }) {
    const [open, setOpen] = React.useState(false);
    const [query, setQuery] = React.useState('');
    const panelId = React.useId();
    const search = React.useDeferredValue(query.trim().toLowerCase());
    const roots = React.useMemo(() => { const ids = new Set(options.map(c => c.id)); return options.filter(c => !c.parent_id || !ids.has(c.parent_id)); }, [options]);
    const matches = React.useMemo(() => options.filter(c => c.name.toLowerCase().includes(search)), [options, search]);
    const row = (category, flat = false) => {
      const children = index.children.get(category.id) || [];
      const isExpanded = expanded.includes(category.id);
      return jsx.jsxs('div', { className: 'cm-category-branch', children: [
        jsx.jsxs('div', { className: `cm-category-row ${selected?.id === category.id ? 'active' : ''}`, children: [
          jsx.jsxs(Button, { variant: 'ghost', className: 'cm-category-select', 'aria-pressed': selected?.id === category.id, onClick: () => onSelect(category.slug), children: [jsx.jsx('span', { children: category.name }), jsx.jsx('small', { children: index.counts.get(category.id) || 0 })] }),
          !flat && children.length > 0 && jsx.jsx(Button, { variant: 'ghost', size: 'icon', className: 'cm-category-toggle', 'aria-label': `Subcategories of ${category.name}`, 'aria-expanded': isExpanded, onClick: () => onExpand(values => values.includes(category.id) ? values.filter(id => id !== category.id) : [...values, category.id]), children: jsx.jsx(Chevron, {}) })
        ] }),
        !flat && isExpanded && jsx.jsx('div', { className: 'cm-category-children', children: children.map(c => row(c)) })
      ] }, category.id);
    };
    return jsx.jsxs('div', { className: 'cm-brand-dropdown cm-category-dropdown', onKeyDown: e => { if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); e.currentTarget.querySelector('.cm-brand-trigger')?.focus(); } }, children: [
      filterHeader(jsx, Button, Chevron, 'Categories', options.length, open, () => setOpen(!open), panelId),
      selected && jsx.jsx('div', { className: 'cm-brand-selected', children: jsx.jsxs(Button, { variant: 'ghost', className: 'cm-brand-chip', onClick: () => onSelect(''), 'aria-label': `Remove ${selected.name}`, children: [selected.name, ' ×'] }) }),
      open && jsx.jsxs('div', { id: panelId, className: 'cm-brand-panel', children: [
        jsx.jsx('input', { type: 'search', value: query, onChange: e => setQuery(e.target.value), placeholder: 'Search categories', 'aria-label': 'Search categories' }),
        jsx.jsxs(Button, { variant: 'ghost', className: `cm-category-all ${selected ? '' : 'active'}`, onClick: () => onSelect(''), children: [jsx.jsx('span', { children: 'All products' }), jsx.jsx('small', { children: total })] }),
        jsx.jsx('div', { className: 'cm-brand-options cm-category-options', children: search ? matches.map(c => row(c, true)) : roots.map(c => row(c)) }),
        search && !matches.length && jsx.jsx('p', { className: 'cm-filter-empty', children: 'No categories found' })
      ] })
    ] });
  };
}
