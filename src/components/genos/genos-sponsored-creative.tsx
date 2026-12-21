import { useEffect, useState } from "react";

export function GenosSponsoredCreative({ afterVideoMinute = false, compact = false }: { afterVideoMinute?: boolean; compact?: boolean }) {
  const [visible, setVisible] = useState(!afterVideoMinute);

  useEffect(() => {
    if (!afterVideoMinute) return;
    let observer: MutationObserver | undefined;
    let video: HTMLVideoElement | null = null;
    const attach = () => {
      video = document.querySelector<HTMLVideoElement>(".genos-player-wrap video");
      if (!video) return false;
      const reveal = () => { if (video && video.currentTime >= 60) setVisible(true); };
      video.addEventListener("timeupdate", reveal);
      reveal();
      observer?.disconnect();
      return true;
    };
    if (!attach()) {
      observer = new MutationObserver(() => { attach(); });
      const target = document.querySelector(".movie-watch-player-section") ?? document.body;
      observer.observe(target, { childList: true, subtree: true });
    }
    return () => {
      observer?.disconnect();
      video?.removeEventListener("timeupdate", () => undefined);
    };
  }, [afterVideoMinute]);

  if (!visible) return null;
  return (
    <a href="/ads" aria-label="Publicité sponsorisée GENOS — Faites connaître votre marque" className={`genos-sponsored-creative block overflow-hidden rounded-2xl border border-violet-300/20 bg-[#10091d] ${compact ? "my-2" : "my-4"}`}>
      <img src="/genos-sponsored-ad.svg" alt="Sponsorisé — Faites connaître votre marque avec GENOS. Touchez une communauté qui vous ressemble. Découvrir." className="block h-auto w-full" loading="lazy" />
    </a>
  );
}
