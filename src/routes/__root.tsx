import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode, type FormEvent } from "react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { LoaderCircle, ShieldCheck } from "lucide-react";

import { AuthProvider } from "@/hooks/use-auth";
import { LanguageProvider } from "@/lib/language";
import { Toaster } from "sonner";
import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";


function MandatoryInfoGate({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const client = useQueryClient();
  const info = useQuery({
    queryKey: ["mandatory-user-info", user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase.from("user_demographics").select("user_id").eq("user_id", user!.id).maybeSingle();
      if (error) throw error;
      return data;
    },
    staleTime: 0,
    retry: 1,
  });

  if (loading || (user && info.isPending)) {
    return <div className="flex min-h-[100dvh] items-center justify-center bg-[#080710] text-sm text-zinc-400">Vérification de votre profil…</div>;
  }
  if (!user) return <>{children}</>;
  if (info.isError) {
    return <div className="flex min-h-[100dvh] items-center justify-center bg-[#080710] px-4 text-center text-sm text-red-300">Impossible de vérifier vos informations. Vérifiez votre connexion puis actualisez la page.</div>;
  }
  if (info.data) return <>{children}</>;
  return <MandatoryInfoForm onSaved={async () => { await client.invalidateQueries({ queryKey: ["mandatory-user-info", user.id] }); }} />;
}

function MandatoryInfoForm({ onSaved }: { onSaved: () => Promise<void> }) {
  const { user } = useAuth();
  const [age, setAge] = useState("");
  const [country, setCountry] = useState("");
  const [gender, setGender] = useState<"male" | "female" | "">("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    const years = Number(age);
    if (!Number.isInteger(years) || years < 13 || years > 120 || !country.trim() || !gender) {
      setError("Veuillez renseigner un âge valide, votre pays et votre genre.");
      return;
    }
    setBusy(true); setError("");
    const { error: saveError } = await supabase.from("user_demographics").insert({
      user_id: user.id, age: years, country: country.trim(), gender, ad_personalization_consent: consent,
    });
    if (saveError) {
      setError(saveError.code === "23505" ? "Ces informations ont déjà été enregistrées pour ce compte." : "Enregistrement impossible. Vérifiez votre connexion et réessayez.");
      setBusy(false);
      return;
    }
    await onSaved();
    setBusy(false);
  }

  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-[#080710] px-4 py-8 text-white">
      <form onSubmit={submit} className="w-full max-w-md space-y-5 rounded-3xl border border-violet-500/25 bg-[#11101b] p-6 shadow-2xl sm:p-8">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-500/15 text-violet-300"><ShieldCheck size={25} /></div>
        <div><p className="text-xs font-bold uppercase tracking-wider text-violet-300">Étape obligatoire · GENOS</p><h1 className="mt-2 text-2xl font-black">Complétez vos informations</h1><p className="mt-2 text-sm leading-6 text-zinc-400">Pour continuer à utiliser GENOS, renseignez ces trois informations. Elles seront enregistrées une seule fois et ne pourront plus être modifiées depuis votre compte.</p></div>
        <label className="block"><span className="mb-2 block text-sm font-medium">Votre âge</span><input type="number" min={13} max={120} required value={age} onChange={e => setAge(e.target.value)} className="genos-input" placeholder="Ex. 24" /></label>
        <label className="block"><span className="mb-2 block text-sm font-medium">Votre pays</span><input required minLength={2} maxLength={80} value={country} onChange={e => setCountry(e.target.value)} className="genos-input" placeholder="Ex. Cameroun" autoComplete="country-name" /></label>
        <fieldset><legend className="mb-2 text-sm font-medium">Votre genre</legend><div className="grid grid-cols-2 gap-3"><button type="button" onClick={() => setGender("male")} aria-pressed={gender === "male"} className={`rounded-xl border px-4 py-3 text-sm font-semibold ${gender === "male" ? "border-violet-400 bg-violet-500/20" : "border-white/10 bg-white/[.03]"}`}>Homme</button><button type="button" onClick={() => setGender("female")} aria-pressed={gender === "female"} className={`rounded-xl border px-4 py-3 text-sm font-semibold ${gender === "female" ? "border-violet-400 bg-violet-500/20" : "border-white/10 bg-white/[.03]"}`}>Femme</button></div></fieldset>
        <label className="flex items-start gap-3 rounded-xl border border-white/10 p-3 text-xs leading-5 text-zinc-300"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} className="mt-1 accent-violet-500" /><span>J’accepte l’utilisation de ces informations pour personnaliser les publicités. Si je ne coche pas cette case, les publicités restent non personnalisées.</span></label>
        {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
        <Button type="submit" disabled={busy || !gender} className="h-12 w-full rounded-xl">{busy ? <LoaderCircle size={16} className="animate-spin" /> : null}{busy ? "Enregistrement…" : "Enregistrer et continuer"}</Button>
        <p className="text-center text-[11px] leading-5 text-zinc-500">Ces informations sont privées et ne seront pas affichées sur votre profil public. Vous ne pourrez pas les modifier après validation.</p>
      </form>
    </main>
  );
}

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page introuvable</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Cette page n’existe pas ou a été déplacée.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Retour à l’accueil
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Retour à l’accueil
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "GENOS" },
      { name: "description", content: "GENOS, la maison des images indépendantes." },
      { property: "og:title", content: "GENOS" },
      { property: "og:description", content: "GENOS, la maison des images indépendantes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&display=swap" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <LanguageProvider>
        <AuthProvider>
          <MandatoryInfoGate><Outlet /></MandatoryInfoGate>
          <Toaster theme="dark" />
        </AuthProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
}
