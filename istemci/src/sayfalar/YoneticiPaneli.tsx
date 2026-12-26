import { useEffect, useState } from "react";
import { Link } from "react-router";
import { panoOzetleriniGetir } from "../api/yonetim";
import { panoSil } from "../api/panolar";
import { HataMesaji } from "../bilesenler/HataMesaji";
import { Yukleniyor } from "../bilesenler/Yukleniyor";
import { KullaniciYonetimi } from "../bilesenler/KullaniciYonetimi";
import { useOturum } from "../hooks/useoturum";
import type { PanoOzetSayfasi } from "../types";
import { kisiAdi } from "../kisiAdi";

const SAYFA_BOYUTU = 20;

export function YoneticiPaneli() {
  const { token } = useOturum();
  const [sayfa, setSayfa] = useState(1);
  const [veri, setVeri] = useState<PanoOzetSayfasi | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState("");
  const [yenileme, setYenileme] = useState(0);
  const [siliniyor, setSiliniyor] = useState(false);
  const [sirket, setSirket] = useState("");
  const [ortakSirket, setOrtakSirket] = useState("");

  useEffect(() => {
    const kontrol = new AbortController();
    setYukleniyor(true);
    setHata("");
    const zamanlayici = window.setTimeout(() => {
    panoOzetleriniGetir(sayfa, SAYFA_BOYUTU, { token, signal: kontrol.signal }, sirket.trim(), ortakSirket.trim())
      .then((sonuc) => { if (!kontrol.signal.aborted) setVeri(sonuc); })
      .catch((error: unknown) => {
        if (!kontrol.signal.aborted) setHata(error instanceof Error ? error.message : "Panolar yüklenemedi.");
      })
      .finally(() => { if (!kontrol.signal.aborted) setYukleniyor(false); });
    }, 300);
    return () => { kontrol.abort(); window.clearTimeout(zamanlayici); };
  }, [sayfa, token, yenileme, sirket, ortakSirket]);

  async function sil(id: number) {
    if (!window.confirm("Pano ve içindeki kartlar silinsin mi?")) return;
    setSiliniyor(true);
    setHata("");
    try {
      await panoSil(id, { token });
      if (veri?.items.length === 1 && sayfa > 1) setSayfa(sayfa - 1);
      else setYenileme((n) => n + 1);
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
      <HataMesaji mesaj={hata} onTekrar={() => setYenileme((n) => n + 1)} />
      {yukleniyor ? <Yukleniyor /> : veri && !hata && <>
        <p>Toplam {veri.toplam} pano</p>
        <div className="tablo-kutusu"><table>
          <thead><tr><th>Pano</th><th>Sahip</th><th>Üyeler</th><th>Sütun</th><th>Kart</th><th>İşlem</th></tr></thead>
          <tbody>{veri.items.map((pano) => <tr key={pano.id}>
            <td><Link className="alink yonetim-bag" to={`/yonetici/panolar/${pano.id}`}>{pano.ad}</Link></td><td>{pano.sahipAdi}</td>
            <td>{pano.uyeler.map(kisiAdi).join(", ") || "—"}</td>
            <td>{pano.sutunSayisi}</td><td>{pano.kartSayisi}</td>
            <td><button type="button" disabled={siliniyor} onClick={() => void sil(pano.id)}>Sil</button></td>
          </tr>)}</tbody>
        </table></div>
        {veri.items.length === 0 && <p>Pano bulunamadı.</p>}
      </>}
      <div className="islemler">
        <button type="button" disabled={sayfa <= 1 || yukleniyor} onClick={() => setSayfa((n) => n - 1)}>Önceki</button>
        <span>{sayfa} / {sonSayfa}</span>
        <button type="button" disabled={sayfa >= sonSayfa || yukleniyor} onClick={() => setSayfa((n) => n + 1)}>Sonraki</button>
      </div>
    </section>
  );
}
