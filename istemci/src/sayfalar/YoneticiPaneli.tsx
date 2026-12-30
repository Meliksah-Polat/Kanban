import { useState } from "react";
import { Link } from "react-router";
import { panoOzetleriniGetir } from "../api/yonetim";
import { panoSil } from "../api/panolar";
import { HataMesaji } from "../bilesenler/HataMesaji";
import { Yukleniyor } from "../bilesenler/Yukleniyor";
import { KullaniciYonetimi } from "../bilesenler/KullaniciYonetimi";
import { useOturum } from "../hooks/useoturum";
import { useSayfaliListe } from "../hooks/useSayfaliListe";
import type { PanoOzet } from "../types";
import { kisiAdi } from "../kisiAdi";

const SAYFA_BOYUTU = 20;

export function YoneticiPaneli() {
  const { token } = useOturum();
  const [siliniyor, setSiliniyor] = useState(false);
  const [sirket, setSirket] = useState("");
  const [ortakSirket, setOrtakSirket] = useState("");
  const {
    veri,
    sayfa,
    setSayfa,
    yukleniyor,
    hata,
    setHata,
    yenile,
    silmeSonrasiYenile,
  } = useSayfaliListe<PanoOzet>({
    token,
    sayfaBoyutu: SAYFA_BOYUTU,
    filtreAnahtari: JSON.stringify([sirket.trim(), ortakSirket.trim()]),
    hataVarsayilan: "Panolar yüklenemedi.",
    getir: (istenenSayfa, signal) =>
      panoOzetleriniGetir(istenenSayfa, SAYFA_BOYUTU, { token, signal }, sirket.trim(), ortakSirket.trim()),
  });

  async function sil(id: number) {
    if (!window.confirm("Pano ve içindeki kartlar silinsin mi?")) return;
    const silinenSayfa = sayfa;
    setSiliniyor(true);
    setHata("");
    try {
      await panoSil(id, { token });
      silmeSonrasiYenile(silinenSayfa);
    } catch (error) {
      setHata(error instanceof Error ? error.message : "Pano silinemedi.");
    } finally {
      setSiliniyor(false);
    }
  }

  const sonSayfa = Math.max(1, Math.ceil((veri?.toplam ?? 0) / SAYFA_BOYUTU));
  return (
    <section>
      <header className="sayfa-baslik"><h1>Yönetici paneli</h1></header>
      <KullaniciYonetimi />
      <h2>Pano yönetimi</h2>
      <div className="yonetim-filtreleri">
        <label>Şirket adı <input value={sirket} maxLength={120} onChange={(e) => {
          setSirket(e.target.value); setSayfa(1); if (!e.target.value.trim()) setOrtakSirket("");
        }} /></label>
        <label>Ortak çalışılan şirket <input value={ortakSirket} maxLength={120} disabled={!sirket.trim()}
          onChange={(e) => { setOrtakSirket(e.target.value); setSayfa(1); }} /></label>
        <button type="button" onClick={() => { setSirket(""); setOrtakSirket(""); setSayfa(1); }}>Filtreleri temizle</button>
      </div>
      <HataMesaji mesaj={hata} onTekrar={yenile} />
      {!veri && yukleniyor ? <Yukleniyor /> : veri && <>
        <p>Toplam {veri.toplam} pano</p>
        <div className={yukleniyor ? "tablo-kutusu tablo-guncelleniyor" : "tablo-kutusu"} aria-busy={yukleniyor}>
          <table>
            <thead><tr><th>Pano</th><th>Sahip</th><th>Üyeler</th><th>Sütun</th><th>Kart</th><th>İşlem</th></tr></thead>
            <tbody>{veri.items.map((pano) => <tr key={pano.id}>
              <td><Link className="alink yonetim-bag" to={`/yonetici/panolar/${pano.id}`}>{pano.ad}</Link></td><td>{pano.sahipAdi}</td>
              <td>{pano.uyeler.map(kisiAdi).join(", ") || "—"}</td>
              <td>{pano.sutunSayisi}</td><td>{pano.kartSayisi}</td>
              <td><button type="button" disabled={siliniyor} onClick={() => void sil(pano.id)}>Sil</button></td>
            </tr>)}</tbody>
          </table>
        </div>
        {veri.items.length === 0 && !yukleniyor && <p>Pano bulunamadı.</p>}
      </>}
      <div className="islemler">
        <button type="button" disabled={sayfa <= 1 || yukleniyor} onClick={() => setSayfa((n) => n - 1)}>Önceki</button>
        <span>{sayfa} / {sonSayfa}</span>
        <button type="button" disabled={sayfa >= sonSayfa || yukleniyor} onClick={() => setSayfa((n) => n + 1)}>Sonraki</button>
        {yukleniyor && veri && <small role="status">Güncelleniyor…</small>}
      </div>
    </section>
  );
}
