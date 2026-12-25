import { useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight, BadgeCheck, ChevronRight, Clapperboard, Compass, Film, LogOut, Menu, Search, Sparkles, UserRound, Users, X, House, Plus, Cast, MoreVertical, Bell, Crown, Bookmark, Megaphone, ShieldCheck, CircleHelp, Vote, Languages, ChevronDown, Wallet, Tv,
} from "lucide-react";
import { SignedIn, SignedOut, useAuth } from "@/hooks/use-auth";
import type { CreatorSummary } from "@/lib/genos-api";
import officialLogo from "@/assets/genos-official.png.asset.json";
import { CreatorFollowButton, NotificationBell } from "./social-tools";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getAdminAccess } from "@/lib/admin.functions";
import { useLiveViews } from "@/hooks/use-live-views";
import { myProfileQuery } from "@/lib/genos-api";
import { GENOS_NAVIGATION } from "@/lib/genos-navigation";
import { useLanguage } from "@/lib/language";
import "./reference-layout.css";

export function Logo() {
  const { t } = useLanguage();
  return (
    <Link to="/" aria-label={`GENOS, ${t("nav.home")}`} className="brand-mark inline-flex items-center gap-2.5">
      <img src={officialLogo.url} alt="GENOS" className="h-14 w-14 object-contain" />
      <span className="text-foreground">GENOS</span>
    </Link>
  );
}

const nav = [
  { label: "nav.home", href: "/", icon: Compass },
  { label: "header.studio", href: "/studio", icon: Sparkles },
  { label: "nav.movieBox", href: "/movie-box", icon: Film },
  { label: "nav.shorts", href: "/shorts", icon: Clapperboard },
  { label: "home.discoverCreators", href: "/search", icon: Users },
  { label: "nav.profile", href: "/profile", icon: UserRound },
] as const;

function Navigation({ current }: { current: string }) {
  const { t } = useLanguage();
  const icons = { home: House, compass: Compass, shorts: Clapperboard, plus: Plus, movie: Clapperboard, profile: UserRound };
  return <nav className="genos-bottom-nav" aria-label={t("common.navigation")}><div className="genos-bottom-nav-inner">
    {GENOS_NAVIGATION.map(({label,href,symbol}) => {
      const Icon = icons[symbol];
      const active = current === href || (href === '/profile' && current.startsWith('/@'));
      const translatedLabel = symbol === "home" ? t("nav.home") : symbol === "shorts" ? t("nav.shorts") : symbol === "plus" ? t("nav.create") : symbol === "movie" ? t("nav.movieBox") : t("nav.profile");
      return <Link key={href} to={href} className="genos-bottom-link" aria-label={symbol === 'plus' ? `${translatedLabel} — Studio` : translatedLabel} aria-current={active ? 'page' : undefined}>
        {symbol === 'plus' ? <div className="genos-create-symbol"><Icon /></div> : <Icon />}<span>{translatedLabel}</span>
      </Link>;
    })}
  </div></nav>;
}

function Header({ reference = false }: { reference?: boolean }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { signOut, user } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const mine = useQuery(myProfileQuery(user?.id ?? null));
  const adminAccessFn = useServerFn(getAdminAccess);
  const adminAccess = useQuery({ queryKey: ["admin-access", user?.id], enabled: reference && Boolean(user), queryFn: () => adminAccessFn({ data: {} }), retry: false });
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const current = location.pathname;
  const closeMenu = () => { setMenuOpen(false); setAccountOpen(false); setSettingsOpen(false); setHelpOpen(false); };
  const doSignOut = async () => { closeMenu(); await signOut(); void navigate({ to: "/" }); };
  const switchAccount = async () => { closeMenu(); if (user) await signOut(); void navigate({ to: "/sign-in" }); };
  if (reference) return <>
    <header className="topbar sticky top-0 z-40"><div className="shell flex h-full items-center justify-between gap-2">
      <Logo /><div className="reference-header-tools">
        <Button variant="ghost" size="icon" title={t("header.cast")} aria-label={t("header.cast")} onClick={() => { void navigate({to:'/movie-box'}); }}><Cast /></Button>
        <Link to="/search" title={t("header.search")} aria-label={t("header.search")}><Search /></Link>
        {user ? <NotificationBell /> : <Button asChild variant="ghost" size="icon"><Link to="/sign-in" title={t("header.notifications")} aria-label={t("header.notifications")}><Bell /></Link></Button>}
        <Link to="/profile" className="reference-header-avatar" aria-label={t("header.profile")}><Avatar name={mine.data?.displayName ?? 'GENOS'} url={mine.data?.avatarUrl ?? null} /></Link>
        <Button variant="ghost" size="icon" aria-label={t("header.menu")} title={t("header.menu")} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}><MoreVertical /></Button>
      </div>
    </div>{menuOpen && <div className="shell reference-menu-panel genos-menu-panel">
      <div className="genos-menu-heading"><h2>Menu</h2><span>Votre espace GENOS</span></div>
      <div className="genos-language-switch" role="group" aria-label={t("header.language")}>
        <Languages size={17} /><span>{t("header.language")}</span>
        <button type="button" data-active={language === "fr"} aria-pressed={language === "fr"} onClick={() => setLanguage("fr")}>{t("header.french")}</button>
        <button type="button" data-active={language === "en"} aria-pressed={language === "en"} onClick={() => setLanguage("en")}>{t("header.english")}</button>
      </div>

      {user ? <section className="genos-menu-account">
        <Link to="/profile" onClick={closeMenu} className="genos-menu-account-main">
          <Avatar name={mine.data?.displayName ?? user.email ?? "GENOS"} url={mine.data?.avatarUrl ?? null} />
          <span><strong>{mine.data?.displayName ?? "Mon compte GENOS"}</strong><small>Voir votre profil</small></span>
        </Link>
        <button type="button" className="genos-menu-chevron" aria-expanded={accountOpen} aria-label="Options du compte" onClick={() => setAccountOpen(!accountOpen)}><ChevronDown size={21} /></button>
        {accountOpen && <div className="genos-menu-subpanel">
          <Link to="/profile" onClick={closeMenu}>Gérer mon profil</Link>
          <button type="button" onClick={() => void switchAccount()}>Changer de compte</button>
        </div>}
      </section> : <Link to="/sign-in" onClick={closeMenu} className="genos-menu-account genos-menu-login"><UserRound /><span><strong>Se connecter</strong><small>Accéder à votre compte GENOS</small></span></Link>}


      <nav className="genos-menu-grid" aria-label="Fonctionnalités GENOS">
        <Link to="/studio" onClick={closeMenu}><Sparkles /><span>Créateur Studio</span></Link>
        <Link to="/movie-box" onClick={closeMenu}><Film /><span>Movie Box</span></Link>
        <Link to="/box-officiel" onClick={closeMenu}><Tv /><span>Box officiel</span></Link>
        <Link to="/shorts" onClick={closeMenu}><Clapperboard /><span>Shorts</span></Link>
        <Link to="/profile" hash="profile-contents" onClick={closeMenu}><Clapperboard /><span>Mes contenus</span></Link>
        <Link to="/premium" onClick={closeMenu}><Crown /><span>Premium</span></Link>
        <Link to="/club" onClick={closeMenu}><Users /><span>Clubs</span></Link>
        <Link to="/vote" onClick={closeMenu}><Vote /><span>Vote Anime</span></Link>
        <Link to="/ads" onClick={closeMenu}><Megaphone /><span>Publicité</span></Link>
        <Link to="/profile" hash="profile-contents" onClick={closeMenu}><Wallet /><span>Booster mes contenus</span></Link>
        <Link to="/library" onClick={closeMenu}><Bookmark /><span>Ma bibliothèque</span></Link>
        <Link to="/search" onClick={closeMenu}><Search /><span>Découvrir les créateurs</span></Link>
        {(adminAccess.data?.isAdmin || user.email?.toLowerCase() === "billongekengjosephmariedevaleu@gmail.com") && <Link to="/admin" onClick={closeMenu}><ShieldCheck /><span>Tableau de bord</span></Link>}
      </nav>

      <section className="genos-menu-accordion">
        <button type="button" onClick={() => setSettingsOpen(!settingsOpen)} aria-expanded={settingsOpen}><ShieldCheck /><span>Paramètres et confidentialité</span><ChevronDown className={settingsOpen ? "is-open" : ""} /></button>
        {settingsOpen && <div className="genos-menu-subpanel">
          <Link to="/confidentialite" onClick={closeMenu}>Confidentialité</Link>
          {user && <Link to="/genos-pro" onClick={closeMenu}><Wallet size={16} className="mr-2 inline-block" />GENOS Pro — Monétisation</Link>}
          <Link to="/conditions" onClick={closeMenu}>Conditions d’utilisation</Link>
          <div className="genos-language-switch genos-language-inline"><span>Langue</span><button type="button" data-active={language === "fr"} onClick={() => setLanguage("fr")}>Français</button><button type="button" data-active={language === "en"} onClick={() => setLanguage("en")}>English</button></div>
        </div>}
      </section>
      <section className="genos-menu-accordion">
        <button type="button" onClick={() => setHelpOpen(!helpOpen)} aria-expanded={helpOpen}><CircleHelp /><span>Aide et assistance</span><ChevronDown className={helpOpen ? "is-open" : ""} /></button>
        {helpOpen && <div className="genos-menu-subpanel"><Link to="/search" onClick={closeMenu}>Rechercher sur GENOS</Link><Link to="/conditions" onClick={closeMenu}>Consulter les conditions d’utilisation</Link></div>}
      </section>
      {user ? <button type="button" className="genos-menu-signout" onClick={() => void doSignOut()}><LogOut size={18} />Se déconnecter</button> : <Link to="/sign-in" onClick={closeMenu} className="genos-menu-signout"><UserRound size={18} />Se connecter</Link>}
    </div>}</header><Navigation current={current} />
  </>;
  return (
    <header className="topbar sticky top-0 z-40">
      <div className="shell flex h-full items-center justify-between">
        <Logo />
        <nav className="hidden min-w-0 items-center gap-1 xl:flex" aria-label={t("common.navigation")}>{nav.map(({ label, href, icon: Icon }) => <Link key={href} to={href} aria-current={current === href ? "page" : undefined} className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition ${current === href ? "bg-violet-500/15 text-violet-200" : "text-zinc-300 hover:bg-white/[.06] hover:text-white"}`}><Icon size={16} /><span>{t(label)}</span></Link>)}</nav>
        <div className="flex items-center gap-2">
          <SignedIn><NotificationBell /></SignedIn>
          <Link to="/search" className="grid h-10 w-10 place-items-center rounded-full text-zinc-400 transition hover:bg-white/[.06] hover:text-white" aria-label={t("header.search")}><Search size={19} /></Link>
          <SignedOut><Link to="/sign-in" className="hidden rounded-full border border-white/10 px-4 py-2 text-[12px] font-semibold text-zinc-200 transition hover:border-violet-400/40 hover:text-white sm:inline-flex">{t("header.signIn")}</Link></SignedOut>
          <SignedIn><button onClick={() => void doSignOut()} className="hidden items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-[12px] font-medium text-zinc-300 hover:text-white sm:flex"><LogOut size={14} /> {t("header.signOut")}</button></SignedIn>
          <button className="grid h-9 w-9 place-items-center rounded-full text-zinc-400 xl:hidden" onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? t("header.closeMenu") : t("header.openMenu")} aria-expanded={menuOpen}>{menuOpen ? <X size={18} /> : <Menu size={18} />}</button>
        </div>
      </div>
      {menuOpen && (
        <div className="absolute inset-x-0 top-full border-b border-white/10 bg-[#0d0d14] p-4 xl:hidden">
          <nav className="mx-auto flex max-w-4xl flex-wrap gap-2">
            {nav.map(({ label, href, icon: Icon }) => (
              <Link key={href} to={href} onClick={() => setMenuOpen(false)} className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-zinc-300 hover:bg-white/[.05]"><Icon size={16} />{t(label)}</Link>
            ))}
            <Link to="/search" onClick={() => setMenuOpen(false)} className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-zinc-300 hover:bg-white/[.05]"><Search size={16} />{t("home.discoverCreators")}</Link>
            <SignedOut><Link to="/sign-in" onClick={() => setMenuOpen(false)} className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-violet-200 hover:bg-violet-400/[.08]">{t("header.signIn")}</Link></SignedOut>
            <SignedIn><button onClick={() => void doSignOut()} className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-zinc-300 hover:bg-white/[.05]"><LogOut size={16} />{t("header.signOut")}</button></SignedIn>
          </nav>
        </div>
      )}
    </header>
  );
}

export function Shell({ children, immersive = false, reference = false }: { children: ReactNode; immersive?: boolean; reference?: boolean }) {
  const current = useLocation().pathname;
  useLiveViews();
  return (
    <div className={`min-h-[100dvh] bg-background text-foreground ${reference ? "reference-page" : ""}`}>
      <Header reference={reference} />
      <main className={immersive ? "overflow-hidden" : "pb-28"}>{children}</main>
      {!immersive && !reference && <Navigation current={current} />}
      {!immersive && !reference && (
        <footer className="shell hidden border-t border-white/[.07] py-8 text-xs text-zinc-600 md:flex md:items-center md:justify-between">
          <Logo /><span>Un espace pour les histoires qui n’attendent qu’à exister.</span><Link to="/search" className="hover:text-zinc-300">Explorer les créateurs</Link>
        </footer>
      )}
    </div>
  );
}

export function PageHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return (
    <div className="mb-9 max-w-3xl fade-up">
      <p className="mb-3 text-[10px] font-semibold uppercase tracking-[.24em] text-violet-300">{eyebrow}</p>
      <h1 className="genos-display text-4xl font-bold leading-[1.08] text-white sm:text-5xl">{title}</h1>
      <p className="mt-4 max-w-2xl text-sm leading-7 text-zinc-400 sm:text-base">{description}</p>
    </div>
  );
}

export function Skeletons({ count = 3 }: { count?: number }) {
  return <div className="flex gap-4 overflow-hidden">{Array.from({ length: count }, (_, i) => <div key={i} className="h-28 min-w-[260px] animate-pulse rounded-2xl border border-white/[.05] bg-white/[.025]" />)}</div>;
}

export function QueryError({ retry }: { retry: () => void }) {
  return (
    <div className="rounded-2xl border border-red-400/15 bg-red-400/[.04] p-5 text-sm text-zinc-300" role="alert">
      <p>Impossible de charger ces informations pour le moment.</p>
      <button onClick={retry} className="mt-3 text-violet-300 underline underline-offset-4">Réessayer</button>
    </div>
  );
}

export function Avatar({ name, url, size = "md" }: { name: string; url?: string | null; size?: "md" | "lg" }) {
  const dimensions = size === "lg" ? "h-20 w-20 text-2xl" : "h-12 w-12 text-sm";
  return url ? <img className={`${dimensions} rounded-full object-cover`} src={url} alt={`Portrait de ${name}`} /> : (
    <div aria-label={`Avatar de ${name}`} className={`${dimensions} grid shrink-0 place-items-center rounded-full border border-violet-300/20 bg-[linear-gradient(145deg,rgba(139,92,246,.30),rgba(76,29,149,.13))] font-semibold text-violet-100`}>{name?.slice(0, 1).toUpperCase() || "G"}</div>
  );
}

export function Verified() {
  return <BadgeCheck size={15} className="ml-1 shrink-0 fill-verified text-verified [&>path:last-child]:stroke-white" aria-label="Compte vérifié" />;
}

export function CreatorTile({ person }: { person: CreatorSummary }) {
  return (
    <div className="soft-card group flex min-w-[280px] max-w-[420px] flex-1 items-center gap-3 rounded-2xl p-4 transition duration-200 hover:-translate-y-0.5 hover:border-violet-300/25">
      <Link to="/@{$username}" params={{ username: person.username }} className="flex min-w-0 flex-1 items-center gap-4">
        <Avatar name={person.displayName} url={person.avatarUrl} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center"><h3 className="truncate text-sm font-semibold text-white">{person.displayName}</h3>{person.isVerified && <Verified />}</div>
          <p className="mt-0.5 truncate text-xs text-zinc-500">@{person.username}</p>
          {person.bio && <p className="mt-2 line-clamp-1 text-xs text-zinc-400">{person.bio}</p>}
        </div>
        <ChevronRight size={16} className="shrink-0 text-zinc-600 transition group-hover:translate-x-0.5 group-hover:text-violet-300" />
      </Link>
      <CreatorFollowButton profileId={person.id} username={person.username} compact />
    </div>
  );
}

export function EmptyScreen({ type }: { type: "catalog" | "shorts" | "studio" }) {
  const content = {
    catalog: { eyebrow: "Movie Box", title: "Un écran encore vierge.", desc: "Movie Box accueillera les films et œuvres publiés par les créateurs GENOS. Aucun contenu n’est disponible pour le moment.", icon: Film, action: "Découvrir les créateurs", href: "/search", foot: "Le catalogue s’ouvrira quand des œuvres seront réellement publiées." },
    shorts: { eyebrow: "Shorts", title: "Le format court, bientôt.", desc: "Un espace pensé pour les récits courts et les idées en mouvement. Aucune vidéo courte n’a encore été publiée sur GENOS.", icon: Clapperboard, action: "Explorer les créateurs", href: "/search", foot: "Seuls les contenus publiés apparaîtront ici." },
    studio: { eyebrow: "GENOS Studio", title: "Les outils de création arrivent.", desc: "Le studio de génération n’est pas encore connecté. Aucune génération ne peut être lancée pour le moment.", icon: Sparkles, action: "Créer mon profil", href: "/onboarding", foot: "Cette page restera clairement indiquée comme indisponible tant que les outils ne seront pas reliés." },
  }[type];
  const Icon = content.icon;
  return (
    <section className="shell py-12 sm:py-20">
      <PageHeading eyebrow={content.eyebrow} title={content.title} description={content.desc} />
      <div className="soft-card relative flex min-h-[290px] flex-col items-center justify-center overflow-hidden rounded-3xl px-6 py-12 text-center">
        <div className="absolute inset-x-1/4 top-0 h-36 bg-violet-800/10 blur-3xl" />
        <div className="relative mb-5 grid h-16 w-16 place-items-center rounded-2xl border border-violet-300/20 bg-violet-500/[.08] text-violet-200"><Icon size={26} strokeWidth={1.5} /></div>
        <p className="relative max-w-xl text-sm leading-6 text-zinc-300">{content.foot}</p>
        {type === "studio" && <span className="relative mt-4 rounded-full border border-amber-300/15 bg-amber-300/[.05] px-3 py-1 text-[10px] font-medium uppercase tracking-[.15em] text-amber-200">Pas encore connecté</span>}
        <Link to={content.href} className="relative mt-6 inline-flex items-center gap-2 text-xs font-semibold text-violet-300 hover:text-violet-200">{content.action} <ArrowRight size={14} /></Link>
      </div>
    </section>
  );
}

export function seo(title: string, description: string) {
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}
