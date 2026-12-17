import { createFileRoute, Link, Outlet, useRouterState, useNavigate } from '@tanstack/react-router';
import { memo, useEffect, useRef, useState, type FormEvent } from 'react';
import { useIsFetching, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import type { Session } from '@supabase/supabase-js';
import { Droplets, LayoutDashboard, ShoppingBag, Package, FolderTree, Users, ShieldBan, History, Search, Bell, Volume2, VolumeX, LogOut, Loader2, ExternalLink, TicketPercent, Truck, Settings, BarChart3, UserCog, Eye, EyeOff, ArrowRight, LockKeyhole, ChevronDown, UserRound, FileText, Mail, ArrowLeft, Tags, Layers, Star, Boxes, Images, DatabaseBackup, Wrench } from 'lucide-react';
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
import captainMarineLogo from '@/assets/imported/images-captain-marine-logo.jpg.asset.json';
import { toast } from 'sonner';
import { LiveNoticeTracker, NoticeSound } from '@/lib/admin/live-notifications';
import { WatermarkAutoRunner } from '@/components/admin/watermark-auto';

export const Route = createFileRoute('/admin')({
  head: () => ({ meta: [
    { title: 'Captain Marine | Admin Dashboard' },
    { name: 'description', content: 'Captain Marine store administration: orders, customers, catalog and blocked contacts.' },
    { property: 'og:title', content: 'Captain Marine Admin Dashboard' },
    { property: 'og:description', content: 'Manage Captain Marine orders, customers and catalog.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
    { name: 'robots', content: 'noindex,nofollow' },
  ] }),
  component: AdminRoot,
});

const groups = [
  { label: 'Overview & reports', icon: LayoutDashboard, tone: 'orange', items: [
    { title: 'Dashboard', to: '/admin', icon: LayoutDashboard, tone: 'orange', exact: true },
    { title: 'Sales Reports', to: '/admin/reports', icon: BarChart3, tone: 'green' },
  ] },
  { label: 'Orders & invoices', icon: ShoppingBag, tone: 'blue', items: [
    { title: 'Orders', to: '/admin/orders', icon: ShoppingBag, tone: 'blue', badge: true },
    { title: 'Incomplete Orders', to: '/admin/incomplete-orders', icon: History, tone: 'orange' },
    { title: 'Invoices', to: '/admin/invoices', icon: FileText, tone: 'green' },
    { title: 'Returns & Refunds', to: '/admin/returns', icon: History, tone: 'red' },
  ] },
  { label: 'Products & catalog', icon: Package, tone: 'green', items: [
    { title: 'All Products', to: '/admin/products', icon: Package, tone: 'yellow' },
    { title: 'Categories', to: '/admin/categories', icon: FolderTree, tone: 'green' },
    { title: 'Subcategories', to: '/admin/subcategories', icon: FolderTree, tone: 'yellow' },
    { title: 'Brands', to: '/admin/brands', icon: Tags, tone: 'blue' },
    { title: 'Attributes & Variations', to: '/admin/attributes', icon: Layers, tone: 'blue' },
    { title: 'Product Image Watermark', to: '/admin/watermark', icon: Droplets, tone: 'blue' },
    { title: 'Product Reviews', to: '/admin/reviews', icon: Star, tone: 'yellow' },
  ] },
  { label: 'Stock & files', icon: Boxes, tone: 'orange', items: [
    { title: 'Inventory / Stock', to: '/admin/inventory', icon: Boxes, tone: 'orange' },
    { title: 'Media Library', to: '/admin/media', icon: Images, tone: 'yellow' },
    { title: 'Backup & Restore', to: '/admin/backups', icon: DatabaseBackup, tone: 'orange' },
  ] },
  { label: 'Website & homepage', icon: FileText, tone: 'green', items: [
    { title: 'Homepage Display', to: '/admin/homepage-display', icon: Eye, tone: 'green' },
    { title: 'Hero Slider (Top Banner)', to: '/admin/hero-slider', icon: Images, tone: 'blue' },
    { title: 'Homepage Sections & Collections', to: '/admin/home-products', icon: LayoutDashboard, tone: 'orange' },
    { title: 'Slider Speed & Autoplay', to: '/admin/slider-settings', icon: Settings, tone: 'orange' },
    { title: 'Header & Footer', to: '/admin/header-footer', icon: FileText, tone: 'blue' },
    { title: 'Website Pages & Forms', to: '/admin/pages', icon: FileText, tone: 'green' },
  ] },
  { label: 'Customers & inquiries', icon: Users, tone: 'blue', items: [
    { title: 'Customers', to: '/admin/customers', icon: Users, tone: 'blue' },
    { title: 'Customer Inquiries', to: '/admin/inquiries', icon: Bell, tone: 'blue' },
    { title: 'Request for Price', to: '/admin/price-requests', icon: Mail, tone: 'orange' },
    { title: 'Blocked Customers', to: '/admin/blocked', icon: ShieldBan, tone: 'red' },
  ] },
  { label: 'Marketing & SEO', icon: TicketPercent, tone: 'orange', items: [
    { title: 'Coupons', to: '/admin/coupons', icon: TicketPercent, tone: 'orange' },
    { title: 'SEO Management', to: '/admin/seo', icon: Search, tone: 'green' },
    { title: 'Newsletter', to: '/admin/newsletter', icon: Mail, tone: 'green' },
  ] },
  { label: 'Store settings', icon: Settings, tone: 'slate', items: [
    { title: 'General Settings', to: '/admin/settings', icon: Settings, tone: 'slate' },
    { title: 'Maintenance Mode', to: '/admin/settings', search: { tab: 'maintenance' }, icon: Wrench, tone: 'red' },
    { title: 'Watermark Settings', to: '/admin/settings', search: { tab: 'watermark' }, icon: Droplets, tone: 'blue' },
    { title: 'Contact & Communication', to: '/admin/communication', icon: Mail, tone: 'green' },
    { title: 'Shipping', to: '/admin/shipping', icon: Truck, tone: 'blue' },
    { title: 'Tax / VAT', to: '/admin/tax', icon: TicketPercent, tone: 'orange' },
    { title: 'Email & Telegram Alerts', to: '/admin/notification-settings', icon: Bell, tone: 'yellow' },
  ] },
  { label: 'System & access', icon: LockKeyhole, tone: 'red', items: [{ title: 'Notifications', to: '/admin/notifications', icon: Bell, tone: 'yellow' }, { title: 'Admin Accounts', to: '/admin/accounts', icon: UserCog, tone: 'red' }, { title: 'Device Access', to: '/admin/devices', icon: LockKeyhole, tone: 'orange' }, { title: 'Activity Logs', to: '/admin/activity', icon: History, tone: 'slate' }] },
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
      <Toaster richColors position="top-right" offset={{ top: 88, right: 24, bottom: 24, left: 24 }} mobileOffset={{ top: 128, right: 16, bottom: 16, left: 16 }} closeButton visibleToasts={3} />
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
  const [showPassword, setShowPassword] = useState(false);
  const [rememberUsername, setRememberUsername] = useState(false);
  useEffect(() => {
    try {
      const saved = localStorage.getItem('cm-admin-remembered-username');
      if (saved && saved.length <= 100) { setUsername(saved); setRememberUsername(true); }
    } catch { /* Storage is optional on private/shared browsers. */ }
  }, []);
  useEffect(() => {
    try {
      if (rememberUsername) localStorage.setItem('cm-admin-remembered-username', username.slice(0, 100));
      else localStorage.removeItem('cm-admin-remembered-username');
    } catch { /* Login must remain available if storage is blocked. */ }
  }, [rememberUsername, username]);
  const submitting = useRef(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (submitting.current) return;
    submitting.current = true; setBusy(true); setErr('');
    try{const tokens=await login({data:{username,password}});const result=await supabase.auth.setSession(tokens);if(result.error)throw result.error;}catch(e){const m=(e as Error)?.message??'';setErr(/blocked|attempt/i.test(m)?m:'Unable to sign in. Check your username and password, then try again.');}finally{submitting.current = false;setBusy(false);}
  }
  return (
    <div className="admin-login relative isolate">
      <form onSubmit={submit} aria-busy={busy} className="admin-login-form relative w-full max-w-md rounded-lg border">
        <div className="admin-login-brand"><img src={captainMarineLogo.url} alt="Captain Marine Hardware Trading FZE" width={1600} height={533} fetchPriority="high" /></div>
        <div className="admin-login-heading"><h1 className="text-2xl font-semibold">Admin Login</h1><p className="mt-2 text-sm text-muted-foreground">Sign in to your admin account</p></div>
        <div className="space-y-2"><Label htmlFor="em">Username</Label><div className="relative"><UserRound className="login-field-icon" aria-hidden="true" /><Input id="em" autoComplete="username" placeholder="Your username" maxLength={100} required disabled={busy} aria-describedby={err ? 'login-error' : undefined} value={username} onChange={(e) => setUsername(e.target.value)} className="h-12 bg-card/80 pl-11" /></div></div>
        <div className="space-y-2"><Label htmlFor="pw">Password</Label><div className="relative"><LockKeyhole className="login-field-icon" aria-hidden="true" /><Input id="pw" autoComplete="current-password" placeholder="Your password" type={showPassword ? 'text' : 'password'} required disabled={busy} aria-describedby={err ? 'login-error' : undefined} value={password} onChange={(e) => setPassword(e.target.value)} className="h-12 bg-card/80 pl-11 pr-12" /><Button type="button" variant="ghost" size="icon" className="absolute right-1 top-1 h-10 w-10" disabled={busy} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} title={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(v => !v)}>{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</Button></div></div>
        <div className="login-options"><label className="flex min-w-0 items-center gap-2 text-xs"><input type="checkbox" checked={rememberUsername} disabled={busy} onChange={e => setRememberUsername(e.target.checked)} />Remember username</label></div>
        {err && <p id="login-error" className="rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive" role="alert">{err}</p>}
        <Button type="submit" className="admin-login-submit h-12 w-full" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LockKeyhole className="h-4 w-4" />}{busy ? 'Signing in…' : 'Login'}{!busy && <ArrowRight className="h-4 w-4" />}</Button>
        <div className="admin-login-recovery"><Link to="/admin-recovery" search={{ token: '' }}>Forgot Username / Password?</Link></div>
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

const Nav = memo(function Nav({access}:{access:Access|null}) {
  const path = useRouterState({ select: (r) => r.location.pathname });
  const tab = useRouterState({ select: (r) => String((r.location.search as Record<string, unknown>)['tab'] ?? '') });
  const { setOpenMobile, state } = useSidebar();
  const groupContainsPath = (g: typeof groups[number]) => g.items.some(it => 'exact' in it ? path === it.to || path === it.to + '/' : path === it.to || path.startsWith(it.to + '/'));
  const [collapsedGroups, setCollapsedGroups] = useState<string[]>(() => groups.filter(g => !groupContainsPath(g)).map(g => g.label));
  useEffect(() => {
    const activeGroup = groups.find(groupContainsPath);
    if (activeGroup) setCollapsedGroups(previous => previous.includes(activeGroup.label) ? previous.filter(label => label !== activeGroup.label) : previous);
  }, [path]);
  const visibleItem = (it: typeof groups[number]['items'][number]) => 'search' in it && it.search.tab === 'watermark' ? permits(access, 'products') : it.to === '/admin/homepage-display' ? permits(access, 'products') || permits(access, 'categories') : permits(access, it.to === '/admin' ? 'dashboard' : ({watermark:'products','price-requests':'messages','incomplete-orders':'incomplete',attributes:'products',invoices:'orders',subcategories:'categories','home-products':'settings','hero-slider':'settings','header-footer':'settings','slider-settings':'settings',inquiries:'messages',communication:'settings','notification-settings':'settings',devices:'accounts'}[it.to.split('/').at(-1)??'']??it.to.split('/').at(-1)??''));
  const lo = useServerFn(listOrders);
  const pending = useQuery({ queryKey: ['admin', 'orders', 'badge'], queryFn: () => lo({ data: { status: 'pending', q: '', page: 1 } }), select: data => data.byStatus?.['pending'] ?? 0, refetchInterval: 60000, enabled:permits(access,'orders') });
  const count = pending.data ?? 0;
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b px-4 py-4"><Brand /></SidebarHeader>
      {/* Bottom room so the last group (System & access) can always scroll fully into view. */}
      <SidebarContent className="pb-[calc(6rem+env(safe-area-inset-bottom))]">
        {groups.filter(g => g.items.some(visibleItem)).map((g) => (
          <SidebarGroup key={g.label}>
            <SidebarGroupLabel className="h-auto p-0"><Button type="button" variant="ghost" className="admin-nav-group-toggle" data-current={groupContainsPath(g)} aria-expanded={!collapsedGroups.includes(g.label)} aria-controls={'admin-group-' + g.label.replaceAll(' ', '-')} onClick={() => setCollapsedGroups(v => v.includes(g.label) ? v.filter(x => x !== g.label) : [...v, g.label])}><Tone tone={g.tone} className="admin-nav-group-icon"><g.icon className="h-4 w-4" aria-hidden="true" /></Tone><span className="admin-nav-group-title">{g.label}</span><ChevronDown className={collapsedGroups.includes(g.label) ? 'admin-nav-group-chevron -rotate-90' : 'admin-nav-group-chevron'} aria-hidden="true" /></Button></SidebarGroupLabel>
            <div className="admin-nav-group-content" data-open={state === 'collapsed' || !collapsedGroups.includes(g.label)} inert={state !== 'collapsed' && collapsedGroups.includes(g.label) ? true : undefined} id={'admin-group-' + g.label.replaceAll(' ', '-')}><SidebarGroupContent className="overflow-hidden"><SidebarMenu>
              {g.items.filter(visibleItem).map((it) => {
                const wantTab = 'search' in it ? it.search.tab : ''; const base = 'exact' in it ? path === it.to || path === it.to + '/' : path.startsWith(it.to); const active = base && (it.to !== '/admin/settings' || (wantTab ? tab === wantTab : tab !== 'maintenance' && tab !== 'watermark'));
                return (
                  <SidebarMenuItem key={it.title}>
                    <SidebarMenuButton asChild isActive={active} tooltip={it.title} className="h-auto min-h-10 py-1.5">
                      <Link to={it.to} {...('search' in it ? { search: it.search } : {})} preload="intent" aria-current={active ? 'page' : undefined} onClick={() => setOpenMobile(false)}>
                        <Tone tone={it.tone} className="h-7 w-7"><it.icon className="h-4 w-4" /></Tone>
                        <span className="admin-nav-item-title font-medium">{it.title}</span>
                      </Link>
                    </SidebarMenuButton>
                    {'badge' in it && count > 0 && <SidebarMenuBadge className="rounded-full bg-primary px-2 text-primary-foreground">{count}</SidebarMenuBadge>}
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu></SidebarGroupContent></div>
          </SidebarGroup>
        ))}
      </SidebarContent>
    </Sidebar>
  );
});

function Shell({ email, role, access }: { email: string; role?: string | undefined; access:Access|null }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const notificationFn=useServerFn(getNotifications);
  const sessionLog=useServerFn(logSession);
  const notices=useQuery({queryKey:['admin','notifications'],queryFn:()=>notificationFn(),refetchInterval:5000,refetchOnWindowFocus:'always',enabled:permits(access,'dashboard')});
  const tracker = useRef(new LiveNoticeTracker());
  const sound = useRef(new NoticeSound());
  const [soundWanted, setSoundWanted] = useState(false);
  const [soundReady, setSoundReady] = useState(false);
  const [soundBusy, setSoundBusy] = useState(false);
  const soundEnabled = useRef(false);
  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => { if (active) setSoundWanted(data.session?.user.user_metadata['admin_notification_sound'] === true); });
    return () => { active = false; soundEnabled.current = false; sound.current.dispose(); };
  }, []);
  async function toggleSound() {
    if (soundBusy) return;
    setSoundBusy(true);
    const wanted = !soundEnabled.current;
    try {
      if (wanted && !await sound.current.enable()) throw new Error('Audio unavailable');
      soundEnabled.current = wanted; setSoundReady(wanted); setSoundWanted(wanted);
      if (!wanted) sound.current.stop();
      const { error } = await supabase.auth.updateUser({ data: { admin_notification_sound: wanted } });
      if (error) toast.error('Sound changed for this session, but the preference could not be saved.');
    } catch { toast.error('Your browser could not enable sound. Visual notifications remain on.'); }
    finally { setSoundBusy(false); }
  }
  useEffect(() => {
    if (!notices.data) return;
    const fresh = tracker.current.accept(notices.data.rows);
    if (!fresh.length) return;
    for (const row of fresh) {
      toast(row.title, { id: `live-${row.id}`, icon: <Bell className="h-5 w-5 text-primary" />, description: row.section === 'orders' ? 'A new order has arrived. Open notifications for details.' : 'A new store update has arrived. Open notifications for details.', duration: 8000, action: { label: 'View', onClick: () => { void navigate({ to: '/admin/notifications' }); } } });
      if (soundEnabled.current) sound.current.play();
    }
    for (const section of ['orders','dashboard','reports']) void qc.invalidateQueries({ queryKey: ['admin',section] });
  }, [notices.data, qc, navigate]);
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
            <form className="relative order-last col-span-2 min-w-0 flex-1 sm:order-none sm:max-w-md" onSubmit={(e) => { e.preventDefault(); if (search.trim()) void navigate({ to: '/admin/orders', search: { q: search.trim() } }); }}>
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search orders by ID, phone or email…" className="h-10 rounded-xl bg-secondary pl-9" />
            </form>
            <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
              <Button variant="ghost" size="icon" disabled={soundBusy} onClick={() => { void toggleSound(); }} aria-pressed={soundReady} aria-label={soundReady ? 'Turn notification sound off' : 'Enable notification sound'} title={soundReady ? 'Notification sound on' : soundWanted ? 'Sound saved on — click to enable in this browser' : 'Enable notification sound'}>{soundReady ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}</Button>
              <Button variant="ghost" size="icon" asChild title="Open store"><a href="/" target="_blank" rel="noreferrer"><ExternalLink className="h-5 w-5" /></a></Button>
              <Button variant="ghost" size="icon" asChild title="Pending orders"><Link to="/admin/notifications"><Bell className="h-5 w-5" />{(notices.data?.unread??0)>0&&<span className="text-xs text-primary">{notices.data?.unread}</span>}</Link></Button>
              <div className="flex shrink-0 items-center gap-2 rounded-xl border px-1 py-1 sm:px-2">
                <span className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground sm:flex">{initials}</span>
                <div className="hidden leading-tight xl:block"><p className="max-w-[160px] truncate text-sm font-semibold">{email}</p><p className="text-[11px] capitalize text-muted-foreground">{(role ?? 'admin').replace('_', ' ')}</p></div>
                <Button variant="ghost" size="icon" title="Sign out" onClick={async () => { await sessionLog({data:'logout'}).catch(()=>undefined);sessionStorage.removeItem('cm-admin-login-logged');await qc.cancelQueries();qc.clear();await supabase.auth.signOut(); }}><LogOut className="h-4 w-4" /></Button>
              </div>
            </div>
          </header>
          <main className="admin-content min-w-0 flex-1 p-3 sm:p-4 lg:p-6"><ResponsiveTables /><AdminSection /></main>
          <WatermarkAutoRunner enabled={permits(access, 'products')} />
        </div>
      </div>
    </SidebarProvider>
  );
}

const AdminSection = memo(function AdminSection() {
  const path = useRouterState({ select: state => state.resolvedLocation?.pathname ?? state.location.pathname });
  const pending = useRouterState({ select: state => state.status === 'pending' });
  // First loads only (no cached data yet) so background polling never flashes the bar.
  const loading = useIsFetching({ predicate: query => query.state.data === undefined }) > 0;
  const busy = pending || loading;
  return <>
    <div className={`admin-route-progress${busy ? ' is-on' : ''}`} role="progressbar" aria-hidden={!busy} aria-label="Loading page" />
    <div className="admin-section" key={path} aria-busy={busy}><Outlet /></div>
  </>;
});
