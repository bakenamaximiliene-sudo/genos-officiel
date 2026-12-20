import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Search, Globe2, Sparkles, ArrowRight, LoaderCircle, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { researchStudioIdea, type StudioResearchResult } from "@/lib/ai/research.functions";

type ResearchDraft = { title: string; brief: string };

export function StudioBrowserAgent({ onPrepare }: { onPrepare: (draft: ResearchDraft) => void }) {
  const research = useServerFn(researchStudioIdea);
  const [prompt, setPrompt] = useState("");
  const [results, setResults] = useState<StudioResearchResult[]>([]);
  const [brief, setBrief] = useState("");
  const [searched, setSearched] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || prompt.trim().length < 3) return;
    setBusy(true);
    setError("");
    setResults([]);
    setBrief("");
    try {
      const response = await research({ data: { prompt: prompt.trim() } });
      setResults(response.results);
      setBrief(response.brief);
      setSearched(response.query);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "La recherche a échoué.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mb-10 overflow-hidden rounded-xl border border-primary/25 bg-gradient-to-br from-card via-card to-primary/10">
      <div className="flex flex-wrap items-center gap-3 border-b border-border/70 p-5 sm:p-6">
        <span className="flex size-11 items-center justify-center rounded-xl bg-primary/15 text-primary"><Globe2 size={22} /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold">Agent navigateur GENOS</h2>
          <p className="text-sm text-muted-foreground">Recherche des références sur Internet et prépare un brief pour votre Studio.</p>
        </div>
        <span className="rounded-full border px-3 py-1 text-xs text-muted-foreground">Recherche web</span>
      </div>
      <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(260px,0.8fr)]">
        <div>
          <form onSubmit={submit} className="space-y-3">
            <label htmlFor="genos-browser-prompt" className="text-sm font-medium">Que souhaitez-vous créer ?</label>
            <textarea id="genos-browser-prompt" value={prompt} onChange={(event) => setPrompt(event.target.value)} maxLength={300} rows={3} className="genos-input min-h-24 w-full py-3" placeholder="Ex. : Je veux un univers d’aventure maritime avec des animations spectaculaires…" />
            <Button type="submit" disabled={busy || prompt.trim().length < 3}>
              {busy ? <LoaderCircle className="animate-spin" /> : <Search size={16} />}
              {busy ? "Recherche des références…" : "Rechercher sur Internet"}
            </Button>
          </form>
          <p className="mt-3 text-xs text-muted-foreground">L’agent rassemble des pages publiques et leurs extraits. Il ne se connecte pas aux comptes privés et ne contourne pas les accès payants.</p>
          {error && <p role="alert" className="mt-4 rounded-lg border border-destructive/40 p-3 text-sm text-destructive">{error}</p>}
          {searched && <div className="mt-6 space-y-3">
            <h3 className="font-semibold">Références trouvées ({results.length})</h3>
            {results.length ? results.map((item, index) => <article key={item.url} className="rounded-lg border bg-background/70 p-3">
              <div className="flex items-start gap-2">
                <span className="text-xs text-muted-foreground">{index + 1}.</span>
                <div className="min-w-0 flex-1">
                  <a href={item.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-primary hover:underline">{item.title}<ExternalLink size={13} /></a>
                  <p className="mt-1 text-xs text-muted-foreground">{item.domain}</p>
                  <p className="mt-2 text-sm text-muted-foreground">{item.snippet}</p>
                </div>
              </div>
            </article>) : <p className="text-sm text-muted-foreground">Aucune source trouvée pour cette recherche.</p>}
          </div>}
        </div>
        <aside className="rounded-xl border bg-background/70 p-4 sm:p-5">
          <div className="mb-3 flex items-center gap-2"><Sparkles size={17} className="text-primary" /><h3 className="font-semibold">Préparation du projet</h3></div>
          {brief ? <>
            <p className="mb-3 text-sm text-muted-foreground">Le brief rassemble la demande, les extraits trouvés et des pistes originales. Vous pourrez le modifier avant de créer le projet.</p>
            <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-muted/50 p-3 text-xs leading-relaxed">{brief}</pre>
            <Button className="mt-4 w-full" onClick={() => onPrepare({ title: searched.slice(0, 120), brief })}>
              Préparer dans le Studio <ArrowRight size={16} />
            </Button>
          </> : <div className="flex min-h-44 flex-col items-center justify-center text-center text-sm text-muted-foreground">
            <Search size={28} className="mb-3 opacity-50" />
            <p>Après la recherche, votre brief et les sources apparaîtront ici.</p>
          </div>}
        </aside>
      </div>
    </section>
  );
}
