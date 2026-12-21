import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Megaphone } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { GenosSponsoredCreative } from "./genos-sponsored-creative";

type MatchedCampaign = {
  id: string;
  name: string;
  creative_description: string;
  destination_url: string;
  call_to_action: string;
};

export function SponsoredAd() {
  const { user } = useAuth();
  const db = supabase as any;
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

  return (
    <section className="my-5" aria-label="Publicité sponsorisée">
      <GenosSponsoredCreative />
      {campaign.data && (
        <aside className="soft-card mt-3 rounded-2xl border border-violet-300/20 p-4">
          <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.16em] text-violet-300"><Megaphone size={13} />Sponsorisé · GENOS Ad</div>
          <h3 className="text-base font-semibold text-white">{campaign.data.name}</h3>
          {campaign.data.creative_description && <p className="mt-1 text-sm leading-6 text-zinc-400">{campaign.data.creative_description}</p>}
          <a href={campaign.data.destination_url} target="_blank" rel="noopener noreferrer" onClick={() => { if (user) void db.rpc("record_genos_ad_click", { p_campaign_id: campaign.data!.id }); }} className="mt-3 inline-flex items-center gap-2 rounded-full bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500">{campaign.data.call_to_action}<ExternalLink size={13} /></a>
        </aside>
      )}
    </section>
  );
}
