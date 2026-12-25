import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import {
  Activity, ArrowRight, BadgeCheck, Ban, Bell, Bot, ChartNoAxesColumnIncreasing, Trophy, RotateCcw,
  CheckCircle2, Clapperboard, CreditCard, Eye, Flag, Gem, Home, Megaphone, Rocket,
  Search, Settings, ShieldCheck, Users, Wallet, RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';
import { Shell, seo } from '@/components/genos/ui';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/use-auth';
import { supabase } from '@/integrations/supabase/client';
import { getAdminAccess, adminOverview, adminAction } from '@/lib/admin.functions';
import { createAdminDashboardPassword, unlockAdminDashboard, lockAdminDashboard, changeAdminDashboardPassword } from '@/lib/admin-dashboard-security.functions';
import { AdminAnimeVoteSettings } from '@/components/genos/admin-anime-vote';
import { AdminAdPlacementManager } from '@/components/genos/admin-ad-placement-manager';
import { AdminContentBot } from '@/components/genos/admin-content-bot';

export const Route = createFileRoute('/admin')({
  head: () => seo('Administration — GENOS', 'Tableau de bord administrateur GENOS.'),
  component: Admin,
});

type AdminTab = 'home' | 'users' | 'contents' | 'reports' | 'ai' | 'votes' | 'ads' | 'restoreRequests' | 'appeals' | 'contentBot' | 'settings' | 'profile';

function StatCard({ label, value, icon: Icon, color, trend }: {
  label: string; value: number | string; icon: typeof Users; color: string; trend?: string;
}) {
  return (
    <article className="relative min-w-0 overflow-hidden rounded-[22px] border border-white/10 bg-[#11101b] p-3.5 shadow-[0_10px_35px_rgba(0,0,0,.18)] sm:p-5">
      <div className={`mb-3 flex h-9 w-9 items-center justify-center rounded-xl ${color}`}><Icon size={19} /></div>
      <p className="truncate text-[25px] font-extrabold tracking-tight text-white sm:text-3xl">{value}</p>
      <p className="mt-1 text-[11px] leading-tight text-slate-400 sm:text-sm">{label}</p>
      {trend && <p className="mt-2 text-[10px] font-semibold text-emerald-400">{trend}</p>}
    </article>
  );
}

function Shortcut({ label, icon: Icon, color, onClick, soon = false }: {
  label: string; icon: typeof Users; color: string; onClick?: () => void; soon?: boolean;
}) {
  return (
    <button type="button" onClick={onClick} disabled={!onClick} className="relative flex min-w-0 flex-col items-center justify-center gap-2 rounded-[20px] border border-white/10 bg-[#171526] px-1.5 py-4 text-center transition hover:border-violet-500/50 disabled:cursor-default disabled:opacity-75">
      <Icon size={25} className={color} />
      <span className="text-[11px] font-semibold text-slate-200">{label}</span>
      {soon && <span className="absolute right-1.5 top-1.5 rounded-full bg-violet-500/15 px-1.5 py-0.5 text-[8px] text-violet-300">Bientôt</span>}
    </button>
  );
}

function Admin() {
  const { user, loading: authLoading } = useAuth();
  const accessFn = useServerFn(getAdminAccess);
  const fetch = useServerFn(adminOverview);
  const act = useServerFn(adminAction);
  const createPasswordFn = useServerFn(createAdminDashboardPassword);
  const unlockFn = useServerFn(unlockAdminDashboard);
  const lockFn = useServerFn(lockAdminDashboard);
  const changePasswordFn = useServerFn(changeAdminDashboardPassword);
  const client = useQueryClient();
  const [tab, setTab] = useState<AdminTab>('home');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [tokenReady, setTokenReady] = useState(false);
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [currentAdminPassword, setCurrentAdminPassword] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [confirmAdminPassword, setConfirmAdminPassword] = useState('');
  useEffect(() => { const remembered = window.localStorage.getItem('genos-admin-dashboard-token'); const temporary = window.sessionStorage.getItem('genos-admin-dashboard-token'); setAdminToken(remembered ?? temporary); setRememberMe(Boolean(remembered)); setTokenReady(true); }, []);
  useEffect(() => { const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT') { window.sessionStorage.removeItem('genos-admin-dashboard-token'); window.localStorage.removeItem('genos-admin-dashboard-token'); setAdminToken(null); } }); return () => subscription.unsubscribe(); }, []);

  const access = useQuery({ queryKey: ['admin-access', user?.id, adminToken], enabled: !!user && tokenReady, queryFn: () => accessFn({ data: { adminToken: adminToken ?? undefined } }), retry: false, refetchInterval: 60_000 });
  const q = useQuery({ queryKey: ['admin-overview', user?.id, adminToken], enabled: access.data?.unlocked === true, queryFn: () => fetch({ data: { adminToken: adminToken! } }), retry: false });

  const submitPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordBusy(true);
    try {
      const result = access.data?.setupRequired
        ? await createPasswordFn({ data: { password, confirmation: passwordConfirmation, rememberMe } })
        : await unlockFn({ data: { password, rememberMe } });
      if (rememberMe) { window.localStorage.setItem('genos-admin-dashboard-token', result.token); window.sessionStorage.removeItem('genos-admin-dashboard-token'); }
      else { window.sessionStorage.setItem('genos-admin-dashboard-token', result.token); window.localStorage.removeItem('genos-admin-dashboard-token'); }
      setAdminToken(result.token);
      setPassword(''); setPasswordConfirmation('');
      await client.invalidateQueries({ queryKey: ['admin-access'] });
      toast.success(access.data?.setupRequired ? 'Mot de passe administrateur créé.' : 'Tableau de bord déverrouillé.');
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Impossible de vérifier le mot de passe.'); }
    finally { setPasswordBusy(false); }
  };
  const lockDashboard = async () => {
    if (adminToken) { try { await lockFn({ data: { token: adminToken } }); } catch { /* local lock remains effective */ } }
    window.sessionStorage.removeItem('genos-admin-dashboard-token');
    window.localStorage.removeItem('genos-admin-dashboard-token');
    setAdminToken(null);
    await client.invalidateQueries({ queryKey: ['admin-access'] });
    await client.removeQueries({ queryKey: ['admin-overview'] });
    toast.success('Tableau de bord verrouillé.');
  };

  const run = async (data: any) => {
    setBusy(true);
    try {
      if (!adminToken) throw new Error('Déverrouillez le tableau de bord.');
      await act({ data: { ...data, adminToken } });
      await client.invalidateQueries({ queryKey: ['admin-overview'] });
      toast.success('Modification enregistrée.');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Action refusée.');
    } finally { setBusy(false); }
  };

  const profiles = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('fr');
    return (q.data?.profiles ?? []).filter((p) => !term || [p.display_name, p.username, p.status].some((v) => v?.toLocaleLowerCase('fr').includes(term)));
  }, [q.data?.profiles, search]);

  const contents = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('fr');
    return (q.data?.contents ?? []).filter((c) => !term || [c.title, c.status].some((v) => v?.toLocaleLowerCase('fr').includes(term)));
  }, [q.data?.contents, search]);

  const reports = q.data?.reports ?? [];
  const aiPaused = q.data?.ai?.status === 'paused';
  const go = (next: AdminTab) => { setTab(next); setSearch(''); };

  if (authLoading) return <Shell><div className="px-4 py-24 text-center text-sm text-muted-foreground">Chargement de votre session GENOS…</div></Shell>;
  if (!user) return <Shell><div className="mx-auto max-w-md px-4 py-20 text-center"><ShieldCheck className="mx-auto mb-4 text-violet-500" size={38} /><h1 className="text-2xl font-bold">Espace administrateur</h1><p className="my-3 text-sm text-muted-foreground">Connectez-vous avec votre compte administrateur GENOS.</p><Button asChild className="mt-3"><a href="/sign-in">Se connecter</a></Button></div></Shell>;
  if (!tokenReady || access.isPending) return <Shell><div className="px-4 py-24 text-center text-sm text-muted-foreground">Vérification sécurisée de l’accès administrateur…</div></Shell>;
  if (access.isError) return <Shell><div className="mx-auto max-w-md px-4 py-24 text-center"><ShieldCheck className="mx-auto mb-4 text-amber-400" size={38} /><h1 className="text-xl font-bold">Vérification administrateur impossible</h1><p role="alert" className="mt-2 text-sm text-muted-foreground">Le serveur n’a pas pu vérifier votre accès. Vos autorisations n’ont pas été supprimées. Vérifiez la connexion puis réessayez.</p><Button className="mt-5" onClick={() => void access.refetch()}>Réessayer</Button><Button asChild variant="outline" className="mt-2 w-full"><a href="/">Retour à GENOS</a></Button></div></Shell>;
  if (!access.data?.isAdmin) return <Shell><div className="mx-auto max-w-md px-4 py-24 text-center"><ShieldCheck className="mx-auto mb-4 text-muted-foreground" size={38} /><h1 className="text-xl font-bold">Accès réservé</h1><p role="alert" className="mt-2 text-sm text-muted-foreground">Ce compte ne possède pas les autorisations administrateur.</p><Button asChild variant="outline" className="mt-5"><a href="/">Retour à GENOS</a></Button></div></Shell>;
  if (access.data?.isAdmin && !access.data.unlocked) return <Shell><div className="min-h-screen bg-[#080710] px-4 py-16 text-white"><form onSubmit={submitPassword} className="mx-auto max-w-md space-y-4 rounded-3xl border border-violet-500/30 bg-[#11101b] p-6 shadow-2xl"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-600/20 text-violet-300"><ShieldCheck size={28}/></div><div className="text-center"><h1 className="text-2xl font-extrabold">{access.data.setupRequired ? 'Créer le mot de passe administrateur' : 'Déverrouiller GENOS Admin'}</h1><p className="mt-2 text-sm text-slate-400">{access.data.setupRequired ? 'Définissez un mot de passe séparé de celui de votre compte GENOS. Il doit contenir au moins 12 caractères.' : 'Saisissez votre mot de passe administrateur pour accéder au tableau de bord.'}</p></div><label htmlFor="genos-admin-password" className="block text-sm font-medium text-slate-200">Mot de passe<input id="genos-admin-password" name="adminPassword" aria-label="Mot de passe administrateur" placeholder="Saisissez votre mot de passe" autoComplete={access.data.setupRequired ? "new-password" : "current-password"} type="password" required minLength={access.data.setupRequired ? 12 : 1} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)} className="mt-2 block h-12 w-full appearance-none rounded-xl border border-violet-400/40 bg-[#090812] px-4 text-base text-white placeholder:text-slate-500 shadow-inner outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-500/30" style={{display:"block",visibility:"visible",opacity:1}} /></label>{access.data.setupRequired && <label className="block text-sm text-slate-300">Confirmer le mot de passe<input autoComplete="new-password" type="password" required minLength={12} maxLength={128} value={passwordConfirmation} onChange={e=>setPasswordConfirmation(e.target.value)} className="genos-input mt-2"/></label>}<label className="flex items-center gap-2 text-sm text-slate-300"><input type="checkbox" checked={rememberMe} onChange={e=>setRememberMe(e.target.checked)} className="h-4 w-4 accent-violet-500" />Se souvenir de moi sur cet appareil (30 jours)</label><Button type="submit" disabled={passwordBusy || (access.data.setupRequired && password !== passwordConfirmation)} className="w-full">{passwordBusy ? 'Vérification…' : access.data.setupRequired ? 'Créer et ouvrir le tableau de bord' : 'Déverrouiller le tableau de bord'}</Button><Button asChild variant="outline" className="w-full"><a href="/">Retour à GENOS</a></Button></form></div></Shell>;

  const navItems: { id: AdminTab; label: string; icon: typeof Home }[] = [
    { id: 'home', label: 'Accueil', icon: Home },
    { id: 'users', label: 'Utilisateurs', icon: Users },
    { id: 'contents', label: 'Publications', icon: Clapperboard },
    { id: 'reports', label: 'Signalements', icon: Flag },
    { id: 'ai', label: 'Studio IA', icon: Rocket },
    { id: 'votes', label: 'Votes', icon: Trophy },
    { id: 'ads', label: 'Publicités', icon: Megaphone },
    { id: 'contentBot', label: 'Robot contenus', icon: Bot },
    { id: 'restoreRequests', label: 'Restaurations', icon: RotateCcw },
    { id: 'appeals', label: 'Recours', icon: ShieldCheck },
    { id: 'settings', label: 'Paramètres', icon: Settings },
    { id: 'profile', label: 'Profil', icon: ShieldCheck },
  ];

  return (
    <Shell>
      <div className="min-h-screen bg-[#080710] pb-24 text-white sm:pb-10">
        <header className="sticky top-0 z-30 border-b border-white/10 bg-[#080710]/95 px-4 py-3 backdrop-blur-xl">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-violet-600 text-white shadow-[0_0_24px_rgba(139,92,246,.35)]"><Clapperboard size={23} /></div>
              <div><p className="text-xl font-black tracking-tight">GENOS</p><p className="-mt-1 text-[11px] text-slate-400">Admin Panel</p></div>
              <span className="hidden rounded-full border border-violet-500/40 bg-violet-600/20 px-3 py-1.5 text-xs font-bold text-violet-200 sm:inline-flex"><Gem size={13} className="mr-1.5" /> Administrateur</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="hidden items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1.5 text-[10px] text-emerald-300 sm:inline-flex"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Sécurisé</span>
              <Button variant="ghost" size="sm" className="rounded-full text-slate-300" onClick={() => void lockDashboard()}><ShieldCheck size={15}/> Verrouiller</Button><Button variant="ghost" size="icon" aria-label="Actualiser" className="relative rounded-full text-slate-200" disabled={q.isFetching} onClick={() => void q.refetch()}><Bell size={21} /><span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-fuchsia-500" /></Button>
              <div className="flex h-9 w-9 items-center justify-center rounded-full border border-violet-500/60 bg-violet-500/15 text-violet-200"><ShieldCheck size={18} /></div>
            </div>
          </div>
        </header>

        <nav aria-label="Navigation administration" className="sticky top-[68px] z-20 hidden border-b border-white/10 bg-[#090812]/95 px-4 py-2 backdrop-blur-xl sm:block">
          <div className="mx-auto flex max-w-6xl gap-2 overflow-x-auto [scrollbar-width:thin]">
            {navItems.map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" onClick={() => go(id)} aria-current={tab === id ? 'page' : undefined}
                className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition ${tab === id ? 'bg-violet-600/20 text-violet-300' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}>
                <Icon size={16} />{label}
              </button>
            ))}
          </div>
        </nav>

        <main className="mx-auto max-w-6xl space-y-6 px-4 py-5 pb-32 sm:px-6 sm:py-8 sm:pb-12">
          {q.isError && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300"><span>Le tableau de bord n’a pas pu charger toutes les données. Vérifiez la connexion puis réessayez.</span><Button type="button" size="sm" variant="outline" disabled={q.isFetching} onClick={() => void q.refetch()}><RefreshCw size={14} className={q.isFetching ? "animate-spin" : ""} />Réessayer</Button></div>}

          {tab === 'home' && (
            <>
              <section className="flex items-center justify-between gap-3 rounded-[24px] border border-violet-500/30 bg-gradient-to-r from-[#291044] to-[#171126] p-4 sm:p-6">
                <div className="min-w-0"><p className="text-lg font-extrabold sm:text-2xl">Bonjour Admin !</p><p className="mt-1 text-xs text-violet-100/75 sm:text-sm">Voici l’état général de votre plateforme GENOS</p></div>
                <div className="shrink-0 rounded-2xl bg-black/20 px-3 py-2 text-right text-[10px] text-violet-100 sm:text-xs"><span className="block font-semibold">GENOS</span><span className="text-violet-200/70">Centre de contrôle</span></div>
              </section>

              {q.data ? (
                <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                  <StatCard label="Inscrits" value={q.data.metrics.users.toLocaleString('fr-FR')} icon={Users} color="bg-violet-500/15 text-violet-400" />
                  <StatCard label="Actifs · 7 jours" value={q.data.metrics.active7Days.toLocaleString('fr-FR')} icon={Activity} color="bg-emerald-500/15 text-emerald-400" />
                  <StatCard label="Publications" value={q.data.metrics.publications.toLocaleString('fr-FR')} icon={Clapperboard} color="bg-pink-500/15 text-pink-400" />
                  <StatCard label="Vues totales" value={q.data.metrics.views.toLocaleString('fr-FR')} icon={Eye} color="bg-blue-500/15 text-blue-400" />
                  <StatCard label="Signalements" value={reports.length.toLocaleString('fr-FR')} icon={Flag} color="bg-rose-500/15 text-rose-400" />
                  <StatCard label="Comptes Premium" value={q.data.metrics.premiumAccounts == null ? "—" : q.data.metrics.premiumAccounts.toLocaleString('fr-FR')} icon={BadgeCheck} color="bg-fuchsia-500/15 text-fuchsia-400" />
                </section>
              ) : <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{['Inscrits', 'Actifs', 'Publications', 'Vues', 'Signalements', 'Services IA'].map((x) => <div key={x} className="h-28 animate-pulse rounded-[22px] border border-white/10 bg-white/5" />)}</div>}

              <section className="rounded-[24px] border border-violet-500/25 bg-[#100d1b] p-4 sm:p-5">
                <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-extrabold">Accès rapide</h2><span className="text-xs font-semibold text-violet-400">GENOS Admin <ArrowRight className="ml-1 inline" size={14} /></span></div>
                <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
                  <Shortcut label="Utilisateurs" icon={Users} color="text-violet-400" onClick={() => go('users')} />
                  <Shortcut label="Publications" icon={Clapperboard} color="text-pink-400" onClick={() => go('contents')} />
                  <Shortcut label="Signalements" icon={Flag} color="text-rose-400" onClick={() => go('reports')} />
                  <Shortcut label="Studio IA" icon={Rocket} color="text-blue-400" onClick={() => go('ai')} />
                  <Shortcut label="Publicités" icon={Megaphone} color="text-violet-400" onClick={() => go('ads')} />
                  <Shortcut label="Boosts" icon={Gem} color="text-blue-400" soon />
                  <Shortcut label="Paiements" icon={CreditCard} color="text-sky-400" soon />
                  <Shortcut label="Revenus" icon={ChartNoAxesColumnIncreasing} color="text-fuchsia-400" soon />
                </div>
                <p className="mt-3 text-[10px] leading-relaxed text-slate-500">Les espaces Publicités, Boosts, Paiements et Revenus sont affichés comme raccourcis de l’interface ; leurs données et actions nécessitent encore leur intégration.</p>
              </section>

              <section className="flex items-center justify-between gap-3 rounded-[22px] bg-gradient-to-r from-violet-700 to-purple-600 p-4">
                <div className="min-w-0"><p className="font-extrabold">GENOS grandit chaque jour !</p><p className="mt-1 text-xs text-violet-100">Merci d’être avec nous pour cette aventure.</p></div>
                <Button variant="secondary" size="sm" className="shrink-0 rounded-full bg-white/15 text-white hover:bg-white/25" onClick={() => go('reports')}>Voir l’activité <ArrowRight size={14} /></Button>
              </section>
            </>
          )}

          {tab === 'users' && <section className="space-y-4"><div><h1 className="text-2xl font-extrabold">Gestion des utilisateurs</h1><p className="mt-1 text-sm text-slate-400">Rechercher, vérifier ou suspendre un compte.</p></div><div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nom, @pseudo ou statut…" className="h-11 w-full rounded-xl border border-white/10 bg-[#14121f] pl-10 pr-3 text-sm outline-none focus:border-violet-500" /></div><div className="divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-[#11101b]">{profiles.map((p) => <div key={p.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="font-semibold">{p.display_name || p.username} {p.is_verified && <BadgeCheck className="inline text-blue-400" size={15} />}</p><p className="text-xs text-slate-400">@{p.username} · {p.status}</p></div>{!p.is_official && <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={busy} onClick={() => void run({ action: 'verify', id: p.id, value: !p.is_verified })}><BadgeCheck size={14} />{p.is_verified ? 'Retirer badge' : 'Vérifier'}</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => { if (p.status === 'active') { const reason = window.prompt('Motif obligatoire de la suspension (il sera affiché à l’utilisateur à sa prochaine connexion) :'); if (reason?.trim()) void run({ action: 'profileStatus', id: p.id, value: 'suspended', reason: reason.trim() }); else if (reason !== null) toast.error('Le motif de suspension est obligatoire.'); } else if (window.confirm('Réactiver ce compte ?')) void run({ action: 'profileStatus', id: p.id, value: 'active' }); }}><Ban size={14} />{p.status === 'active' ? 'Suspendre' : 'Réactiver'}</Button></div>}</div>)}{!profiles.length && <p className="p-8 text-center text-sm text-slate-400">Aucun utilisateur trouvé.</p>}</div></section>}

          {tab === 'contents' && <section className="space-y-4"><div><h1 className="text-2xl font-extrabold">Publications</h1><p className="mt-1 text-sm text-slate-400">Contrôler les contenus publiés sur GENOS.</p></div><div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher une publication…" className="h-11 w-full rounded-xl border border-white/10 bg-[#14121f] pl-10 pr-3 text-sm outline-none focus:border-violet-500" /></div><div className="divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-[#11101b]">{contents.map((c) => <div key={c.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="break-words text-sm font-semibold">{c.title || 'Publication sans titre'}</p><span className="text-xs text-slate-400">{c.status}</span></div><Button size="sm" variant="outline" disabled={busy} onClick={() => { if (window.confirm(c.status === 'published' ? 'Retirer cette publication ?' : 'Rétablir cette publication ?')) void run({ action: 'contentStatus', id: c.id, value: c.status === 'published' ? 'rejected' : 'published' }); }}>{c.status === 'published' ? 'Retirer' : 'Rétablir'}</Button></div>)}{!contents.length && <p className="p-8 text-center text-sm text-slate-400">Aucune publication trouvée.</p>}</div></section>}

          {tab === 'reports' && <section className="space-y-4"><div><h1 className="text-2xl font-extrabold">Rapports & signalements</h1><p className="mt-1 text-sm text-slate-400">{reports.length} signalement(s) enregistré(s).</p></div><div className="divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-[#11101b]">{reports.length ? reports.map((r) => <article key={r.id} className="p-4"><div className="flex items-start gap-3"><Flag className="mt-1 text-rose-400" size={18} /><div><p className="text-sm font-semibold">{r.reason}</p><p className="mt-1 text-xs text-slate-400">{new Date(r.created_at).toLocaleDateString('fr-FR')} · {r.target_content_id ? `Publication ${r.target_content_id}` : `Profil ${r.target_profile_id}`}</p></div></div></article>) : <p className="p-8 text-center text-sm text-slate-400">Aucun signalement enregistré.</p>}</div></section>}

          {tab === 'ai' && <section className="space-y-4"><div><h1 className="text-2xl font-extrabold">Studio IA</h1><p className="mt-1 text-sm text-slate-400">État du service et dernières tâches vidéo.</p></div><div className="rounded-2xl border border-white/10 bg-[#11101b] p-5"><div className="flex items-center justify-between gap-3"><div><p className="text-xs text-slate-400">Service de génération</p><h2 className="mt-1 text-lg font-bold">{aiPaused ? 'Service en pause' : 'Service actif'}</h2></div><span className={`rounded-full px-3 py-1 text-xs ${aiPaused ? 'bg-orange-500/10 text-orange-300' : 'bg-emerald-500/10 text-emerald-300'}`}>{aiPaused ? 'À vérifier' : 'En ligne'}</span></div>{q.data?.ai?.message && <p className="mt-3 text-sm text-red-300">{q.data.ai.message}</p>}{aiPaused && <Button className="mt-4" disabled={busy} onClick={() => void run({ action: 'resumeAI' })}><RefreshCw size={15} />Reprendre le service</Button>}</div><div className="overflow-hidden rounded-2xl border border-white/10 bg-[#11101b]"><h2 className="border-b border-white/10 p-4 text-sm font-bold">Dernières tâches vidéo</h2>{q.data?.jobs.length ? q.data.jobs.map((j) => <div key={j.id} className="border-b border-white/10 p-4"><div className="flex justify-between gap-3 text-sm"><span>{j.model}</span><span className="text-slate-400">{j.status}</span></div>{j.error && <p className="mt-2 text-xs text-red-300">{j.error}</p>}</div>) : <p className="p-8 text-center text-sm text-slate-400">Aucune tâche vidéo récente.</p>}</div></section>}

          {tab === 'restoreRequests' && <section className="space-y-4"><div><h1 className="text-2xl font-extrabold">Demandes de restauration</h1><p className="mt-1 text-sm text-slate-400">L’administrateur décide après lecture du motif fourni par le créateur. Un refus ne modifie pas la date limite initiale de 180 jours.</p></div><div className="space-y-3">{(q.data?.restoreRequests ?? []).map((r:any) => <article key={r.id} className="rounded-2xl border border-white/10 bg-[#11101b] p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-bold">{r.projects?.title || 'Projet GENOS'}</h2><p className="mt-1 text-xs text-slate-400">Créateur : {r.user_id} · Demande du {new Date(r.created_at).toLocaleString('fr-FR')}</p></div><span className="rounded-full bg-amber-500/10 px-3 py-1 text-xs text-amber-300">En attente</span></div><div className="mt-4 rounded-xl bg-white/[.04] p-3"><p className="mb-1 text-xs font-semibold uppercase tracking-wide text-violet-300">Motif du créateur</p><p className="whitespace-pre-wrap text-sm text-slate-200">{r.reason}</p></div><div className="mt-4 flex flex-wrap gap-2"><Button disabled={busy} onClick={() => {if(window.confirm('Accepter la restauration ? Le projet et sa publication Movie Box seront réactivés.'))void run({action:'restoreProjectRequest',requestId:r.id,decision:'approved'});}}><RotateCcw size={15}/>Accepter</Button><Button variant="destructive" disabled={busy} onClick={() => {if(window.confirm('Refuser cette demande ? La publication restera soumise à son délai initial de 180 jours.'))void run({action:'restoreProjectRequest',requestId:r.id,decision:'rejected'});}}>Refuser</Button></div></article>)}{!q.data?.restoreRequests?.length&&<p className="rounded-xl border border-white/10 p-8 text-center text-sm text-slate-400">Aucune demande en attente.</p>}</div></section>}

          {tab === 'appeals' && <section className="space-y-4"><div><h1 className="text-2xl font-extrabold">Recours des comptes suspendus</h1><p className="mt-1 text-sm text-slate-400">Examinez les informations transmises. Les frais de 0,70 € restent en attente tant qu’un prestataire de paiement n’est pas configuré.</p></div><div className="space-y-3">{(q.data?.appeals ?? []).map((appeal:any) => <article key={appeal.id} className="rounded-2xl border border-white/10 bg-[#11101b] p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="font-bold">{appeal.full_name} · {appeal.age} ans</h2><p className="mt-1 text-xs text-slate-400">Compte : {appeal.user_id} · {new Date(appeal.created_at).toLocaleString('fr-FR')}</p></div><span className={`rounded-full px-3 py-1 text-xs ${appeal.status === 'pending' ? 'bg-amber-500/10 text-amber-300' : appeal.status === 'approved' ? 'bg-emerald-500/10 text-emerald-300' : 'bg-red-500/10 text-red-300'}`}>{appeal.status === 'pending' ? 'À examiner' : appeal.status === 'approved' ? 'Accepté' : 'Refusé'}</span></div><div className="mt-3 rounded-xl bg-white/[.04] p-3"><p className="text-xs font-semibold uppercase text-violet-300">Motif de l’appel</p><p className="mt-1 whitespace-pre-wrap text-sm">{appeal.appeal_reason}</p>{appeal.additional_details && <><p className="mt-3 text-xs font-semibold uppercase text-violet-300">Informations complémentaires</p><p className="mt-1 whitespace-pre-wrap text-sm">{appeal.additional_details}</p></>}</div><div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400"><span>Frais : {Number(appeal.fee_amount).toFixed(2)} €</span><span>Paiement : {appeal.payment_status === 'pending_configuration' ? 'Non configuré — aucun débit' : appeal.payment_status}</span></div>{appeal.status === 'pending' && <div className="mt-4 flex flex-wrap gap-2"><Button disabled={busy} onClick={() => {if(window.confirm('Accepter ce recours et réactiver le compte ?'))void run({action:'reviewAccountAppeal',appealId:appeal.id,decision:'approved'});}}>Accepter et réactiver</Button><Button variant="destructive" disabled={busy} onClick={() => {const response=window.prompt('Motif du refus (facultatif) :') ?? '';if(window.confirm('Confirmer le refus de ce recours ?'))void run({action:'reviewAccountAppeal',appealId:appeal.id,decision:'rejected',response});}}>Refuser</Button></div>}</article>)}{!q.data?.appeals?.length && <p className="rounded-xl border border-white/10 p-8 text-center text-sm text-slate-400">Aucun recours reçu.</p>}</div></section>}
          {tab === 'ads' && <AdminAdPlacementManager adminToken={adminToken ?? ''} />}
          {tab === 'contentBot' && <AdminContentBot adminToken={adminToken ?? ''} />}
          {tab === 'settings' && <section className="space-y-3"><h1 className="text-2xl font-extrabold">Paramètres</h1><form onSubmit={async (event) => { event.preventDefault(); if (!adminToken) return; setPasswordBusy(true); try { const result = await changePasswordFn({ data: { token: adminToken, rememberMe, currentPassword: currentAdminPassword, newPassword: newAdminPassword, confirmation: confirmAdminPassword } }); if (rememberMe) { window.localStorage.setItem('genos-admin-dashboard-token', result.token); window.sessionStorage.removeItem('genos-admin-dashboard-token'); } else { window.sessionStorage.setItem('genos-admin-dashboard-token', result.token); window.localStorage.removeItem('genos-admin-dashboard-token'); } setAdminToken(result.token); setCurrentAdminPassword(''); setNewAdminPassword(''); setConfirmAdminPassword(''); toast.success('Mot de passe administrateur modifié.'); } catch (error) { toast.error(error instanceof Error ? error.message : 'Modification impossible.'); } finally { setPasswordBusy(false); } }} className="space-y-3 rounded-2xl border border-violet-500/25 bg-[#11101b] p-4"><p className="font-semibold">Modifier le mot de passe administrateur</p><p className="text-sm text-slate-400">Le nouveau mot de passe doit contenir au moins 12 caractères. Les autres sessions administrateur seront déconnectées.</p><input type="password" autoComplete="current-password" required placeholder="Mot de passe actuel" value={currentAdminPassword} onChange={e=>setCurrentAdminPassword(e.target.value)} className="genos-input"/><input type="password" autoComplete="new-password" required minLength={12} maxLength={128} placeholder="Nouveau mot de passe (12 caractères minimum)" value={newAdminPassword} onChange={e=>setNewAdminPassword(e.target.value)} className="genos-input"/><input type="password" autoComplete="new-password" required minLength={12} maxLength={128} placeholder="Confirmer le nouveau mot de passe" value={confirmAdminPassword} onChange={e=>setConfirmAdminPassword(e.target.value)} className="genos-input"/><Button type="submit" disabled={passwordBusy || newAdminPassword !== confirmAdminPassword}>{passwordBusy ? 'Enregistrement…' : 'Modifier le mot de passe'}</Button></form><div className="rounded-2xl border border-white/10 bg-[#11101b] p-4"><p className="font-semibold">Actualisation des données</p><p className="mt-1 text-sm text-slate-400">Les données affichées proviennent des services GENOS actuellement connectés.</p><Button className="mt-3" variant="outline" disabled={q.isFetching} onClick={() => void q.refetch()}><RefreshCw size={15} />Actualiser</Button></div></section>}

          {tab === 'votes' && <section className="space-y-4"><div><h1 className="text-2xl font-extrabold">Vote Anime du Mois</h1><p className="mt-1 text-sm text-slate-400">Configurez le duel mensuel, les deux affiches et le calendrier de vote. Cette rubrique est maintenant directement accessible depuis la navigation administrateur.</p></div><AdminAnimeVoteSettings adminToken={adminToken ?? ''} /></section>}

          {tab === 'profile' && <section className="space-y-4"><h1 className="text-2xl font-extrabold">Profil administrateur</h1><div className="flex items-center gap-4 rounded-2xl border border-violet-500/25 bg-[#151020] p-5"><div className="flex h-14 w-14 items-center justify-center rounded-full bg-violet-600/20 text-violet-300"><ShieldCheck size={28} /></div><div><p className="font-bold">Administrateur GENOS</p><p className="text-xs text-slate-400">Session authentifiée</p><span className="mt-2 inline-flex rounded-full bg-emerald-500/10 px-2.5 py-1 text-[10px] text-emerald-300"><CheckCircle2 size={12} className="mr-1" /> Accès vérifié</span></div></div></section>}
        </main>

        <nav aria-label="Navigation administration" className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#090812]/95 px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 backdrop-blur-xl sm:hidden">
          <div className="mx-auto flex max-w-full gap-1 overflow-x-auto overscroll-x-contain [scrollbar-width:thin]">
            {navItems.map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" onClick={() => go(id)} aria-current={tab === id ? 'page' : undefined}
                className={`flex min-w-[68px] shrink-0 flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-[10px] font-medium transition ${tab === id ? 'bg-violet-500/10 text-violet-400' : 'text-slate-500'}`}>
                <Icon size={19} /><span>{label}</span>{tab === id && <span className="h-0.5 w-7 rounded-full bg-violet-500" />}
              </button>
            ))}
          </div>
        </nav>
      </div>
    </Shell>
  );
}
