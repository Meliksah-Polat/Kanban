import { useState, type FormEvent } from "react";
import { useOturum } from "../hooks/useoturum";
import { GorevSecimi } from "../bilesenler/GorevSecimi";
import { kisiAdi } from "../kisiAdi";

export function ProfilSayfasi() {
  const { kullanici, profiliGuncelle } = useOturum();
  const [sirket, setSirket] = useState(kullanici?.sirket ?? "");
  const [gorev, setGorev] = useState(kullanici?.gorev ?? "");
  const [eposta, setEposta] = useState(kullanici?.eposta ?? "");
  const [gorunenAd, setGorunenAd] = useState(kullanici?.gorunenAd || kullanici?.kullaniciAdi || "");
  const [mesaj, setMesaj] = useState("");
  const [hata, setHata] = useState("");
  const [bekle, setBekle] = useState(false);

  async function kaydet(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMesaj("");
    setHata("");
    setBekle(true);
    try {
      await profiliGuncelle(sirket.trim(), gorev.trim(), eposta.trim() || null, gorunenAd.trim() || null);
      setMesaj("Profil kaydedildi.");
    } catch (error) {
      setHata(error instanceof Error ? error.message : "Profil kaydedilemedi.");
    } finally {
      setBekle(false);
    }
  }

  return <section className="profil-ayarlar">
    <header><h1>Profil ayarları</h1><p>Hesap ve çalışma bilgilerini düzenle.</p></header>
    <div className="profil-ayar-kutusu">
      <div className="profil-ayar-kimlik">
        <span className="profil-avatar" aria-hidden="true">{kullanici && kisiAdi(kullanici).slice(0, 1).toLocaleUpperCase("tr-TR")}</span>
        <div><strong>{kullanici && kisiAdi(kullanici)}</strong><p>Hesap bilgileri</p></div>
      </div>
    <form onSubmit={kaydet}>
      <label>Görünen ad
        <input name="gorunenAd" autoComplete="nickname" value={gorunenAd} onChange={(e) => setGorunenAd(e.target.value)} maxLength={40} />
        <small>Diğer kullanıcılara bu ad gösterilir.</small>
      </label>
      <label>Kullanıcı adı
        <input name="kullaniciAdi" autoComplete="username" value={kullanici?.kullaniciAdi ?? ""} readOnly />
        <small>Giriş için kullanılır, değiştirilemez.</small>
      </label>
      <label>E-posta <input type="email" autoComplete="email" value={eposta} onChange={(e) => setEposta(e.target.value)} maxLength={254} /></label>
      <label>Çalıştığınız şirket <input value={sirket} onChange={(e) => setSirket(e.target.value)} maxLength={120} /></label>
      <GorevSecimi value={gorev} onChange={setGorev} />
      {hata && <p role="alert">{hata}</p>}
      {mesaj && <p role="status">{mesaj}</p>}
      <button disabled={bekle}>Kaydet</button>
    </form>
    </div>
  </section>;
}
