import { useMemo, useState } from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import {
  Activity, ArrowUpRight, BadgeCheck, Ban, Bell, EyeOff, Film,
  Flag, LayoutDashboard, RefreshCw, Search, ShieldCheck, Sparkles, Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Shell, seo } from '@/components/genos/ui';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/use-auth';
import { getAdminAccess, adminOverview, adminAction } from '@/lib/admin.functions';

export const Route = createFileRoute('/admin')({
  head: () => seo('Administration — GENOS', 'Tableau de bord de gestion de GENOS.'),
  component: Admin,
});

type AdminTab = 'overview' | 'profiles' | 'contents' | 'reports' | 'ai';

const tabs: { id: AdminTab; label: string; short: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Vue générale', short: 'Accueil', icon: LayoutDashboard },
  { id: 'profiles', label: 'Utilisateurs', short: 'Membres', icon: Users },
  { id: 'contents', label: 'Publications', short: 'Contenus', icon: Film },
  { id: 'reports', label: 'Signalements', short: 'Alertes', icon: Flag },
  { id: 'ai', label: 'Studio IA', short: 'Studio', icon: Sparkles },
];

function Metric({ label, value, icon: Icon, hint }: {
  label: string;
  value: number | null | undefined;
  icon: typeof Users;
  hint?: string;
}) {
  return (
    <article className="min-w-0 rounded-2xl border border-white/10 bg-white/[0.035] p-3 sm:p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        <span className="rounded-xl bg-primary/15 p-2 text-primary"><Icon size={17} /></span>
      </div>
      <p className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
        {typeof value === 'number' ? value.toLocaleString('fr-FR') : '—'}
      </p>
      {hint && <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}
    </article>
  );
}

function Admin() {
  const { user } = useAuth();
  const accessFn = useServerFn(getAdminAccess);
  const fetch = useServerFn(adminOverview);
  const act = useServerFn(adminAction);
  const client = useQueryClient();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);

  const access = useQuery({
    queryKey: ['admin-access', user?.id],
    enabled: !!user,
    queryFn: () => accessFn(),
    retry: false,
  });
  const q = useQuery({
    queryKey: ['admin-overview', user?.id],
    enabled: access.data?.isAdmin === true,
    queryFn: () => fetch(),
    retry: false,
  });

  const run = async (data: NonNullable<Parameters<typeof act>[0]>['data']) => {
    setBusy(true);
    try {
      await act({ data });
      await client.invalidateQueries({ queryKey: ['admin-overview'] });
      toast.success('Modification enregistrée.');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Action refusée.');
    } finally {
      setBusy(false);
    }
  };

  const profiles = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('fr');
    return (q.data?.profiles ?? []).filter((p) =>
      !term || [p.display_name, p.username, p.status].some((v) => v?.toLocaleLowerCase('fr').includes(term)),
    );
  }, [q.data?.profiles, search]);

  const contents = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('fr');
    return (q.data?.contents ?? []).filter((c) =>
      !term || [c.title, c.status].some((v) => v?.toLocaleLowerCase('fr').includes(term)),
    );
  }, [q.data?.contents, search]);

  const pendingCount = q.data?.reports.length ?? 0;
  const aiPaused = q.data?.ai?.status === 'paused';

  if (!user) {
    return <Shell><div className="mx-auto max-w-md px-4 py-20 text-center"><ShieldCheck className="mx-auto mb-4 text-primary" size={36} /><h1 className="text-2xl font-bold">Espace administrateur</h1><p className="my-3 text-sm text-muted-foreground">Connectez-vous avec votre compte administrateur GENOS.</p><Button asChild className="mt-3"><Link to="/sign-in">Se connecter</Link></Button></div></Shell>;
  }

  if (access.isPending) {
    return <Shell><div className="mx-auto max-w-md px-4 py-24 text-center text-sm text-muted-foreground">Vérification sécurisée de l’accès administrateur…</div></Shell>;
  }

  if (!access.data?.isAdmin) {
    return <Shell><div className="mx-auto max-w-md px-4 py-24 text-center"><ShieldCheck className="mx-auto mb-4 text-muted-foreground" size={36} /><h1 className="text-xl font-bold">Accès réservé</h1><p role="alert" className="mt-2 text-sm text-muted-foreground">Ce compte ne possède pas les autorisations administrateur.</p><Button asChild variant="outline" className="mt-5"><Link to="/">Retour à GENOS</Link></Button></div></Shell>;
  }

  return (
    <Shell>
      <div className="min-h-[calc(100vh-4rem)] bg-background pb-24 sm:pb-10">
        <header className="sticky top-0 z-30 border-b border-white/10 bg-background/95 px-4 py-3 backdrop-blur-xl sm:px-6">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary/15 text-primary"><ShieldCheck size={22} /></div>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">GENOS OFFICIEL</p>
                <h1 className="truncate text-base font-bold sm:text-lg">Administration</h1>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="hidden items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-400 sm:inline-flex"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Sécurisé</span>
              <Button variant="outline" size="icon" className="h-9 w-9 rounded-xl" aria-label="Actualiser" disabled={q.isFetching} onClick={() => void q.refetch()}><RefreshCw size={16} className={q.isFetching ? 'animate-spin' : ''} /></Button>
              <Button asChild variant="outline" size="sm" className="hidden rounded-xl sm:inline-flex"><Link to="/">Voir GENOS <ArrowUpRight size={14} /></Link></Button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-8">
          <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="mb-1 text-xs font-medium text-muted-foreground">Centre de contrôle</p>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{tabs.find((item) => item.id === tab)?.label}</h2>
              <p className="mt-1 text-sm text-muted-foreground">Gérez la plateforme GENOS depuis un seul espace.</p>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground"><Activity size={14} className="text-primary" /> Données synchronisées avec GENOS</div>
          </div>

          {q.isError && <div role="alert" className="mb-5 rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">Le tableau de bord est momentanément indisponible. Vérifiez la connexion puis actualisez.</div>}

          {tab === 'overview' && q.data && (
            <>
              <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Metric label="Comptes inscrits" value={q.data.metrics.users} icon={Users} />
                <Metric label="Actifs · 7 jours" value={q.data.metrics.active7Days} icon={Activity} />
                <Metric label="Actifs · 30 jours" value={q.data.metrics.active30Days} icon={Activity} />
                <Metric label="Publications actives" value={q.data.metrics.publications} icon={Film} />
                <Metric label="Vues cumulées" value={q.data.metrics.views} icon={ArrowUpRight} />
                <Metric label="Signalements" value={pendingCount} icon={Flag} />
                <Metric label="Tâches vidéo IA" value={q.data.jobs.length} icon={Sparkles} />
                <Metric label="Comptes Premium" value={q.data.metrics.premiumAccounts} icon={BadgeCheck} hint="Donnée de facturation non reliée" />
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <button onClick={() => { setTab('reports'); setSearch(''); }} className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.035] p-4 text-left transition hover:border-primary/40">
                  <span className="flex items-center gap-3"><span className="rounded-xl bg-orange-500/10 p-3 text-orange-400"><Flag size={19} /></span><span><strong className="block text-sm">Modération et signalements</strong><span className="text-xs text-muted-foreground">{pendingCount} signalement(s) enregistré(s)</span></span></span><ArrowUpRight size={17} className="text-muted-foreground" />
                </button>
                <button onClick={() => { setTab('ai'); setSearch(''); }} className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.035] p-4 text-left transition hover:border-primary/40">
                  <span className="flex items-center gap-3"><span className="rounded-xl bg-primary/15 p-3 text-primary"><Sparkles size={19} /></span><span><strong className="block text-sm">Service de création IA</strong><span className="text-xs text-muted-foreground">{aiPaused ? 'Service en pause' : 'État du service et tâches'}</span></span></span><ArrowUpRight size={17} className="text-muted-foreground" />
                </button>
              </div>
              <p className="mt-5 text-[11px] leading-relaxed text-muted-foreground">Les chiffres affichés proviennent des données disponibles dans GENOS. Les revenus, la facturation Premium et les statistiques publicitaires ne sont pas encore reliés à cet écran.</p>
            </>
          )}

          {tab === 'profiles' && (
            <section className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.025]">
              <div className="border-b border-white/10 p-3 sm:p-4"><div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher un nom, @pseudo ou statut…" className="h-11 w-full rounded-xl border border-white/10 bg-background pl-10 pr-3 text-sm outline-none transition focus:border-primary" /></div></div>
              <div className="divide-y divide-white/10">
                {profiles.map((p) => <div key={p.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <Link to="/@{$username}" params={{ username: p.username }} className="min-w-0">
                    <span className="flex items-center gap-1.5 font-semibold">{p.display_name || p.username} {p.is_verified && <BadgeCheck size={15} className="shrink-0 text-verified" />}</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">@{p.username} · {p.status}</span>
                  </Link>
                  {!p.is_official && <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => void run({ action: 'verify', id: p.id, value: !p.is_verified })}><BadgeCheck size={15} />{p.is_verified ? 'Retirer badge' : 'Vérifier'}</Button>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => { if (window.confirm(p.status === 'active' ? 'Suspendre ce profil ?' : 'Réactiver ce profil ?')) void run({ action: 'profileStatus', id: p.id, value: p.status === 'active' ? 'suspended' : 'active' }); }}><Ban size={15} />{p.status === 'active' ? 'Suspendre' : 'Réactiver'}</Button>
                  </div>}
                </div>)}
                {!profiles.length && <p className="p-8 text-center text-sm text-muted-foreground">Aucun utilisateur trouvé.</p>}
              </div>
              <p className="border-t border-white/10 px-4 py-3 text-xs text-muted-foreground">{profiles.length} profil(s) affiché(s) · liste limitée aux 100 derniers profils chargés</p>
            </section>
          )}

          {tab === 'contents' && (
            <section className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.025]">
              <div className="border-b border-white/10 p-3"><div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher une publication…" className="h-11 w-full rounded-xl border border-white/10 bg-background pl-10 pr-3 text-sm outline-none focus:border-primary" /></div></div>
              <div className="divide-y divide-white/10">
                {contents.map((c) => <div key={c.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="break-words text-sm font-semibold">{c.title || 'Publication sans titre'}</p><span className="mt-1 inline-flex rounded-full bg-white/5 px-2.5 py-1 text-[11px] text-muted-foreground">{c.status}</span></div><Button size="sm" variant="outline" disabled={busy} onClick={() => { if (window.confirm(c.status === 'published' ? 'Retirer cette publication ?' : 'Rétablir cette publication ?')) void run({ action: 'contentStatus', id: c.id, value: c.status === 'published' ? 'rejected' : 'published' }); }}><EyeOff size={15} />{c.status === 'published' ? 'Retirer' : 'Rétablir'}</Button></div>)}
                {!contents.length && <p className="p-8 text-center text-sm text-muted-foreground">Aucune publication trouvée.</p>}
              </div>
              <p className="border-t border-white/10 px-4 py-3 text-xs text-muted-foreground">{contents.length} contenu(s) affiché(s) · liste limitée aux 100 derniers contenus chargés</p>
            </section>
          )}

          {tab === 'reports' && (
            <section className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.025]">
              {q.data?.reports.length ? <div className="divide-y divide-white/10">{q.data.reports.map((r) => <article key={r.id} className="p-4"><div className="flex items-start gap-3"><span className="rounded-xl bg-orange-500/10 p-2.5 text-orange-400"><Flag size={17} /></span><div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold">{r.reason}</p><p className="mt-1 text-xs text-muted-foreground">{new Date(r.created_at).toLocaleDateString('fr-FR')} · {r.target_content_id ? `Publication ${r.target_content_id}` : `Profil ${r.target_profile_id}`}</p></div></div></article>)}</div> : <p className="p-10 text-center text-sm text-muted-foreground">Aucun signalement enregistré.</p>}
            </section>
          )}

          {tab === 'ai' && (
            <section className="space-y-4">
              <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs text-muted-foreground">État du service de génération</p><h3 className="mt-1 text-lg font-bold">{aiPaused ? 'Service en pause' : 'Service actif'}</h3></div><span className={`rounded-full px-3 py-1 text-xs font-semibold ${aiPaused ? 'bg-orange-500/10 text-orange-400' : 'bg-emerald-500/10 text-emerald-400'}`}>{aiPaused ? 'À vérifier' : 'Opérationnel'}</span></div>
                {q.data?.ai?.message && <p className="mt-3 break-words text-sm text-destructive">{q.data.ai.message}</p>}
                {aiPaused && <Button className="mt-4 w-full sm:w-auto" disabled={busy} onClick={() => void run({ action: 'resumeAI' })}><RefreshCw size={15} />Reprendre le service</Button>}
              </div>
              <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.025]"><div className="border-b border-white/10 px-4 py-3"><h3 className="text-sm font-semibold">Dernières tâches vidéo</h3></div>
                {q.data?.jobs.length ? <div className="divide-y divide-white/10">{q.data.jobs.map((j) => <article key={j.id} className="p-4"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold">{j.model}</p><span className="rounded-full bg-white/5 px-2.5 py-1 text-[11px] text-muted-foreground">{j.status}</span></div>{j.error && <p className="mt-2 break-words text-xs text-destructive">{j.error}</p>}</article>)}</div> : <p className="p-8 text-center text-sm text-muted-foreground">Aucune tâche vidéo récente.</p>}
              </div>
            </section>
          )}
        </main>

        <nav aria-label="Navigation administration" className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-background/95 px-1 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 backdrop-blur-xl sm:hidden">
          <div className="mx-auto grid max-w-lg grid-cols-5 gap-1">
            {tabs.map(({ id, short, icon: Icon }) => <button key={id} onClick={() => { setTab(id); setSearch(''); }} aria-current={tab === id ? 'page' : undefined} className={`flex min-w-0 flex-col items-center gap-1 rounded-xl px-1 py-2 text-[10px] font-medium transition ${tab === id ? 'bg-primary/15 text-primary' : 'text-muted-foreground'}`}><Icon size={19} /><span className="truncate">{short}</span>{id === 'reports' && pendingCount > 0 && <span className="sr-only">{pendingCount} signalements</span>}</button>)}
          </div>
        </nav>
      </div>
    </Shell>
  );
}
