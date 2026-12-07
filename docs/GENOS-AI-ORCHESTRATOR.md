# GENOS AI Orchestrator

## What is connected by this change

The Studio text-planning fallback now uses a server-side multi-provider router:
1. Groq (only when GROQ_API_KEY and GENOS_GROQ_MODEL are configured).
2. Cloudflare Workers AI (only when CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID and GENOS_CLOUDFLARE_MODEL are configured).
3. OpenRouter (only when OPENROUTER_API_KEY and GENOS_OPENROUTER_FREE_MODEL are configured, and the model ID ends in :free).

The existing Lovable AI structured-output path remains the primary path. If it reports a safe "not started" failure, the orchestrator tries the configured fallback providers in order. A failed provider is skipped and health is reported to the existing provider-status table. API keys are read only on the server and are never returned to the browser.

## Server environment variables

Set these in the deployment platform's server environment (Vercel/Lovable secrets), never in client-side VITE_ variables:

- GROQ_API_KEY
- GENOS_GROQ_MODEL (choose a model available to the account's current free/developer quota)
- CLOUDFLARE_API_TOKEN
- CLOUDFLARE_ACCOUNT_ID
- GENOS_CLOUDFLARE_MODEL (for example, an available Workers AI chat model such as @cf/openai/gpt-oss-20b)
- OPENROUTER_API_KEY (already used by current image/video adapters)
- GENOS_OPENROUTER_FREE_MODEL (must be an exact model ID ending in :free)
- GENOS_PUBLIC_URL (optional; OpenRouter attribution)

Only configured providers are activated. Missing keys do not break the Studio. Free tiers are rate-limited and can change; the router does not promise unlimited generation.

## Existing modality pipeline

- Text/scenario: existing Lovable structured output, then the new multi-provider text router.
- Images: existing Lovable image generation with the current OpenRouter image fallback.
- Video: existing OpenRouter video jobs and polling adapter (Wan/Gemini models selected in Studio).
- Editing/assembly: existing GENOS browser-side montage pipeline.
- Subtitles: generated/managed by GENOS itself; no separate subtitle repository or service is introduced.

## Important limits and next integrations

This commit does not claim that every image, video, audio or voice model on GitHub is hosted or callable for free. Open-source model weights are not an API: models such as Wan need GPU compute, storage and a worker that GENOS does not currently operate. Video generation through hosted APIs may consume paid credits even when the model weights are open.

Next adapters should be added behind the same server-side orchestration contract, one modality at a time:
- Image: Gemini image API / Cloudflare image models / OpenRouter image models, with explicit free-only model allowlists.
- Video: keep OpenRouter as current adapter; add other providers only after verifying API access, model availability, price and commercial-use rights.
- Voice: Kokoro or Piper self-hosted only where a compatible worker exists; otherwise a hosted TTS API with a verified free quota.
- Music/SFX: add a provider only after checking commercial rights for both model and generated output.
- Local/open-source execution: ComfyUI plus Wan/LTX pipelines require a GPU worker; do not run large weights inside the web app or a phone browser.

## Operational rules

- Never put API keys in frontend code, prompts, logs, GitHub commits or database rows readable by users.
- No blind retry after an ambiguous video submission; keep the existing remote job ID to avoid duplicate charges.
- Prefer free-quota models; do not silently fall back to a paid model.
- Keep provider/model, job status, errors and quota usage observable for administrators.
- Check each model-weight licence separately from its repository code licence before commercial use.
