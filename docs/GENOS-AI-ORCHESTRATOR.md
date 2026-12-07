# GENOS — politique IA 100 % open source et sans services payants

## Règle non négociable
- Aucun fournisseur propriétaire hébergé, abonnement ou API payante.
- Aucun basculement automatique vers un fournisseur payant.
- Les modèles doivent être téléchargeables et leur licence de poids doit autoriser l'usage commercial de GENOS.
- Un dépôt open source ne garantit pas que les poids du modèle ont la même licence.
- Une API gratuite hébergée n'est pas considérée comme une solution open source auto-hébergée.
- GENOS ne doit jamais annoncer une génération terminée si le worker requis n'est pas disponible.

## Texte
Le routeur serveur utilise uniquement une instance Ollama auto-hébergée et compatible OpenAI.
Variables serveur :
```env
GENOS_LOCAL_LLM_BASE_URL=http://127.0.0.1:11434/v1
GENOS_LOCAL_LLM_MODEL=qwen2.5:7b
GENOS_LOCAL_LLM_API_KEY=ollama
GENOS_ALLOW_REMOTE_SELF_HOSTED=false
```
Le modèle exact doit être téléchargé sur l'instance Ollama. Choisir un modèle Qwen dont la licence du checkpoint est compatible avec l'usage commercial, puis vérifier sa carte de modèle.

## Images
La génération d'images est volontairement en mode fermé (pas de génération) tant qu'un worker ComfyUI auto-hébergé et son workflow validé ne sont pas configurés. Aucun appel à un service d'image hébergé n'est autorisé.
Modèles candidats à vérifier par checkpoint : FLUX.1-schnell (Apache-2.0), SDXL (OpenRAIL++ avec conditions), Z-Image Turbo (vérifier la licence exacte des poids).

## Vidéo
Catalogue préparatoire : Wan 2.2 TI2V-5B (Apache-2.0) et Open-Sora (Apache-2.0). Les poids doivent être installés sur un worker GPU privé utilisant ComfyUI. Wan 2.2 TI2V-5B demande une capacité GPU importante; ce n'est pas exécutable sur une fonction serverless standard.
Aucun endpoint OpenRouter, Wan API ou Gemini n'est autorisé.

## Voix et audio
Candidats à valider avant activation : Kokoro (Apache-2.0 selon la distribution officielle), Piper (MIT selon le dépôt actuel; vérifier la voix téléchargée), Whisper (MIT pour le code et poids publiés). Vérifier les licences individuelles des voix et checkpoints. Génération de sous-titres reste une fonction native GENOS.

## Orchestration et montage
- Ollama : exécution locale de modèles de langage.
- ComfyUI : exécution de workflows locaux pour images/vidéos.
- FFmpeg : assemblage, encodage et mixage.
- GENOS conserve son moteur natif de sous-titres.

## Limitation d'infrastructure
Le code de GENOS hébergé sur Lovable/serverless ne fournit pas un GPU gratuit. Sans worker GPU privé réellement disponible, les générations image/vidéo restent désactivées. Ne pas remplacer cette absence par une API payante. Une machine locale ou un worker GPU communautaire gratuit et autorisé est nécessaire.
