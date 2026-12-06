import "./aads-ad.css";

type AAdsPlacementKind = "home" | "feed" | "shorts";

const AADS_UNIT_ID = "2464558";

export function AAdsPlacement({
  placement,
}: {
  placement: AAdsPlacementKind;
}) {
  return (
    <aside
      className={`genos-aads genos-aads--${placement}`}
      aria-label="Publicité A-ADS"
    >
      <span className="genos-aads__label">PUBLICITÉ</span>
      <iframe
        data-aa={AADS_UNIT_ID}
        src={`https://acceptable.a-ads.com/${AADS_UNIT_ID}/?size=Adaptive`}
        title={
          placement !== "shorts"
            ? "Publicité A-ADS dans le fil"
            : "Publicité A-ADS dans les Shorts"
        }
        className="genos-aads__iframe"
        loading="eager"
      />
    </aside>
  );
}
