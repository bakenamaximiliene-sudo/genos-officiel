import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Megaphone, Plus, ExternalLink, Clock, Eye, LoaderCircle } from "lucide-react";
import { PageHeading, QueryError, Shell, seo } from "@/components/genos/ui";
import { useAuth } from "@/hooks/use-auth";
import { myProfileQuery } from "@/lib/genos-api";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { translateText, useLanguage } from "@/lib/language";

export const Route = createFileRoute("/ads")({
  head: () => seo("Publicité — GENOS", "Créez et gérez vos campagnes publicitaires GENOS."),
  component: AdsDashboard,
});

type Campaign = {
  id: string; name: string; destination_url: string; call_to_action: string; content_id: number | null;
  currency: "USD" | "XAF"; price_per_1000: number; budget: number;
  estimated_impressions: number; impressions_count: number; clicks_count: number; status: string; created_at: string;
};

const CTA_OPTIONS = ["En savoir plus", "Visiter", "Installer", "Acheter", "S'inscrire", "Nous contacter", "Réserver", "Regarder", "Télécharger", "Suivre"];
type AdCreation = { id: number; title: string; content_type: string; poster_path: string | null; image_url: string | null };

function AdsDashboard() {
  const { language } = useLanguage();
  const tr = (value: string) => translateText(language, value);
  const { user, loading } = useAuth();
  const client = useQueryClient();
  const profile = useQuery(myProfileQuery(user?.id ?? null));
  const ipCountry = useQuery({
    queryKey: ["genos-ip-country"],
    enabled: Boolean(user),
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("genos-ip-country");
      if (error || !data?.country_code) throw new Error("Pays IP indisponible");
      return data as { country: string; country_code: string };
    },
  });
  const africanCodes = new Set(["DZ","AO","BJ","BW","BF","BI","CV","CM","CF","TD","KM","CG","CD","CI","DJ","EG","GQ","ER","SZ","ET","GA","GM","GH","GN","GW","KE","LS","LR","LY","MG","MW","ML","MR","MU","MA","MZ","NA","NE","NG","RW","ST","SN","SC","SL","SO","ZA","SS","SD","TZ","TG","TN","UG","ZM","ZW"]);
  const region = ipCountry.data && africanCodes.has(ipCountry.data.country_code) ? "africa" : "international";
  useEffect(() => {
    if (ipCountry.data?.country_code) setBudget(region === "africa" ? "10000" : "20");
  }, [ipCountry.data?.country_code, region]);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [destination, setDestination] = useState("");
  const [cta, setCta] = useState(CTA_OPTIONS[0]);
  const [budget, setBudget] = useState("10000");
  const [ageMin, setAgeMin] = useState("18");
  const [ageMax, setAgeMax] = useState("35");
  const [countries, setCountries] = useState("Cameroun");
  const [gender, setGender] = useState("all");
  const [personType, setPersonType] = useState("");
  const [selectedContentId, setSelectedContentId] = useState("");
  const [saving, setSaving] = useState(false);
  const [privacyBusy, setPrivacyBusy] = useState(false);
  const db = supabase as any;
  const personalization = useQuery({
    queryKey: ["ad-personalization-consent", user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await db.from("profile_ad_demographics").select("user_id").eq("user_id", user!.id).maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
  });
  const myCreations = useQuery({
    queryKey: ["my-ad-creations", user?.id, profile.data?.id],
    enabled: Boolean(user && profile.data?.id),
    queryFn: async () => {
      const { data, error } = await db.from("published_contents")
        .select("id,title,content_type,poster_path,image_url")
        .eq("creator_profile_id", profile.data!.id)
        .not("project_id", "is", null).eq("status", "published").eq("rights_confirmed", true)
        .not("playback_url", "is", null).order("published_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as AdCreation[];
    },
  });
  const campaigns = useQuery({
    queryKey: ["my-ad-campaigns", user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await db.from("ad_campaigns").select("*").eq("owner_user_id", user!.id).order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Campaign[];
    },
  });
  const currency = region === "africa" ? "XAF" : "USD";
  const price = region === "africa" ? 1000 : 2;
  const numericBudget = Math.max(0, Number(budget) || 0);
  const estimated = Math.floor((numericBudget / price) * 1000);
  const selectedCreation = myCreations.data?.find((item) => String(item.id) === selectedContentId) ?? null;

  async function disablePersonalization() {
    if (!user) return;
    setPrivacyBusy(true);
    const { error: deleteError } = await db.from("profile_ad_demographics").delete().eq("user_id", user.id);
    if (deleteError) { setPrivacyBusy(false); toast.error(tr("Impossible de retirer vos données de ciblage.")); return; }
    const { error: metadataError } = await supabase.auth.updateUser({ data: { age: null, country: null, gender: null, ad_personalization_consent: false } });
    setPrivacyBusy(false);
    if (metadataError) { toast.error(tr("Les données de ciblage ont été retirées, mais la préférence du compte n’a pas pu être actualisée.")); }
    else toast.success(tr("La personnalisation publicitaire est désactivée."));
    await client.invalidateQueries({ queryKey: ["ad-personalization-consent", user.id] });
    await client.invalidateQueries({ queryKey: ["matched-genos-ad", user.id] });
  }

  async function createCampaign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) { toast.error(tr("Connectez-vous pour créer une publicité.")); return; }
    if (!ipCountry.data?.country_code) { toast.error(tr("GENOS ne peut pas détecter votre pays par adresse IP. Réessayez.")); return; }
    if (!selectedCreation && !/^https?:\/\//i.test(destination.trim())) { toast.error(tr("Ajoutez une URL complète ou sélectionnez une création Movie Box.")); return; }
    if (!numericBudget || numericBudget < price) { toast.error(`Le budget minimum est de ${price.toLocaleString("fr-FR")} ${currency}.`); return; }
    const min = ageMin ? Number(ageMin) : null;
    const max = ageMax ? Number(ageMax) : null;
    if (min !== null && (min < 13 || min > 120) || max !== null && (max < 13 || max > 120) || min !== null && max !== null && min > max) {
      toast.error(tr("Vérifiez la tranche d'âge sélectionnée.")); return;
    }
    setSaving(true);
    const { data, error } = await supabase.functions.invoke("genos-product-checkout", { body: {
      productType: "advertising", name: name.trim(), description: description.trim(),
      destinationUrl: selectedCreation ? window.location.origin + "/content/" + selectedCreation.id : destination.trim(),
      contentId: selectedCreation?.id ?? null,
      callToAction: selectedCreation && cta === CTA_OPTIONS[0] ? "Regarder" : cta, budget: numericBudget, ageMin: min, ageMax: max,
      countries: countries.split(",").map((v: string) => v.trim()).filter(Boolean),
      gender, personType: personType.trim() || null,
    }});
    setSaving(false);
    if (error || !data?.checkoutUrl) { toast.error(data?.error || error?.message || tr("Impossible de démarrer le paiement ViaziPay.")); return; }
    window.location.assign(data.checkoutUrl);
  }

  return (
    <Shell reference>
      <section className="shell reference-content">
        <div className="mb-5 flex items-center justify-between gap-3">
          <Link to="/profile" className="text-xs text-zinc-400 hover:text-white">← Retour au profil</Link>
          <span className="rounded-full border border-violet-300/20 bg-violet-400/10 px-3 py-1 text-[10px] font-semibold text-violet-200">Espace annonceur</span>
        </div>
        <PageHeading eyebrow="GENOS · AD" title="Faites-vous connaître." description="Créez une campagne, choisissez le public que vous souhaitez toucher et suivez vos impressions." />
        {!loading && !user ? (
          <div className="reference-empty"><p>Connectez-vous pour gérer vos campagnes publicitaires.</p><Link to="/sign-in" className="reference-cta mt-4 inline-flex px-5 py-2.5 text-xs font-bold">Se connecter</Link></div>
        ) : (
          <>
            <div className="mb-7 grid gap-3 sm:grid-cols-2">
              <div className="soft-card rounded-2xl p-4"><Megaphone className="mb-3 text-violet-300" /><p className="text-xs text-zinc-400">Tarif détecté automatiquement</p><strong className="text-xl text-white">{ipCountry.isLoading ? "Détection…" : ipCountry.data ? (region === "africa" ? "1 000 FCFA" : "2 $") : "Indisponible"}</strong><p className="text-[10px] text-zinc-500">{ipCountry.data ? ipCountry.data.country + " · pour 1 000 impressions" : "Le tarif sera calculé depuis votre adresse IP au paiement."}</p></div>
              <div className="soft-card rounded-2xl p-4"><Clock className="mb-3 text-violet-300" /><p className="text-xs text-zinc-400">État du paiement</p><strong className="text-sm text-violet-200">ViaziPay</strong><p className="text-[10px] text-zinc-500">La campagne démarre après confirmation du paiement. Le tarif est recalculé au paiement selon l'IP actuelle.</p></div>
            </div>
            {personalization.data && <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 p-4"><div><p className="text-xs font-semibold text-white">Personnalisation publicitaire activée</p><p className="mt-1 text-[10px] text-zinc-400">Vous pouvez retirer votre accord à tout moment.</p></div><button type="button" disabled={privacyBusy} onClick={() => void disablePersonalization()} className="rounded-full border border-white/15 px-3 py-2 text-[10px] text-zinc-300 disabled:opacity-50">{privacyBusy ? "Mise à jour…" : "Désactiver"}</button></div>}
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold text-white">Mes campagnes</h2><button type="button" onClick={() => setShowForm(!showForm)} className="purple-button inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold"><Plus size={15} />Créer une publicité</button></div>
            {showForm && (
              <form onSubmit={createCampaign} className="soft-card mb-8 space-y-5 rounded-2xl p-5 sm:p-7">
                <div><h3 className="text-base font-semibold text-white">Nouvelle campagne</h3><p className="mt-1 text-xs text-zinc-400">Le prix affiché correspond à 1 000 impressions, pas à un abonnement.</p></div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block"><span className="mb-2 block text-xs text-zinc-300">Nom de la campagne</span><input required maxLength={100} value={name} onChange={e => setName(e.target.value)} className="genos-input" placeholder="Ex. Lancement de mon produit" /></label>
                  <div className="rounded-xl border border-white/10 bg-black/20 p-3 text-xs text-zinc-300"><span className="block text-zinc-500">Zone tarifaire déterminée par votre adresse IP</span><strong className="mt-1 block text-white">{ipCountry.data?.country ?? "Détection en cours…"}</strong><span className="mt-1 block text-zinc-500">{ipCountry.data ? (region === "africa" ? "1 000 FCFA / 1 000 impressions" : "2 $ / 1 000 impressions") : "Le formulaire sera disponible après détection."}</span></div>
                </div>
                <label className="block"><span className="mb-2 block text-xs text-zinc-300">Création Movie Box à promouvoir (facultatif)</span><select value={selectedContentId} onChange={e => { setSelectedContentId(e.target.value); if (e.target.value) setCta("Regarder"); }} className="genos-input"><option value="">Publicité classique — lien externe</option>{(myCreations.data ?? []).map(item => <option key={item.id} value={item.id}>{item.title} · {item.content_type}</option>)}</select><span className="mt-2 block text-[10px] text-zinc-500">{myCreations.isLoading ? tr("Chargement de vos créations…") : myCreations.data?.length ? tr("La publicité ouvrira directement cette création Movie Box.") : tr("Aucune création Movie Box publiée et éligible pour le moment.")}</span></label>
                <label className="block"><span className="mb-2 block text-xs text-zinc-300">Description de la publicité</span><textarea maxLength={500} rows={3} value={description} onChange={e => setDescription(e.target.value)} className="genos-input" placeholder={tr("Présentez brièvement votre offre ou votre service.")} /></label>
                <label className="block"><span className="mb-2 block text-xs text-zinc-300">Lien de destination {selectedCreation ? "(remplacé par la création sélectionnée)" : ""}</span><input required={!selectedCreation} type="url" value={destination} onChange={e => setDestination(e.target.value)} className="genos-input" placeholder="https://exemple.com" /></label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block"><span className="mb-2 block text-xs text-zinc-300">Bouton d'action</span><select value={cta} onChange={e => setCta(e.target.value)} className="genos-input">{CTA_OPTIONS.map(v => <option key={v}>{v}</option>)}</select></label>
                  <label className="block"><span className="mb-2 block text-xs text-zinc-300">Budget ({currency})</span><input required type="number" min={price} step="1" value={budget} onChange={e => setBudget(e.target.value)} className="genos-input" /></label>
                </div>
                <div className="rounded-xl border border-white/10 p-4"><h4 className="mb-3 text-sm font-semibold text-white">Ciblage du public</h4>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block"><span className="mb-2 block text-xs text-zinc-300">Âge minimum</span><input type="number" min="13" max="120" value={ageMin} onChange={e => setAgeMin(e.target.value)} className="genos-input" /></label>
                    <label className="block"><span className="mb-2 block text-xs text-zinc-300">Âge maximum</span><input type="number" min="13" max="120" value={ageMax} onChange={e => setAgeMax(e.target.value)} className="genos-input" /></label>
                    <label className="block"><span className="mb-2 block text-xs text-zinc-300">Pays ciblés (séparés par des virgules)</span><input value={countries} onChange={e => setCountries(e.target.value)} className="genos-input" placeholder="Cameroun, Côte d'Ivoire" /></label>
                    <label className="block"><span className="mb-2 block text-xs text-zinc-300">Genre</span><select value={gender} onChange={e => setGender(e.target.value)} className="genos-input"><option value="all">Tous</option><option value="male">Hommes</option><option value="female">Femmes</option></select></label>
                  </div>
                  <label className="mt-4 block"><span className="mb-2 block text-xs text-zinc-300">Type de personnes (facultatif)</span><input maxLength={100} value={personType} onChange={e => setPersonType(e.target.value)} className="genos-input" placeholder="Ex. étudiants, entrepreneurs, amateurs d'animés…" /><span className="mt-2 block text-[10px] text-zinc-500">Décrivez votre public idéal. Le ciblage automatique actuel utilise l’âge, le pays et le genre.</span></label>
                </div>
                <div className="rounded-xl bg-violet-400/[.07] p-4"><div className="flex items-center justify-between gap-3 text-xs text-zinc-300"><span>Impressions estimées</span><strong className="text-lg text-white">{estimated.toLocaleString("fr-FR")}</strong></div><p className="mt-1 text-[10px] text-zinc-500">Estimation indicative : le nombre réel dépendra de la diffusion et du ciblage.</p></div>
                <div className="flex flex-wrap gap-2"><button disabled={saving} className="purple-button inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold">{saving && <LoaderCircle size={15} className="animate-spin" />}Enregistrer la campagne</button><button type="button" onClick={() => setShowForm(false)} className="h-11 rounded-xl border border-white/10 px-5 text-sm text-zinc-300">Annuler</button></div>
                <p className="text-[11px] leading-5 text-amber-200/80">Vous serez redirigé vers ViaziPay. La campagne reste inactive jusqu’à la confirmation sécurisée du paiement.</p>
              </form>
            )}
            {campaigns.isLoading ? <div className="h-24 animate-pulse rounded-2xl bg-white/[.04]" /> : campaigns.isError ? <QueryError retry={() => void campaigns.refetch()} /> : campaigns.data?.length ? (
              <div className="space-y-3">{campaigns.data.map(c => <article key={c.id} className="soft-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4"><div className="min-w-0"><h3 className="truncate text-sm font-semibold text-white">{c.name}</h3>{c.content_id && <Link to="/content/$id" params={{ id: String(c.content_id) }} className="mt-1 inline-block text-[10px] text-violet-300">Création Movie Box liée · Voir</Link>}<p className="mt-1 text-xs text-zinc-400">{c.budget.toLocaleString("fr-FR")} {c.currency} · {c.estimated_impressions.toLocaleString("fr-FR")} impressions estimées · {Number(c.impressions_count ?? 0).toLocaleString("fr-FR")} diffusées · {Number(c.clicks_count ?? 0).toLocaleString("fr-FR")} clics</p><a href={c.destination_url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[10px] text-violet-300">Destination <ExternalLink size={11} /></a></div><span className={`rounded-full px-3 py-1 text-[10px] font-semibold ${c.status === "active" ? "bg-emerald-400/10 text-emerald-200" : "bg-amber-300/10 text-amber-200"}`}>{c.status === "active" ? tr("Active") : tr("En attente de paiement")}</span></article>)}</div>
            ) : <div className="reference-empty">Vous n'avez pas encore créé de campagne publicitaire.</div>}
          </>
        )}
      </section>
    </Shell>
  );
}
