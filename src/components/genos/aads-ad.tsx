import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import "./aads-ad.css";

export type AdPlacementKind = "home" | "feed" | "shorts" | "moviebox" | "video";
type PlacementConfig = {
  placement_key: AdPlacementKind;
  enabled: boolean;
  aads_unit_id: string;
  frequency: number;
};
const DEFAULTS: Record<AdPlacementKind, PlacementConfig> = {
  home: { placement_key: "home", enabled: true, aads_unit_id: "2464558", frequency: 6 },
  feed: { placement_key: "feed", enabled: true, aads_unit_id: "2464558", frequency: 6 },
  shorts: { placement_key: "shorts", enabled: true, aads_unit_id: "2464558", frequency: 6 },
  moviebox: { placement_key: "moviebox", enabled: true, aads_unit_id: "2464558", frequency: 6 },
  video: { placement_key: "video", enabled: false, aads_unit_id: "2464558", frequency: 6 },
};

export function useAdPlacementSettings(placement: AdPlacementKind) {
  return useQuery({
    queryKey: ["genos-ad-placement-settings", placement],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("ad_placement_settings")
        .select("placement_key,enabled,aads_unit_id,frequency")
        .eq("placement_key", placement)
        .maybeSingle();
      if (error) throw error;
      return (data as PlacementConfig | null) ?? DEFAULTS[placement];
    },
    // The fallback config is rendered immediately; refresh settings in the background.
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    refetchOnWindowFocus: false,
    retry: 0,
  });
}

export function AAdsPlacement({ placement }: { placement: AdPlacementKind }) {
  const query = useAdPlacementSettings(placement);
  const config = query.data ?? DEFAULTS[placement];
  if (!config.enabled) return null;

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
      />
    </aside>
  );
}
