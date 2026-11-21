import { createFileRoute } from "@tanstack/react-router";
import { AuthFrame, EmailAuthForm } from "@/components/genos/auth-card";
import { seo } from "@/components/genos/ui";

export const Route = createFileRoute("/sign-up")({
  head: () => seo("Créer un compte — GENOS", "Créez votre compte et rejoignez GENOS."),
  component: () => (
    <AuthFrame title="Votre histoire commence ici" subtitle="Créez votre compte et rejoignez GENOS.">
      <EmailAuthForm mode="sign-up" />
    </AuthFrame>
  ),
});
