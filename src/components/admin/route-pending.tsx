import { useRouterState } from '@tanstack/react-router';

/** Route-code loading only; data tables keep their existing query skeletons. */
export function AdminRoutePending() {
  const admin = useRouterState({ select: state => state.location.pathname.startsWith('/admin') });
  if (!admin) return null;
  return <div className="admin-theme space-y-6 p-4" role="status" aria-label="Loading admin section"><div className="h-8 w-48 animate-pulse rounded-lg bg-muted" /><div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <div key={i} className="h-20 animate-pulse rounded-lg bg-muted" />)}</div><div className="space-y-3">{Array.from({ length: 6 }, (_, i) => <div key={i} className="h-11 animate-pulse rounded-lg bg-muted" />)}</div><span className="sr-only">Loading admin section</span></div>;
}