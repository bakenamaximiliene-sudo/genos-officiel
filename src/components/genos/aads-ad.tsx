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

export function AAdsPlacement({ placement }: { placement: AdPlacementKind }) {
  const query = useAdPlacementSettings(placement);
  const config = query.data ?? DEFAULTS[placement];
  if (!config.enabled || config.network !== "aads") return null;

  const unitId = /^[0-9]{4,20}$/.test(config.aads_unit_id)
    ? config.aads_unit_id
    : DEFAULTS[placement].aads_unit_id;

  return (
    <aside className={`genos-aads genos-aads--${placement}`} aria-label="Publicité A-ADS">
      <span className="genos-aads__label">PUBLICITÉ</span>
      <iframe
        data-aa={unitId}
        src={`https://acceptable.a-ads.com/${unitId}/?size=Adaptive`}
        title={`Publicité A-ADS · ${placement}`}
        className="genos-aads__iframe"
        loading="eager"
        referrerPolicy="no-referrer-when-downgrade"
      />
    </aside>
  );
}
