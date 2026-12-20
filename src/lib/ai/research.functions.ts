import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type StudioResearchResult = {
  title: string;
  url: string;
  domain: string;
  snippet: string;
};

function decodeXml(value: string) {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x([\da-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/<[^>]*>/g, "")
    .trim();
}

function readTag(xml: string, tag: string) {
  const match = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "i"));
  return match ? decodeXml(match[1] ?? "") : "";
}

export const researchStudioIdea = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    prompt: z.string().trim().min(3).max(300),
  }).parse(input))
  .handler(async ({ data }) => {
    const query = data.prompt.trim();
    const url = new URL("https://www.bing.com/search");
    url.searchParams.set("format", "rss");
    url.searchParams.set("q", query);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12_000);

    try {
      const response = await fetch(url, {
        headers: { "User-Agent": "GENOS-Studio-Research/1.0", Accept: "application/rss+xml, application/xml, text/xml" },
        redirect: "error",
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`Recherche Internet indisponible (HTTP ${response.status}).`);
      const xml = (await response.text()).slice(0, 900_000);
      const items = [...xml.matchAll(/<item(?:\\s[^>]*)?>([\\s\\S]*?)<\\/item>/gi)].slice(0, 6);
      const results: StudioResearchResult[] = items.map(([_, item]) => {
        const title = readTag(item ?? "", "title");
        const rawUrl = readTag(item ?? "", "link");
        const snippet = readTag(item ?? "", "description");
        try {
          const parsed = new URL(rawUrl);
          if (parsed.protocol !== "https:" || !title || !snippet) return null;
          return { title: title.slice(0, 180), url: parsed.toString(), domain: parsed.hostname, snippet: snippet.slice(0, 420) };
        } catch {
          return null;
        }
      }).filter((item): item is StudioResearchResult => item !== null);

      if (!results.length) {
        return { query, results, brief: `Recherche : ${query}\n\nAucune source exploitable n'a été retournée. Reformulez la recherche ou réessayez plus tard.\n\nDirection créative : concevoir une expérience originale, sans reprendre les personnages, noms, logos, images ou textes d'une œuvre existante.` };
      }

      const sourceNotes = results.map((item, index) => `${index + 1}. ${item.title} — ${item.domain}\n   ${item.snippet}`).join("\n");
      const brief = [
        `DEMANDE\n${query}`,
        "SYNTHÈSE DES RÉFÉRENCES",
        ...results.slice(0, 4).map((item, index) => `${index + 1}. ${item.title} : ${item.snippet}`),
        "PISTES À DÉVELOPPER DANS GENOS STUDIO",
        "- Définir un univers, une identité visuelle et une ambiance sonore originaux.",
        "- Transformer les références en principes de navigation, de rythme, d'animation et d'interaction.",
        "- Créer des personnages, décors, scènes et textes inédits ; ne pas reproduire une œuvre protégée.",
        "SOURCES",
        sourceNotes,
      ].join("\n\n");

      return { query, results, brief };
    } catch (error) {
      const message = error instanceof Error && error.name === "AbortError"
        ? "La recherche a dépassé le délai autorisé. Réessayez."
        : error instanceof Error ? error.message : "Recherche Internet impossible.";
      throw new Error(message);
    } finally {
      clearTimeout(timeout);
    }
  });
