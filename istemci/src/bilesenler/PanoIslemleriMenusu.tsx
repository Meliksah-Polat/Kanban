import { useEffect, useRef, useState } from "react";

export function PanoIslemleriMenusu({ sahip, siliniyor, onAdDuzenle, onSil, onSutunEkle, onUyeEkle, onAyarlar }: {
  sahip: boolean; siliniyor: boolean;
  onAdDuzenle: () => void; onSil: () => void; onSutunEkle: () => void; onUyeEkle: () => void; onAyarlar?: () => void;
}) {
  const [acik, setAcik] = useState(false);
  const kapsayici = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!acik) return;
    function disari(event: PointerEvent) {
      if (event.target instanceof Node && !kapsayici.current?.contains(event.target)) setAcik(false);
    }
    document.addEventListener("pointerdown", disari);
    return () => document.removeEventListener("pointerdown", disari);
  }, [acik]);
  function sec(islem: () => void) { setAcik(false); islem(); }
  return <div className="pano-islem-menu-kapsayici" ref={kapsayici} onKeyDown={(e) => {
    if (e.key === "Escape") setAcik(false);
  }} onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setAcik(false); }}>
    <button type="button" aria-expanded={acik} aria-controls="pano-islem-menusu" onClick={() => setAcik(!acik)}>
      Pano işlemleri
    </button>
    {acik && <div id="pano-islem-menusu" className="pano-islem-menusu">
      {sahip && <button type="button" onClick={() => sec(onAdDuzenle)}>Pano adını düzenle</button>}
      {sahip && <button type="button" onClick={() => sec(onUyeEkle)}>Üye ekle</button>}
      <button type="button" onClick={() => sec(onSutunEkle)}>Sütun ekle</button>
      {onAyarlar && <button type="button" onClick={() => sec(onAyarlar)}>Pano ayarları</button>}
      {sahip && <button type="button" className="tehlike-dugme" disabled={siliniyor} onClick={() => sec(onSil)}>Panoyu sil</button>}
    </div>}
  </div>;
}
