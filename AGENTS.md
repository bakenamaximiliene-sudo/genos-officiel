<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## GENOS architecture
- Keep one SSR-visible home ad between sections and use stable keyed ad slots inside feeds; avoid ads after the last publication.
- Await the view RPC before marking a publication counted; share successful counts across list/detail caches so every counter shows its own server value.
- Keep ad social interactions separate from creator publications and scope member writes to their own identity.
- Data access goes through Lovable Cloud with RLS; aggregated public reads (home overview, search, public profile) are SQL functions in `public` called via `supabase.rpc` — keeps counts consistent without a separate API server.
- Profiles link to auth users via `profiles.user_id`; imported legacy profiles carry `legacy_email` and are linked by a trigger only after the account email is verified (unique match) — never trust client-supplied identity.
- Shared GENOS layout/components live in `src/components/genos/`, data queries in `src/lib/genos-api.ts`, auth state in `src/hooks/use-auth.tsx`.
- Reference-page presentation is scoped through the Shell reference variant and shared reference-layout components; keep other screens and data behavior unchanged during visual redesigns.
- Studio AI uses the cheapest OpenRouter models (user rule): Wan 3.0 at 480p primary video, Gemini Omni 360p fallback, Mistral Small text, Gemini flash-lite image.
