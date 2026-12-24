import { useState, type SubmitEvent } from "react";

type Props = {
  baslangicAdi?: string;
  onKaydet: (ad: string) => void | Promise<unknown>;
  onVazgec?: () => void;
};

export function PanoFormu({ baslangicAdi = "", onKaydet, onVazgec }: Props) {
  const [ad, setAd] = useState(baslangicAdi);
  const [hata, setHata] = useState("");
  const [kaydediliyor, setKaydediliyor] = useState(false);

  async function gonder(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ad.trim()) { setHata("Pano adı gerekli."); return; }
    setHata("");
    setKaydediliyor(true);
    try {
      await onKaydet(ad.trim());
      setAd("");
    } catch (error) {
      setHata(error instanceof Error ? error.message : "Pano kaydedilemedi.");
    } finally {
      setKaydediliyor(false);
    }
  }

  return (
    <form onSubmit={gonder}>
      <label>Pano adı <input value={ad} onChange={(e) => setAd(e.target.value)} required maxLength={120} /></label>
      {hata && <p role="alert">{hata}</p>}
      <button type="submit" disabled={kaydediliyor}>Kaydet</button>
      {onVazgec && <button type="button" onClick={onVazgec}>Vazgeç</button>}
    </form>
  );
}
