import { useState, type SubmitEvent } from "react";
import type { KartGirdisi, PanoUyesi } from "../types";
import { kisiAdi } from "../kisiAdi";
import { AtananSecimPenceresi } from "./AtananSecimPenceresi";

type Props = {
  baslangic?: KartGirdisi;
  uyeler?: PanoUyesi[];
  sahipId?: number;
  onKaydet: (girdi: KartGirdisi) => void | Promise<unknown>;
  onVazgec?: () => void;
};

export function KartFormu({ baslangic, uyeler = [], sahipId, onKaydet, onVazgec }: Props) {
  const [baslik, setBaslik] = useState(baslangic?.baslik ?? "");
  const [aciklama, setAciklama] = useState(baslangic?.aciklama ?? "");
  const [atananId, setAtananId] = useState<number | null>(
    baslangic?.herkeseAtandi ? null : (baslangic?.atananId ?? null),
  );
  const [herkeseAtandi, setHerkeseAtandi] = useState<boolean>(baslangic?.herkeseAtandi ?? false);
  const [atamaAcik, setAtamaAcik] = useState(false);
  const [sonTarih, setSonTarih] = useState(baslangic?.sonTarih?.slice(0, 10) ?? "");
  const [hata, setHata] = useState("");
  const [kaydediliyor, setKaydediliyor] = useState(false);

  const seciliUye = atananId != null ? uyeler.find((u) => u.kullaniciId === atananId) : undefined;
  const seciliAd = herkeseAtandi
    ? "Herkes"
    : atananId == null
      ? "Atanmamış"
      : seciliUye
        ? kisiAdi(seciliUye)
        : `Kullanıcı #${atananId}`;
  const seciliAvatar = herkeseAtandi
    ? "∀"
    : atananId == null
      ? "—"
      : seciliAd.slice(0, 1).toLocaleUpperCase("tr-TR");

  async function gonder(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!baslik.trim()) { setHata("Kart başlığı gerekli."); return; }
    setHata("");
    setKaydediliyor(true);
    try {
      await onKaydet({
        baslik: baslik.trim(),
        aciklama: aciklama.trim() || null,
        atananId: herkeseAtandi ? null : atananId,
        herkeseAtandi,
        sonTarih: sonTarih || null,
      });
      if (!baslangic) {
        setBaslik(""); setAciklama(""); setAtananId(null); setHerkeseAtandi(false); setSonTarih("");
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
      <label>Açıklama <textarea value={aciklama} onChange={(e) => setAciklama(e.target.value)} maxLength={10000} /></label>
      <div className="form-alani">
        <span className="form-alan-etiket">Atanan</span>
        <button
          type="button"
          className="form-atanan-secici"
          aria-haspopup="dialog"
          aria-expanded={atamaAcik}
          onClick={() => setAtamaAcik(true)}
        >
          <span
            className={
              atananId == null && !herkeseAtandi
                ? "profil-avatar form-atanan-avatar atanan-avatar-bos"
                : "profil-avatar form-atanan-avatar"
            }
            aria-hidden="true"
          >
            {seciliAvatar}
          </span>
          <span className="form-atanan-metin">{seciliAd}</span>
          <span className="form-atanan-ipucu">Seç ▾</span>
        </button>
      </div>
      {atamaAcik && (
        <AtananSecimPenceresi
          baslik="Atanacak kişiyi seç"
          altBaslik={baslik.trim() || undefined}
          uyeler={uyeler}
          sahipId={sahipId}
          atananId={atananId}
          herkeseAtandi={herkeseAtandi}
          onKapat={() => setAtamaAcik(false)}
          onSec={(secim) => {
            setAtananId(secim.atananId);
            setHerkeseAtandi(secim.herkeseAtandi);
          }}
        />
      )}
      <label>Son tarih <input type="date" value={sonTarih} onChange={(e) => setSonTarih(e.target.value)} /></label>
      {hata && <p role="alert">{hata}</p>}
      <div className="form-dugme-satiri">
        <button type="submit" disabled={kaydediliyor}>Kaydet</button>
        {onVazgec && <button type="button" onClick={onVazgec}>Vazgeç</button>}
      </div>
    </form>
  );
}
