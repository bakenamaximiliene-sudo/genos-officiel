import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import "./aads-ad.css";

export type AdPlacementKind = "home" | "feed" | "shorts" | "moviebox" | "video";
type PlacementConfig = {
  placement_key: AdPlacementKind;
  network: "off" | "aads" | "monetag";
  enabled: boolean;
  aads_unit_id: string;
  monetag_zone_id: string;
  monetag_script_url: string;
  frequency: number;
};
const DEFAULTS: Record<AdPlacementKind, PlacementConfig> = {
  home: { placement_key: "home", network: "aads", enabled: true, aads_unit_id: "2464558", monetag_zone_id: "", monetag_script_url: "", frequency: 6 },
  feed: { placement_key: "feed", network: "aads", enabled: true, aads_unit_id: "2464558", monetag_zone_id: "", monetag_script_url: "", frequency: 6 },
  shorts: { placement_key: "shorts", network: "aads", enabled: true, aads_unit_id: "2464558", monetag_zone_id: "", monetag_script_url: "", frequency: 6 },
  moviebox: { placement_key: "moviebox", network: "aads", enabled: true, aads_unit_id: "2464558", monetag_zone_id: "", monetag_script_url: "", frequency: 6 },
  video: { placement_key: "video", network: "off", enabled: false, aads_unit_id: "2464558", monetag_zone_id: "", monetag_script_url: "", frequency: 6 },
};

export function useAdPlacementSettings(placement: AdPlacementKind) {
  return useQuery({
    queryKey: ["genos-ad-placement-settings", placement],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("ad_placement_settings").select("placement_key,network,enabled,aads_unit_id,monetag_zone_id,monetag_script_url,frequency").eq("placement_key", placement).maybeSingle();
      if (error) throw error;
      return (data as PlacementConfig | null) ?? DEFAULTS[placement];
    },
    staleTime: 60_000,
    retry: 1,
  });
}

export function AAdsPlacement({ placement }: { placement: AdPlacementKind }) {
  const scriptHost = useRef<HTMLDivElement>(null);
  const query = useAdPlacementSettings(placement);
  const config = query.data ?? DEFAULTS[placement];
  useEffect(() => {
    const host = scriptHost.current;
    if (!host || !config.enabled || config.network !== "monetag" || !config.monetag_script_url) return;
    const script = document.createElement("script");
    script.async = true;
    script.src = config.monetag_script_url;
    if (config.monetag_zone_id) script.dataset.zone = config.monetag_zone_id;
    host.replaceChildren(script);
    return () => { script.remove(); host.replaceChildren(); };
  }, [config.enabled, config.network, config.monetag_script_url, config.monetag_zone_id]);
  if (query.isLoading) return null;
  if (!config.enabled || config.network === "off") return null;
  if (config.network === "monetag") {
    if (!config.monetag_script_url) return null;
    return <aside className={`genos-aads genos-aads--${placement}`} aria-label="Publicité Monetag">
      <span className="genos-aads__label">PUBLICITÉ</span>
      <div ref={scriptHost} className="genos-aads__monetag" data-zone={config.monetag_zone_id || undefined} />
    </aside>;
  }
  const unitId = /^[0-9]{4,20}$/.test(config.aads_unit_id) ? config.aads_unit_id : DEFAULTS[placement].aads_unit_id;
  return <aside className={`genos-aads genos-aads--${placement}`} aria-label="Publicité A-ADS">
    <span className="genos-aads__label">PUBLICITÉ</span>
    <iframe data-aa={unitId} src={`https://acceptable.a-ads.com/${unitId}/?size=Adaptive`} title={`Publicité A-ADS · ${placement}`} className="genos-aads__iframe" loading="lazy" />
  </aside>;
}
