import { useState, type SubmitEvent } from "react";
import { OzelRenkSecici } from "./OzelRenkSecici";

type Props = {
  baslangicAdi?: string;
  baslangicRengi?: string;
  renkDuzenlenebilir?: boolean;
  onKaydet: (ad: string, renk?: string) => void | Promise<unknown>;
  onVazgec?: () => void;
};

const renkSecenekleri: readonly [string, string][] = [
  ["Arduvaz", "#64748b"],
  ["Mavi", "#2563eb"],
  ["Gökyüzü", "#0284c7"],
  ["Turkuaz", "#0d9488"],
  ["Yeşil", "#16a34a"],
  ["Kehribar", "#d97706"],
  ["Turuncu", "#ea580c"],
  ["Kırmızı", "#dc2626"],
  ["Pembe", "#db2777"],
  ["Mor", "#9333ea"],
];

export function SutunFormu({
  baslangicAdi = "",
  baslangicRengi,
  renkDuzenlenebilir = false,
  onKaydet,
  onVazgec,
}: Props) {
  const ilkRenk = (baslangicRengi ?? "#64748b").toLowerCase();
  const hazirRenkMi = (deger: string) =>
    renkSecenekleri.some(([, kod]) => kod.toLowerCase() === deger.toLowerCase());

  const [ad, setAd] = useState(baslangicAdi);
  const [renk, setRenk] = useState(ilkRenk);
  const [ozelAcik, setOzelAcik] = useState(() => Boolean(baslangicRengi && !hazirRenkMi(ilkRenk)));
  const [hata, setHata] = useState("");
  const [kaydediliyor, setKaydediliyor] = useState(false);

  async function gonder(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ad.trim()) { setHata("Sütun adı gerekli."); return; }
    setHata("");
    setKaydediliyor(true);
    try {
      await onKaydet(ad.trim(), renkDuzenlenebilir ? renk : undefined);
      setAd("");
    } catch (error) {
      setHata(error instanceof Error ? error.message : "Sütun kaydedilemedi.");
    } finally {
      setKaydediliyor(false);
    }
  }

  const seciliHazirAd = renkSecenekleri.find(([, kod]) => kod === renk.toLowerCase())?.[0];

  return (
    <form onSubmit={gonder}>
      <label>Sütun adı <input value={ad} onChange={(e) => setAd(e.target.value)} required maxLength={80} /></label>
      {renkDuzenlenebilir && (
        <fieldset className="renk-alani">
          <legend>Sütun rengi</legend>
          <div className="renk-secenekleri" role="group" aria-label="Hazır sütun renkleri">
            {renkSecenekleri.map(([renkAdi, deger]) => {
              const secili = renk.toLowerCase() === deger;
              return (
                <button
                  type="button"
                  key={deger}
                  className="renk-buton"
                  aria-label={renkAdi}
                  title={renkAdi}
                  aria-pressed={secili}
                  style={{ backgroundColor: deger }}
                  onClick={() => setRenk(deger)}
                >
                  {secili && (
                    <svg viewBox="0 0 20 20" fill="none" stroke="white" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="m4.5 10.5 3.5 3.5 7.5-7.5" />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>

          <div className="renk-ozel-ust-satir">
            <div className="renk-canli-etiket">
              <span className="renk-canli-nokta" style={{ backgroundColor: renk }} aria-hidden="true" />
              <span>{seciliHazirAd ? `${seciliHazirAd} (${renk.toUpperCase()})` : `Özel (${renk.toUpperCase()})`}</span>
            </div>
            <button
              type="button"
              className={ozelAcik ? "renk-ozel-ac-dugme aktif" : "renk-ozel-ac-dugme"}
              aria-expanded={ozelAcik}
              onClick={() => setOzelAcik((acik) => !acik)}
            >
              {ozelAcik ? "Özel rengi gizle" : "Özel renk seç"}
            </button>
          </div>

          {ozelAcik && <OzelRenkSecici value={renk} onChange={setRenk} />}
        </fieldset>
      )}
      {hata && <p role="alert">{hata}</p>}
      <div className="sutun-form-islemleri">
        <button type="submit" disabled={kaydediliyor}>Kaydet</button>
        {onVazgec && <button type="button" onClick={onVazgec}>Vazgeç</button>}
      </div>
    </form>
  );
}
