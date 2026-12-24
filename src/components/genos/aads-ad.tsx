import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import "./aads-ad.css";

export type AdPlacementKind = "home" | "feed" | "shorts" | "moviebox" | "video";
type PlacementConfig = {
  placement_key: AdPlacementKind;
  network: "off" | "aads";
  enabled: boolean;
  aads_unit_id: string;
  frequency: number;
};
const DEFAULTS: Record<AdPlacementKind, PlacementConfig> = {
  home: { placement_key: "home", network: "aads", enabled: true, aads_unit_id: "2464558", frequency: 6 },
  feed: { placement_key: "feed", network: "aads", enabled: true, aads_unit_id: "2464558", frequency: 6 },
  shorts: { placement_key: "shorts", network: "aads", enabled: true, aads_unit_id: "2464558", frequency: 6 },
  moviebox: { placement_key: "moviebox", network: "aads", enabled: true, aads_unit_id: "2464558", frequency: 6 },
  video: { placement_key: "video", network: "off", enabled: false, aads_unit_id: "2464558", frequency: 6 },
};

export function useAdPlacementSettings(placement: AdPlacementKind) {
  return useQuery({
    queryKey: ["genos-ad-placement-settings", placement],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("ad_placement_settings")
        .select("placement_key,network,enabled,aads_unit_id,frequency")
        .eq("placement_key", placement)
        .maybeSingle();
      if (error) throw error;
      const saved = data as Partial<PlacementConfig> | null;
      // Monetag is deliberately unsupported: legacy database values fall back to A-Ads.
      if (!saved || (saved.network !== "aads" && saved.network !== "off")) {
        return DEFAULTS[placement];
      }
      return {
        ...DEFAULTS[placement],
        ...saved,
        network: saved.network,
        enabled: saved.network === "aads" && saved.enabled !== false,
      };
    },
    staleTime: 60_000,
    gcTime: 30 * 60_000,
    refetchOnWindowFocus: true,
    retry: 1,
  });
}

/**
 * HilltopAds publisher script. The existing database placement key ("aads")
 * is retained for backward compatibility with already-saved placement settings.
 */
export function AAdsPlacement({ placement }: { placement: AdPlacementKind }) {
  const query = useAdPlacementSettings(placement);
  const config = query.data ?? DEFAULTS[placement];
  const slotRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const slot = slotRef.current;
    if (!slot || !config.enabled || config.network !== "aads") return;

    // Execute the publisher-provided loader inside this placement, not in the
    // page head, so each GENOS page owns and cleans up its own ad slot.
    const loader = document.createElement("script");
    loader.textContent = `(function(snr){
var d = document,
    s = d.createElement('script'),
    l = d.currentScript || d.scripts[d.scripts.length - 1];
s.settings = snr || {};
s.src = "//fluffy-food.com/b.XhVJsTdtGglV0/YPWScd/oe/m/9uuFZCUnlZk/PhTWc/3fNozAI/3cO/T/MPtkNJzHcm3_Mrjtcw5oNYwF";
s.async = true;
s.referrerPolicy = 'no-referrer-when-downgrade';
l.parentNode.insertBefore(s, l);
})({})`;
    slot.appendChild(loader);

    return () => {
      slot.replaceChildren();
    };
  }, [config.enabled, config.network, placement]);

  if (!config.enabled || config.network !== "aads") return null;

  return (
    <aside className={`genos-aads genos-aads--${placement}`} aria-label="Publicité">
      <span className="genos-aads__label">PUBLICITÉ</span>
      <div ref={slotRef} className="genos-aads__slot" data-ad-provider="hilltopads" />
    </aside>
  );
}
