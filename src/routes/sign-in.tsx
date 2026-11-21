import { createFileRoute } from "@tanstack/react-router";
import { AuthFrame, EmailAuthForm } from "@/components/genos/auth-card";
import { seo } from "@/components/genos/ui";

export const Route = createFileRoute("/sign-in")({
  head: () => seo("Se connecter — GENOS", "Connectez-vous à votre espace GENOS."),
  component: () => (
    <AuthFrame title="Ravi·e de vous retrouver" subtitle="Connectez-vous à votre espace GENOS.">
      <p className="mb-5 rounded-xl border border-violet-300/15 bg-violet-400/[.05] p-3 text-xs leading-5 text-zinc-300">Vous aviez un compte sur l’ancienne version de GENOS ? Créez votre compte avec la même adresse e-mail : après vérification, votre profil sera retrouvé automatiquement.</p>
      <EmailAuthForm mode="sign-in" />
    </AuthFrame>
  ),
});
