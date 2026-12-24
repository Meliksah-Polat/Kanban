import { useState, type SubmitEvent } from "react";

type Props = {
  baslangicAdi?: string;
  baslangicRengi?: string;
  renkDuzenlenebilir?: boolean;
  onKaydet: (ad: string, renk?: string) => void | Promise<unknown>;
  onVazgec?: () => void;
};

const renkSecenekleri = [
  ["Gri", "#64748b"], ["Mavi", "#2563eb"], ["Mor", "#9333ea"],
  ["Yeşil", "#16a34a"], ["Turuncu", "#ea580c"], ["Kırmızı", "#dc2626"],
];

export function SutunFormu({ baslangicAdi = "", baslangicRengi, renkDuzenlenebilir = false, onKaydet, onVazgec }: Props) {
  const [ad, setAd] = useState(baslangicAdi);
  const [renk, setRenk] = useState(baslangicRengi ?? "#64748b");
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

  return (
    <form onSubmit={gonder}>
      <label>Sütun adı <input value={ad} onChange={(e) => setAd(e.target.value)} required maxLength={80} /></label>
      {renkDuzenlenebilir && <fieldset className="renk-alani">
        <legend>Sütun rengi</legend>
        <div className="renk-secenekleri">
          {renkSecenekleri.map(([ad, deger]) => <button type="button" key={deger}
            className="renk-buton" aria-label={ad} title={ad} aria-pressed={renk === deger}
            style={{ backgroundColor: deger }} onClick={() => setRenk(deger)} />)}
        </div>
        <label>Özel renk
          <input type="color" className="renk-secici" value={renk} onChange={(e) => setRenk(e.target.value)} />
        </label>
      </fieldset>}
      {hata && <p role="alert">{hata}</p>}
      <div className="sutun-form-islemleri">
        <button type="submit" disabled={kaydediliyor}>Kaydet</button>
        {onVazgec && <button type="button" onClick={onVazgec}>Vazgeç</button>}
      </div>
    </form>
  );
}
