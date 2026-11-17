import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { ChevronRight, Inbox } from 'lucide-react';
import { cn } from '@/lib/utils';
import { csvCell } from '@/lib/csv-export';

export const aed = (n: number) => `AED ${Number(n || 0).toLocaleString('en-AE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const fmtDate = (s?: string | null) => (s ? new Date(s).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');

export function PageHeader({ title, subtitle, crumbs, actions }: { title: string; subtitle?: string; crumbs?: { label: string; to?: string }[]; actions?: ReactNode }) {
  return (
    <div className="admin-page-header mb-6 grid min-w-0 grid-cols-[minmax(0,1fr)] items-end gap-4 xl:flex xl:flex-wrap xl:justify-between">
      <div className="min-w-0">
        {crumbs && (
          <nav className="mb-1 flex flex-wrap items-center gap-1 text-xs text-muted-foreground" aria-label="Breadcrumb">
            <Link to="/admin" className="hover:text-primary">Dashboard</Link>
            {crumbs.map((c) => (
              <span key={c.label} className="flex items-center gap-1"><ChevronRight className="h-3 w-3" />{c.to ? <Link to={c.to} className="hover:text-primary">{c.label}</Link> : <span className="text-foreground">{c.label}</span>}</span>
            ))}
          </nav>
        )}
        <h1 className="break-words text-2xl font-bold md:text-[28px]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="admin-page-actions flex min-w-0 max-w-full flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, icon, action, children, className }: { title?: string; icon?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('admin-panel min-w-0 rounded-2xl border bg-card p-3 shadow-admin sm:p-5', className)}>
      {title && (
        <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <h2 className="flex min-w-0 items-center gap-2 text-base font-semibold">{icon}{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

const tones: Record<string, string> = {
  orange: 'bg-primary/12 text-primary', green: 'bg-success/12 text-success', blue: 'bg-info/12 text-info',
  yellow: 'bg-warning/20 text-accent-foreground', red: 'bg-destructive/12 text-destructive', slate: 'bg-muted text-muted-foreground',
};
export function Tone({ tone, children, className }: { tone: keyof typeof tones | string; children: ReactNode; className?: string }) {
  return <span className={cn('inline-flex items-center justify-center rounded-xl', tones[tone] ?? tones['slate'], className)}>{children}</span>;
}

export function StatCard({ label, value, icon, tone, hint }: { label: string; value: ReactNode; icon: ReactNode; tone: string; hint?: string }) {
  return (
    <div className="flex min-w-0 items-center gap-4 rounded-2xl border bg-card p-4 shadow-admin transition hover:-translate-y-0.5">
      <Tone tone={tone} className="h-12 w-12 shrink-0">{icon}</Tone>
      <div className="min-w-0">
        <p className="truncate text-xs font-medium text-muted-foreground">{label}</p>
        <p className="truncate text-xl font-bold">{value}</p>
        {hint && <p className="truncate text-[11px] text-muted-foreground">{hint}</p>}
      </div>
    </div>
  );
}

const statusTone: Record<string, string> = { pending: 'yellow', confirmed: 'blue', processing: 'blue', shipped: 'blue', delivered: 'green', cancelled: 'red', returned: 'red', refunded: 'slate', paid: 'green', unpaid: 'yellow' };
export function StatusBadge({ status }: { status: string }) {
  return <Tone tone={statusTone[status] ?? 'slate'} className="rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize">{status}</Tone>;
}

export function Empty({ title, text }: { title: string; text?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
      <Tone tone="orange" className="h-14 w-14 rounded-full"><Inbox className="h-6 w-6" /></Tone>
      <p className="font-semibold">{title}</p>
      {text && <p className="max-w-sm text-sm text-muted-foreground">{text}</p>}
    </div>
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return <div className="space-y-2">{Array.from({ length: rows }).map((_, i) => <div key={i} className="h-11 animate-pulse rounded-lg bg-muted" />)}</div>;
}

export function downloadCsv(name: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const cols = Object.keys(rows[0] ?? {});
  const csv = [cols.map(csvCell).join(','), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(','))].join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = name; a.click(); URL.revokeObjectURL(a.href);
}

export function Field({ label, children, hint, className }: { label: string; children: ReactNode; hint?: string; className?: string }) {
  return <label className={cn('block min-w-0 space-y-1.5 text-sm', className)}><span className="font-medium">{label}</span>{children}{hint && <span className="block text-xs text-muted-foreground">{hint}</span>}</label>;
}

/** Reads a chosen image file as base64 for the upload server function. */
export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result).split(',')[1] ?? ''); r.onerror = reject; r.readAsDataURL(file); });
}

/** Minimal CSV parser (quoted fields, commas, newlines). */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = []; let row: string[] = []; let cell = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (q) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.some((c) => c.trim()));
  if (!head) return [];
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? '').trim()])));
}
