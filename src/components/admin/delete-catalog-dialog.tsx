import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { deleteCatalogItem } from '@/lib/admin/store-admin.functions';
import { removeFromCatalog, refreshLater } from '@/lib/admin/catalog-cache';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export type DeleteTarget = { kind: 'categories' | 'brands'; id: string; name: string; label: string; products: number; children?: number };

/** Friendly confirmation: deleting a category or brand never deletes its products. */
export function DeleteCatalogDialog({ target, onClose }: { target: DeleteTarget | null; onClose: () => void }) {
  const del = useServerFn(deleteCatalogItem);
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  async function run() {
    if (!target) return;
    setBusy(true);
    try { const res = await del({ data: { kind: target.kind, id: target.id } }); removeFromCatalog(qc, target.kind, res.ids); onClose(); toast.success(`${target.label} deleted — products were kept`); refreshLater(qc, ['admin', 'catalog'], ['admin', 'catalog-trash', target.kind]); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Unable to delete'); }
    finally { setBusy(false); }
  }
  return <Dialog open={!!target} onOpenChange={(o) => !o && !busy && onClose()}><DialogContent className="admin-theme">
    <DialogHeader><DialogTitle>Delete {target?.label.toLowerCase()} “{target?.name}”?</DialogTitle><DialogDescription>Products are never deleted. They stay in the shop and in Products.</DialogDescription></DialogHeader>
    <ul className="space-y-1 rounded-lg border bg-secondary/50 p-3 text-sm">
      <li>{target?.products ?? 0} products will stay — only their link to this {target?.label.toLowerCase()} is removed.</li>
      {!!target?.children && <li>Its {target.children} subcategories will also be deleted.</li>}
    </ul>
    <DialogFooter><Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button><Button variant="destructive" disabled={busy} onClick={run}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}Delete {target?.label.toLowerCase()}</Button></DialogFooter>
  </DialogContent></Dialog>;
}
