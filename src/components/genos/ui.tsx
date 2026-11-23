import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  BadgeCheck,
  ChevronRight,
  Clapperboard,
  Compass,
  Film,
  LogOut,
  Moon,
  Search,
  Sparkles,
  Sun,
  UserRound,
} from "lucide-react";
import { SignedIn, SignedOut, useAuth } from "@/hooks/use-auth";
import type { CreatorSummary } from "@/lib/genos-api";
import officialLogo from "@/assets/genos-official.png.asset.json";
import { NotificationBell } from "./social-tools";

export function Logo() {
  return (
    <Link
      to="/"
      aria-label="GENOS, accueil"
      className="brand-mark inline-flex items-center gap-2.5"
    >
      <img src={officialLogo.url} alt="GENOS" className="h-14 w-14 object-contain" />
      <span className="text-foreground">GENOS</span>
    </Link>
  );
}

const nav = [
  { label: "Accueil", href: "/", icon: Compass },
  { label: "Movie Box", href: "/movie-box", icon: Film },
  { label: "Créer", href: "/studio", icon: Sparkles },
  { label: "Shorts", href: "/shorts", icon: Clapperboard },
  { label: "Profil", href: "/profile", icon: UserRound },
] as const;

function Navigation({ current }: { current: string }) {
  return (
    <nav
      className="genos-bottom-nav fixed inset-x-0 bottom-0 z-50 border-t border-white/[.09] bg-[#0c0c13]/95 px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 backdrop-blur-xl"
      aria-label="Navigation principale"
    >
      <div className="mx-auto flex max-w-3xl items-center justify-around gap-1">
        {nav.map(({ label, href, icon: Icon }) => (
          <Link
            key={href}
            to={href}
            className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl px-2 py-1.5 text-[10px] font-medium transition ${href === "/studio" ? "-mt-5 border border-violet-300/30 bg-[#8B5CF6] pt-2 text-white shadow-lg shadow-violet-950/50" : current === href ? "text-violet-300" : "text-zinc-500 hover:text-zinc-200"}`}
            aria-current={current === href ? "page" : undefined}
          >
            <Icon size={19} strokeWidth={current === href ? 2.2 : 1.7} />
            <span>{label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}

function Header({ theme, onToggleTheme }: { theme: "dark" | "light"; onToggleTheme: () => void }) {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const doSignOut = async () => {
    await signOut();
    void navigate({ to: "/" });
  };
  return (
    <header className="topbar sticky top-0 z-40">
      <div className="shell flex h-full items-center justify-between">
        <Logo />
        <div className="flex items-center gap-2">
          <SignedIn>
            <NotificationBell />
          </SignedIn>
          <Link
            to="/search"
            className="grid h-10 w-10 place-items-center rounded-full text-zinc-400 transition hover:bg-white/[.06] hover:text-white"
            aria-label="Rechercher des œuvres et des créateurs"
          >
            <Search size={19} />
          </Link>
          <button
            type="button"
            onClick={onToggleTheme}
            className="grid h-10 w-10 place-items-center rounded-full text-zinc-400 transition hover:bg-white/[.06] hover:text-white"
            aria-label={theme === "dark" ? "Activer le mode clair" : "Activer le mode sombre"}
            title={theme === "dark" ? "Mode clair" : "Mode sombre"}
            aria-pressed={theme === "light"}
          >
            {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <SignedOut>
            <Link
              to="/sign-in"
              className="hidden rounded-full border border-white/10 px-4 py-2 text-[12px] font-semibold text-zinc-200 transition hover:border-violet-400/40 hover:text-white sm:inline-flex"
            >
              Se connecter
            </Link>
          </SignedOut>
          <SignedIn>
            <button
              onClick={() => void doSignOut()}
              className="hidden items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-[12px] font-medium text-zinc-300 hover:text-white sm:flex"
            >
              <LogOut size={14} /> Déconnexion
            </button>
          </SignedIn>
        </div>
      </div>
    </header>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [themeReady, setThemeReady] = useState(false);
  const location = useLocation();

  useEffect(() => {
    if (window.localStorage.getItem("genos-theme") === "light") setTheme("light");
    setThemeReady(true);
  }, []);

  useEffect(() => {
    if (!themeReady) return;
    window.localStorage.setItem("genos-theme", theme);
    document.documentElement.dataset["genosTheme"] = theme;
  }, [theme, themeReady]);

  const current =
    nav.find((item) => item.href === location.pathname)?.href ??
    (location.pathname.startsWith("/@") ? "/profile" : "");

  return (
    <div data-theme={theme} className="genos-app min-h-[100dvh] bg-[#08080D] text-[#F7F5FA]">
      <Header
        theme={theme}
        onToggleTheme={() => setTheme((value) => (value === "dark" ? "light" : "dark"))}
      />
      <Navigation current={current} />
      <main className="pb-28">{children}</main>
      <footer className="shell mb-20 hidden border-t border-white/[.07] py-8 text-xs text-zinc-600 md:flex md:items-center md:justify-between">
        <Logo />
        <span>Un espace pour les histoires qui n’attendent qu’à exister.</span>
        <Link to="/search" className="hover:text-zinc-300">
          Explorer les créateurs
        </Link>
      </footer>
    </div>
  );
}

export function PageHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="mb-9 max-w-3xl fade-up">
      <p className="mb-3 text-[10px] font-semibold uppercase tracking-[.24em] text-violet-300">
        {eyebrow}
      </p>
      <h1 className="genos-display text-4xl font-bold leading-[1.08] text-white sm:text-5xl">
        {title}
      </h1>
      <p className="mt-4 max-w-2xl text-sm leading-7 text-zinc-400 sm:text-base">{description}</p>
    </div>
  );
}

export function Skeletons({ count = 3 }: { count?: number }) {
  return (
    <div className="flex gap-4 overflow-hidden">
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          className="h-28 min-w-[260px] animate-pulse rounded-2xl border border-white/[.05] bg-white/[.025]"
        />
      ))}
    </div>
  );
}

export function QueryError({ retry }: { retry: () => void }) {
  return (
    <div
      className="rounded-2xl border border-red-400/15 bg-red-400/[.04] p-5 text-sm text-zinc-300"
      role="alert"
    >
      <p>Impossible de charger ces informations pour le moment.</p>
      <button onClick={retry} className="mt-3 text-violet-300 underline underline-offset-4">
        Réessayer
      </button>
    </div>
  );
}

export function Avatar({
  name,
  url,
  size = "md",
}: {
  name: string;
  url?: string | null;
  size?: "md" | "lg";
}) {
  const dimensions = size === "lg" ? "h-20 w-20 text-2xl" : "h-12 w-12 text-sm";
  return url ? (
    <img
      className={`${dimensions} rounded-full object-cover`}
      src={url}
      alt={`Portrait de ${name}`}
    />
  ) : (
    <div
      aria-label={`Avatar de ${name}`}
      className={`${dimensions} grid shrink-0 place-items-center rounded-full border border-violet-300/20 bg-[linear-gradient(145deg,rgba(139,92,246,.30),rgba(76,29,149,.13))] font-semibold text-violet-100`}
    >
      {name?.slice(0, 1).toUpperCase() || "G"}
    </div>
  );
}

export function Verified() {
  return (
    <BadgeCheck
      size={15}
      className="ml-1 shrink-0 fill-verified text-verified [&>path:last-child]:stroke-white"
      aria-label="Compte vérifié"
    />
  );
}

export function CreatorTile({ person }: { person: CreatorSummary }) {
  return (
    <Link
      to="/@{$username}"
      params={{ username: person.username }}
      className="soft-card group flex min-w-[280px] max-w-[360px] flex-1 items-center gap-4 rounded-2xl p-4 transition duration-200 hover:-translate-y-0.5 hover:border-violet-300/25"
    >
      <Avatar name={person.displayName} url={person.avatarUrl} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center">
          <h3 className="truncate text-sm font-semibold text-white">{person.displayName}</h3>
          {person.isVerified && <Verified />}
        </div>
        <p className="mt-0.5 truncate text-xs text-zinc-500">@{person.username}</p>
        {person.bio && <p className="mt-2 line-clamp-1 text-xs text-zinc-400">{person.bio}</p>}
      </div>
      <ChevronRight
        size={16}
        className="shrink-0 text-zinc-600 transition group-hover:translate-x-0.5 group-hover:text-violet-300"
      />
    </Link>
  );
}

export function EmptyScreen({ type }: { type: "catalog" | "shorts" | "studio" }) {
  const content = {
    catalog: {
      eyebrow: "Movie Box",
      title: "Un écran encore vierge.",
      desc: "Movie Box accueillera les films et œuvres publiés par les créateurs GENOS. Aucun contenu n’est disponible pour le moment.",
      icon: Film,
      action: "Découvrir les créateurs",
      href: "/search",
      foot: "Le catalogue s’ouvrira quand des œuvres seront réellement publiées.",
    },
    shorts: {
      eyebrow: "Shorts",
      title: "Le format court, bientôt.",
      desc: "Un espace pensé pour les récits courts et les idées en mouvement. Aucune vidéo courte n’a encore été publiée sur GENOS.",
      icon: Clapperboard,
      action: "Explorer les créateurs",
      href: "/search",
      foot: "Seuls les contenus publiés apparaîtront ici.",
    },
    studio: {
      eyebrow: "GENOS Studio",
      title: "Les outils de création arrivent.",
      desc: "Le studio de génération n’est pas encore connecté. Aucune génération ne peut être lancée pour le moment.",
      icon: Sparkles,
      action: "Créer mon profil",
      href: "/onboarding",
      foot: "Cette page restera clairement indiquée comme indisponible tant que les outils ne seront pas reliés.",
    },
  }[type];
  const Icon = content.icon;
  return (
    <section className="shell py-12 sm:py-20">
      <PageHeading eyebrow={content.eyebrow} title={content.title} description={content.desc} />
      <div className="soft-card relative flex min-h-[290px] flex-col items-center justify-center overflow-hidden rounded-3xl px-6 py-12 text-center">
        <div className="absolute inset-x-1/4 top-0 h-36 bg-violet-800/10 blur-3xl" />
        <div className="relative mb-5 grid h-16 w-16 place-items-center rounded-2xl border border-violet-300/20 bg-violet-500/[.08] text-violet-200">
          <Icon size={26} strokeWidth={1.5} />
        </div>
        <p className="relative max-w-xl text-sm leading-6 text-zinc-300">{content.foot}</p>
        {type === "studio" && (
          <span className="relative mt-4 rounded-full border border-amber-300/15 bg-amber-300/[.05] px-3 py-1 text-[10px] font-medium uppercase tracking-[.15em] text-amber-200">
            Pas encore connecté
          </span>
        )}
        <Link
          to={content.href}
          className="relative mt-6 inline-flex items-center gap-2 text-xs font-semibold text-violet-300 hover:text-violet-200"
        >
          {content.action} <ArrowRight size={14} />
        </Link>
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
