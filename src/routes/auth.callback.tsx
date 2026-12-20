import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { LoaderCircle, ShieldAlert } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/genos/ui";

export const Route = createFileRoute("/auth/callback")({
  component: AuthCallback,
});

function AuthCallback() {
  const navigate = useNavigate();
  const [message, setMessage] = useState("Finalisation de votre connexion…");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;

    async function finishAuthentication() {
      try {
        const url = new URL(window.location.href);
        const params = new URLSearchParams(url.search);
        const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
        const authError =
          params.get("error_description") ??
          params.get("error") ??
          hash.get("error_description") ??
          hash.get("error");

        if (authError) {
          throw new Error(authError.replace(/\+/g, " "));
        }

        const code = params.get("code");
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
        }

        // For the browser's implicit OAuth flow, Supabase reads the access token
        // from the URL fragment automatically because detectSessionInUrl is enabled.
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (!data.session) {
          throw new Error("Aucune session n’a été créée. Recommencez la connexion.");
        }

        if (active) {
          window.history.replaceState({}, document.title, "/auth/callback");
          await navigate({ to: "/profile", replace: true });
        }
      } catch (error) {
        console.error("[GENOS OAuth callback]", error);
        if (active) {
          setFailed(true);
          setMessage(
            error instanceof Error
              ? error.message
              : "La connexion n’a pas pu être finalisée. Réessayez."
          );
        }
      }
    }

    void finishAuthentication();
    return () => {
      active = false;
    };
  }, [navigate]);

  return (
    <main className="hero-glow flex min-h-[100dvh] items-center justify-center px-4 py-12">
      <section className="w-full max-w-[440px] rounded-2xl border border-white/10 bg-[#11111B] p-8 text-center">
        <div className="mb-6 flex justify-center"><Logo /></div>
        {failed ? (
          <ShieldAlert className="mx-auto mb-4 text-red-300" size={30} />
        ) : (
          <LoaderCircle className="mx-auto mb-4 animate-spin text-violet-300" size={30} />
        )}
        <h1 className="text-lg font-semibold text-white">
          {failed ? "Connexion non finalisée" : "Connexion à GENOS"}
        </h1>
        <p className="mt-2 break-words text-sm text-zinc-400">{message}</p>
        {failed && (
          <a
            href="/sign-in"
            className="purple-button mt-6 inline-flex h-11 items-center justify-center rounded-xl px-5 text-sm font-semibold"
          >
            Retour à la connexion
          </a>
        )}
      </section>
    </main>
  );
}
