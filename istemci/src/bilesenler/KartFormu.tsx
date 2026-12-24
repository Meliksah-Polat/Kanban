import { useState, type SubmitEvent } from "react";
import type { KartGirdisi, PanoUyesi } from "../types";

type Props = {
  baslangic?: KartGirdisi;
  uyeler?: PanoUyesi[];
  onKaydet: (girdi: KartGirdisi) => void | Promise<unknown>;
  onVazgec?: () => void;
};

export function KartFormu({ baslangic, uyeler = [], onKaydet, onVazgec }: Props) {
  const [baslik, setBaslik] = useState(baslangic?.baslik ?? "");
  const [aciklama, setAciklama] = useState(baslangic?.aciklama ?? "");
  const [atama, setAtama] = useState(baslangic?.herkeseAtandi ? "herkes" : String(baslangic?.atananId ?? ""));
  const [sonTarih, setSonTarih] = useState(baslangic?.sonTarih?.slice(0, 10) ?? "");
  const [hata, setHata] = useState("");
  const [kaydediliyor, setKaydediliyor] = useState(false);

  async function gonder(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!baslik.trim()) { setHata("Kart başlığı gerekli."); return; }
    setHata("");
    setKaydediliyor(true);
    try {
      await onKaydet({
        baslik: baslik.trim(),
        aciklama: aciklama.trim() || null,
        atananId: atama && atama !== "herkes" ? Number(atama) : null,
        herkeseAtandi: atama === "herkes",
        sonTarih: sonTarih || null,
      });
      if (!baslangic) {
        setBaslik(""); setAciklama(""); setAtama(""); setSonTarih("");
      }
    } catch (error) {
      setHata(error instanceof Error ? error.message : "Kart kaydedilemedi.");
    } finally {
      setKaydediliyor(false);
    }
  }

  return (
    <form onSubmit={gonder}>
      <label>Başlık <input value={baslik} onChange={(e) => setBaslik(e.target.value)} required maxLength={200} /></label>
      <label>Açıklama <textarea value={aciklama} onChange={(e) => setAciklama(e.target.value)} /></label>
      <label>
        Atanan
        <select value={atama} onChange={(e) => setAtama(e.target.value)}>
          <option value="">Atanmamış</option>
          <option value="herkes">Herkes</option>
          {uyeler.map((uye) => <option key={uye.kullaniciId} value={uye.kullaniciId}>{uye.kullaniciAdi}</option>)}
        </select>
      </label>
      <label>Son tarih <input type="date" value={sonTarih} onChange={(e) => setSonTarih(e.target.value)} /></label>
      {hata && <p role="alert">{hata}</p>}
      <button type="submit" disabled={kaydediliyor}>Kaydet</button>
      {onVazgec && <button type="button" onClick={onVazgec}>Vazgeç</button>}
    </form>
  );
}
