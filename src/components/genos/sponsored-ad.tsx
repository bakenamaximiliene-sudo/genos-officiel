import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, EyeOff, Megaphone, Share2 } from "lucide-react";
import { toast } from "sonner";
import { shareUrl } from "@/lib/social-api";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Link } from "@tanstack/react-router";

type MatchedCampaign = {
  id: string;
  name: string;
  creative_description: string;
  destination_url: string;
  call_to_action: string;
  content_id: number | null;
  content_title: string | null;
  content_synopsis: string | null;
  content_type: string | null;
  poster_path: string | null;
  image_url: string | null;
  playback_url: string | null;
};

export function SponsoredAd() {
  const { user } = useAuth();
  const db = supabase as any;
  const [hidden, setHidden] = useState(false);
  const campaign = useQuery({
    queryKey: ["matched-genos-ad", user?.id ?? "anonymous"],
    enabled: true,
    queryFn: async () => {
      const { data, error } = await db.rpc("match_genos_ad_campaigns", { p_limit: 1 });
      if (error) throw error;
      return ((data ?? []) as MatchedCampaign[])[0] ?? null;
    },
    staleTime: 5 * 60 * 1000,
  });

  useEffect(() => {
    if (!user || !campaign.data?.id) return;
    void db.rpc("record_genos_ad_impression", { p_campaign_id: campaign.data.id });
  }, [user?.id, campaign.data?.id]);

  if (campaign.isLoading || campaign.isError || !campaign.data || hidden) return null;

  async function shareAd() {
    if (!campaign.data) return;
    const path = campaign.data.content_id ? `/content/${campaign.data.content_id}` : campaign.data.destination_url;
    try { if (await shareUrl(path, campaign.data.name) === "copied") toast.success("Lien de la publicité copié."); }
    catch { toast.error("Impossible de partager cette publicité."); }
  }

  const trackClick = () => { if (user && campaign.data) void db.rpc("record_genos_ad_click", { p_campaign_id: campaign.data.id }); };

  return (
    <article className="reference-feed-card my-4 overflow-hidden" aria-label="Publicité sponsorisée">
      <div className="reference-feed-copy">
        <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.16em] text-violet-300">
          <Megaphone size={13} /> Sponsorisé
        </div>
        {campaign.data.content_id ? (
          <Link to="/content/$id" params={{ id: String(campaign.data.content_id) }} className="block">
            {campaign.data.poster_path || campaign.data.image_url ? (
              <img src={campaign.data.poster_path || campaign.data.image_url || ""} alt="" className="mb-3 aspect-video w-full rounded-xl object-cover" loading="lazy" />
            ) : campaign.data.playback_url ? (
              <video src={campaign.data.playback_url} className="mb-3 aspect-video w-full rounded-xl object-cover" muted playsInline preload="metadata" />
            ) : null}
            <h3>{campaign.data.content_title || campaign.data.name}</h3>
            {(campaign.data.content_synopsis || campaign.data.creative_description) && (
              <p className="reference-feed-synopsis">{campaign.data.content_synopsis || campaign.data.creative_description}</p>
            )}
          </Link>
        ) : (
          <>
            <h3>{campaign.data.name}</h3>
            {campaign.data.creative_description && <p className="reference-feed-synopsis">{campaign.data.creative_description}</p>}
          </>
        )}
        {campaign.data.content_id ? (
          <Link to="/content/$id" params={{ id: String(campaign.data.content_id) }} onClick={trackClick} className="mt-3 inline-flex items-center gap-2 rounded-full bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500">
            {campaign.data.call_to_action}<ExternalLink size={13} />
          </Link>
        ) : (
          <a href={campaign.data.destination_url} target="_blank" rel="noopener noreferrer" onClick={() => { if (user) void db.rpc("record_genos_ad_click", { p_campaign_id: campaign.data!.id }); }} className="mt-3 inline-flex items-center gap-2 rounded-full bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500">
            {campaign.data.call_to_action}<ExternalLink size={13} />
          </a>
        )}
      <div className="mt-3 flex flex-wrap gap-2 border-t border-white/10 pt-3">
        <button type="button" onClick={() => void shareAd()} className="inline-flex items-center gap-2 rounded-full border border-white/10 px-3 py-2 text-xs text-zinc-300 hover:bg-white/5"><Share2 size={14} />Partager</button>
        <button type="button" onClick={() => setHidden(true)} className="inline-flex items-center gap-2 rounded-full border border-white/10 px-3 py-2 text-xs text-zinc-300 hover:bg-white/5"><EyeOff size={14} />Masquer cette publicité</button>
      </div>
      </div>
    </article>
  );
}
