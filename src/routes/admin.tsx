import { createFileRoute, Link, Outlet, useRouterState } from '@tanstack/react-router';
import { useEffect, useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import type { Session } from '@supabase/supabase-js';
import { LayoutDashboard, ShoppingBag, Package, FolderTree, Users, ShieldBan, History, Search, Bell, LogOut, Loader2, ExternalLink, TicketPercent, Truck, Settings, BarChart3, UserCog } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { getAdminMe, listOrders } from '@/lib/admin/admin.functions';
import { Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarMenuBadge, SidebarProvider, SidebarTrigger, useSidebar } from '@/components/ui/sidebar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Toaster } from '@/components/ui/sonner';
import { permits, type Access } from '@/lib/admin/access';
import { getNotifications, logSession } from '@/lib/admin/management.functions';
import { Tone } from '@/components/admin/kit';
import { adminLogin } from '@/lib/admin/login.functions';
import { ResponsiveTables } from '@/components/admin/responsive-tables';

export const Route = createFileRoute('/admin')({
  head: () => ({ meta: [
    { title: 'Captain Marine | Admin Dashboard' },
    { name: 'description', content: 'Captain Marine store administration: orders, customers, catalog and blocked contacts.' },
    { property: 'og:title', content: 'Captain Marine Admin Dashboard' },
    { property: 'og:description', content: 'Manage Captain Marine orders, customers and catalog.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
    { name: 'robots', content: 'noindex,nofollow' },
  ], links: [{ rel: 'icon', href: '/images/captain-marine-logo.jpg' }] }),
  component: AdminRoot,
});

const groups = [
  { label: 'Overview', items: [{ title: 'Dashboard', to: '/admin', icon: LayoutDashboard, tone: 'orange', exact: true }] },
  { label: 'Store management', items: [
    { title: 'Orders', to: '/admin/orders', icon: ShoppingBag, tone: 'blue', badge: true },
    { title: 'Incomplete Orders', to: '/admin/incomplete-orders', icon: History, tone: 'orange' },
    { title: 'Products', to: '/admin/products', icon: Package, tone: 'yellow' },
    { title: 'Inventory', to: '/admin/inventory', icon: Package, tone: 'orange' },
    { title: 'Product Reviews', to: '/admin/reviews', icon: ShoppingBag, tone: 'yellow' },
    { title: 'Returns & Refunds', to: '/admin/returns', icon: History, tone: 'red' },
    { title: 'Brands', to: '/admin/brands', icon: Package, tone: 'blue' },
    { title: 'Categories & Subcategories', to: '/admin/categories', icon: FolderTree, tone: 'green' },
    { title: 'Subcategories', to: '/admin/subcategories', icon: FolderTree, tone: 'yellow' },
    { title: 'Customers', to: '/admin/customers', icon: Users, tone: 'blue' },
    { title: 'Blocked Customers', to: '/admin/blocked', icon: ShieldBan, tone: 'red' },
  ] },
  { label: 'Marketing & settings', items: [
    { title: 'Newsletter Subscribers', to: '/admin/newsletter', icon: Users, tone: 'green' },
    { title: 'Contact Messages', to: '/admin/messages', icon: Bell, tone: 'blue' },
    { title: 'Media Library', to: '/admin/media', icon: Package, tone: 'yellow' },
    { title: 'Tax / VAT', to: '/admin/tax', icon: TicketPercent, tone: 'orange' },
    { title: 'SEO Management', to: '/admin/seo', icon: Search, tone: 'green' },
    { title: 'Coupons', to: '/admin/coupons', icon: TicketPercent, tone: 'orange' },
    { title: 'Shipping', to: '/admin/shipping', icon: Truck, tone: 'blue' },
    { title: 'Website Pages', to: '/admin/pages', icon: Settings, tone: 'green' },
    { title: 'Header & Footer', to: '/admin/header-footer', icon: Settings, tone: 'blue' },
    { title: 'Home Page Products', to: '/admin/home-products', icon: Package, tone: 'orange' },
    { title: 'Store Settings', to: '/admin/settings', icon: Settings, tone: 'slate' },
    { title: 'Reports', to: '/admin/reports', icon: BarChart3, tone: 'green' },
  ] },
  { label: 'System', items: [{ title: 'Notifications', to: '/admin/notifications', icon: Bell, tone: 'yellow' }, { title: 'Admin Accounts', to: '/admin/accounts', icon: UserCog, tone: 'red' }, { title: 'Activity Logs', to: '/admin/activity', icon: History, tone: 'slate' }, { title: 'Product Backup & Restore', to: '/admin/backups', icon: Package, tone: 'orange' }] },
] as const;

function AdminRoot() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    supabase.auth.getSession().then(({ data: d }) => setSession(d.session));
    return () => data.subscription.unsubscribe();
  }, []);
  return (
    <div className="admin-theme min-h-screen">
      <Toaster richColors position="top-right" />
      {session === undefined ? <Splash /> : session ? <Gate /> : <Login />}
    </div>
  );
}

function Splash() {
  return <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
}

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <img src="/images/captain-marine-logo.jpg" alt="Captain Marine" className="h-10 w-10 rounded-xl border object-contain" />
      <div className="leading-tight group-data-[collapsible=icon]:hidden"><p className="font-bold">Captain Marine</p><p className="text-xs text-muted-foreground">Admin Panel</p></div>
    </div>
  );
}

function Login() {
  const [username, setUsername] = useState(''); const [password, setPassword] = useState('');
  const login=useServerFn(adminLogin);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setErr('');
    try{const tokens=await login({data:{username,password}});const result=await supabase.auth.setSession(tokens);if(result.error)throw result.error;}catch{setErr('Username or password is incorrect.');}finally{setBusy(false);}
  }
  return (
    <div className="relative flex min-h-screen items-center justify-center p-5">
      <img src="/images/marine-yacht.webp" alt="" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-background/80" />
      <form onSubmit={submit} className="relative w-full max-w-md space-y-6 rounded-lg border border-primary/20 bg-card p-8 shadow-admin sm:p-10">
        <Brand />
        <div className="border-l-4 border-primary pl-4"><h1 className="text-2xl font-bold">Administrator sign in</h1></div>
        <div className="space-y-2"><Label htmlFor="em">Username</Label><Input id="em" autoComplete="username" required value={username} onChange={(e) => setUsername(e.target.value)} /></div>
        <div className="space-y-2"><Label htmlFor="pw">Password</Label><Input id="pw" autoComplete="current-password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        {err && <p className="text-sm text-destructive" role="alert">{err}</p>}
        <Button type="submit" className="w-full" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Sign in</Button>
        <a href="/my-account" className="block text-center text-xs text-muted-foreground hover:text-primary">Forgot password? Reset it from My Account</a>
      </form>
    </div>
  );
}

function Gate() {
  const me = useServerFn(getAdminMe);
  const q = useQuery({ queryKey: ['admin', 'me'], queryFn: () => me(), retry: false });
  if (q.isLoading) return <Splash />;
  if (!q.data?.isStaff) return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="max-w-sm space-y-4 rounded-2xl border bg-card p-8 text-center shadow-admin">
        <Tone tone="red" className="mx-auto h-14 w-14 rounded-full"><ShieldBan className="h-6 w-6" /></Tone>
        <h1 className="text-lg font-bold">No administrator access</h1>
        <p className="text-sm text-muted-foreground">{q.error ? (q.error as Error).message : `${q.data?.email || 'This account'} is not an administrator.`}</p>
        <Button variant="outline" onClick={() => supabase.auth.signOut()}>Sign out</Button>
      </div>
    </div>
  );
  return <Shell email={q.data.email} role={q.data.roles[0]} access={q.data.access} />;
}

function Nav({access}:{access:Access|null}) {
  const path = useRouterState({ select: (r) => r.location.pathname });
  const { setOpenMobile } = useSidebar();
  const lo = useServerFn(listOrders);
  const pending = useQuery({ queryKey: ['admin', 'orders', 'badge'], queryFn: () => lo({ data: { status: 'pending', q: '', page: 1 } }), refetchInterval: 60000, enabled:permits(access,'orders') });
  const count = pending.data?.byStatus?.['pending'] ?? 0;
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b px-4 py-4"><Brand /></SidebarHeader>
      <SidebarContent>
        {groups.map((g) => (
          <SidebarGroup key={g.label}>
            <SidebarGroupLabel className="text-[11px] font-semibold uppercase tracking-wider">{g.label}</SidebarGroupLabel>
            <SidebarGroupContent><SidebarMenu>
              {g.items.filter(it=>permits(access, it.to === '/admin' ? 'dashboard' : ({'incomplete-orders':'incomplete',subcategories:'categories','home-products':'settings','header-footer':'settings'}[it.to.split('/').at(-1)??'']??it.to.split('/').at(-1)??''))).map((it) => {
                const active = 'exact' in it ? path === it.to || path === it.to + '/' : path.startsWith(it.to);
                return (
                  <SidebarMenuItem key={it.to}>
                    <SidebarMenuButton asChild isActive={active} tooltip={it.title} className="h-10 data-[active=true]:bg-primary data-[active=true]:text-primary-foreground data-[active=true]:shadow-admin">
                      <Link to={it.to} onClick={() => setOpenMobile(false)}>
                        <Tone tone={active ? '' : it.tone} className={active ? 'h-7 w-7 bg-primary-foreground/20' : 'h-7 w-7'}><it.icon className="h-4 w-4" /></Tone>
                        <span className="font-medium">{it.title}</span>
                      </Link>
                    </SidebarMenuButton>
                    {'badge' in it && count > 0 && <SidebarMenuBadge className="rounded-full bg-primary px-2 text-primary-foreground">{count}</SidebarMenuBadge>}
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu></SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
    </Sidebar>
  );
}

function Shell({ email, role, access }: { email: string; role?: string | undefined; access:Access|null }) {
  const qc = useQueryClient();
  const notificationFn=useServerFn(getNotifications);
  const sessionLog=useServerFn(logSession);
  const notices=useQuery({queryKey:['admin','notifications'],queryFn:()=>notificationFn(),refetchInterval:30000});
  useEffect(()=>{if(!sessionStorage.getItem('cm-admin-login-logged')){sessionLog({data:'login'}).then(()=>sessionStorage.setItem('cm-admin-login-logged','1')).catch(()=>undefined);}},[]);
  const [search, setSearch] = useState('');
  const initials = (email[0] ?? 'A').toUpperCase();
  return (
    <SidebarProvider>
      <div className="flex min-h-svh w-full min-w-0">
        <Nav access={access} />
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="admin-toolbar sticky top-0 z-20 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b bg-card/95 px-3 py-3 backdrop-blur sm:flex md:px-6">
            <div className="flex min-w-0 items-center gap-2"><SidebarTrigger className="h-10 w-10 shrink-0" /><span className="truncate text-sm font-semibold sm:hidden">Captain Marine</span></div>
            <form className="relative order-last col-span-2 min-w-0 flex-1 sm:order-none sm:max-w-md" onSubmit={(e) => { e.preventDefault(); if (search.trim()) window.location.assign(`/admin/orders?q=${encodeURIComponent(search.trim())}`); }}>
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search orders by ID, phone or email…" className="h-10 rounded-xl bg-secondary pl-9" />
            </form>
            <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
              <Button variant="ghost" size="icon" asChild title="Open store"><a href="/" target="_blank" rel="noreferrer"><ExternalLink className="h-5 w-5" /></a></Button>
              <Button variant="ghost" size="icon" asChild title="Pending orders"><Link to="/admin/notifications"><Bell className="h-5 w-5" />{(notices.data?.unread??0)>0&&<span className="text-xs text-primary">{notices.data?.unread}</span>}</Link></Button>
              <div className="flex shrink-0 items-center gap-2 rounded-xl border px-1 py-1 sm:px-2">
                <span className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground sm:flex">{initials}</span>
                <div className="hidden leading-tight xl:block"><p className="max-w-[160px] truncate text-sm font-semibold">{email}</p><p className="text-[11px] capitalize text-muted-foreground">{(role ?? 'admin').replace('_', ' ')}</p></div>
                <Button variant="ghost" size="icon" title="Sign out" onClick={async () => { await sessionLog({data:'logout'}).catch(()=>undefined);sessionStorage.removeItem('cm-admin-login-logged');await qc.cancelQueries();qc.clear();await supabase.auth.signOut(); }}><LogOut className="h-4 w-4" /></Button>
              </div>
            </div>
          </header>
          <main className="admin-content min-w-0 flex-1 p-3 sm:p-4 lg:p-6"><ResponsiveTables /><Outlet /></main>
        </div>
      </div>
    </SidebarProvider>
  );
}
