// Reuses the archived storefront's own React and Button instances (never loads a second React).
import { resolvePriceRequestConfig, validatePriceRequestFields } from '../lib/price-request-config';
import { priceRequestSchema, requiresPriceRequest } from '../lib/price-request';

export function createPriceRequestUI(React: any, runtime: any, Button: any) {
  const h = runtime.jsx, hs = runtime.jsxs;
  return function PriceRequest({ product, fallback, detail = false }: any) {
    const [open, setOpen] = React.useState(false), [busy, setBusy] = React.useState(false), [done, setDone] = React.useState(false);
    const [error, setError] = React.useState(''), [selection, setSelection] = React.useState(null as any);
    const dialog = React.useRef(null), id = React.useRef(''), trigger = React.useRef(null);
    const config = resolvePriceRequestConfig((window as any).CaptainMarineCatalog?.settings?.price_request_form);
    const label = (name: string, fallback: string) => config.labels[name] || fallback;
    const request = requiresPriceRequest(product, selection?.price ?? product.price);
    React.useEffect(() => {
      if (!detail) return;
      const change = (e: any) => { if (e.detail.product_id === product.id) setSelection(e.detail); };
      window.addEventListener('cm-price-selection', change);
      if ((window as any).CMPriceSelection?.product_id === product.id) setSelection((window as any).CMPriceSelection);
      return () => window.removeEventListener('cm-price-selection', change);
    }, [product.id, detail]);
    React.useEffect(() => {
      if (!detail) return;
      const info = document.querySelector('main.product-page .detail-info');
      info?.classList.toggle('cm-price-request-mode', request);
      return () => info?.classList.remove('cm-price-request-mode');
    }, [request, detail]);
    React.useEffect(() => {
      if (!open || !dialog.current) return;
      dialog.current.showModal();
      const previous = document.body.style.overflow; document.body.style.overflow = 'hidden';
      return () => { document.body.style.overflow = previous; trigger.current?.focus(); };
    }, [open]);
    async function submit(e: any) {
      e.preventDefault(); if (busy) return;
      const raw = Object.fromEntries(new FormData(e.currentTarget).entries());
      const fields = Object.fromEntries(config.fields.map(f => [f.id, String(raw['custom_' + f.id] ?? '')]));
      try { validatePriceRequestFields(fields, config); } catch (err) { setError(err instanceof Error ? err.message : 'Please check your details.'); return; }
      const parsed = priceRequestSchema.safeParse({ ...raw, fields, submission_id: id.current, product_id: product.id, variation_id: selection?.variation_id || '' });
      if (!parsed.success) { setError(parsed.error.issues[0]?.message || 'Please check your details.'); return; }
      setBusy(true); setError('');
      try {
        const response = await fetch('/api/public/price-request', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(parsed.data) });
        const body = await response.json();
        if (!response.ok || !body.saved) throw new Error(body.message || 'Unable to send your request. Please try again.');
        setDone(true);
      } catch (err) { setError(err instanceof Error ? err.message : 'Unable to send your request.'); }
      finally { setBusy(false); }
    }
    if (!request) return fallback || null;
    const close = () => { if (!busy) setOpen(false); };
    const field = (name: string, label: string, type = 'text', required = false, maxLength = 60) => hs('label', { className: 'cm-pr-field', children: [h('span', { children: (config.labels[name] || label) + (required ? ' *' : '') }), h('input', { name, type, required, maxLength, ...(name === 'quantity' ? { min: 1, max: 999, step: 1, defaultValue: 1 } : type === 'number' ? { step: 'any' } : {}), autoComplete: name.startsWith('custom_') ? 'off' : name === 'email' ? 'email' : name === 'phone' ? 'tel' : name === 'first_name' ? 'given-name' : 'family-name' })] });
    return hs(React.Fragment, { children: [
      hs(Button, { type: 'button', variant: 'outline', className: detail ? 'cm-request-price detail-cart' : 'cm-request-price', ref: trigger, onClick: () => { id.current = crypto.randomUUID(); setDone(false); setError(''); setOpen(true); }, children: [h('span', { 'aria-hidden': true, children: '▤' }), ' Request Price'] }),
      open && hs('dialog', { className: 'cm-price-dialog', ref: dialog, 'aria-labelledby': 'cm-pr-title-' + product.id, onCancel: (e: any) => { e.preventDefault(); close(); }, onClick: (e: any) => { if (e.target === e.currentTarget) { const r=e.currentTarget.getBoundingClientRect(); if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) close(); } }, children: [
        h(Button, { type: 'button', variant: 'ghost', size: 'icon', className: 'cm-pr-close', 'aria-label': 'Close price request', disabled: busy, onClick: close, children: '×' }),
        h('img', { className: 'cm-pr-logo', src: '/images/captain-marine-logo.jpg', alt: 'Captain Marine UAE', width: 240, height: 80 }),
        h('p', { className: 'cm-pr-kicker', children: done ? 'REQUEST RECEIVED' : config.kicker }),
        h('h2', { id: 'cm-pr-title-' + product.id, children: done ? 'Thank you for your request' : config.title }),
        !done && hs('div', { className: 'cm-pr-product', children: [
          (selection?.image_url || product.image_url) && h('img', { src: selection?.image_url || product.image_url, alt: '', width: 76, height: 76, decoding: 'async' }),
          hs('div', { children: [product.brand && h('span', { className: 'cm-pr-product-brand', children: product.brand }), h('h3', { children: product.name }), selection?.label && h('p', { className: 'cm-pr-option', children: selection.label })] })
        ] }),
        done ? hs('div', { className: 'cm-pr-success', role: 'status', children: [h('span', { className: 'cm-pr-check', 'aria-hidden': true, children: h('svg', { width: 32, height: 32, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, children: h('path', { d: 'm5 12 4 4L19 6' }) }) }), h('h3', { children: product.name }), h('p', { children: 'Your price request has been received. Our team will review your requirements and assist you as soon as possible.' }), h('p', { className: 'cm-pr-reference', children: 'Reference: ' + id.current }), h(Button, { type: 'button', variant: 'marine', className: 'cm-pr-continue', onClick: close, children: 'Continue browsing →' })] }) : hs('form', { onSubmit: submit, className: 'cm-pr-form', children: [
          hs('div', { className: 'cm-pr-fields', children: [field('first_name', 'First name', 'text', true), field('last_name', 'Last name', 'text', true), field('email', 'Your email', 'email', true, 200), field('phone', 'Mobile number', 'tel', true, 30), field('quantity', 'Quantity', 'number', true), ...config.fields.map(f => f.type === 'textarea' ? hs('label', { className: 'cm-pr-field cm-pr-wide', children: [h('span', { children: f.label + ' *' }), h('textarea', { name: 'custom_' + f.id, required: true, rows: 3, maxLength: 2000 })] }, f.id) : field('custom_' + f.id, f.label, f.type, true, 2000)), hs('label', { className: 'cm-pr-field cm-pr-wide', children: [h('span', { children: label('comments', 'Comments (optional)') }), h('textarea', { name: 'comments', rows: 3, maxLength: 2000 })] })] }),
          h('input', { name: 'website', className: 'cm-pr-honeypot', tabIndex: -1, autoComplete: 'off', 'aria-hidden': true }),
          error && h('p', { className: 'cm-pr-error', role: 'alert', children: error }),
          h(Button, { variant: 'marine', disabled: busy, className: 'cm-pr-submit', children: busy ? 'Sending request…' : config.button }),
        ] }),
      ] }),
    ] });
  };
}

export { requiresPriceRequest };