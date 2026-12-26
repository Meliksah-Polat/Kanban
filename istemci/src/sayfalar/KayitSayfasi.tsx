import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { useOturum } from "../hooks/useoturum";
import { GorevSecimi } from "../bilesenler/GorevSecimi";

export function KayitSayfasi() {
  const { kayitOl, kullanici } = useOturum();
  const navigate = useNavigate();
  const [ad, setAd] = useState("");
  const [eposta, setEposta] = useState("");
  const [sirket, setSirket] = useState("");
  const [gorev, setGorev] = useState("");
  const [sifre, setSifre] = useState("");
  const [hata, setHata] = useState("");
  const [bekle, setBekle] = useState(false);

  async function gonder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setHata("");
    setBekle(true);
    try {
      await kayitOl(ad.trim(), eposta.trim(), sifre, sirket.trim(), gorev.trim());
      navigate("/panolarim", { replace: true });
    } catch (error) {
      setHata(error instanceof Error ? error.message : "Kayıt yapılamadı.");
    } finally {
      setBekle(false);
    }
  }

  if (kullanici) return <Navigate to="/panolarim" replace />;
  return (
    <section className="sayfa-form oturum-formu">
      <img src="/logo.png" className="oturum-logo" alt="" />
      <h1>Kayıt ol</h1>
      <form onSubmit={gonder}>
        <label>Kullanıcı adı <input autoComplete="username" minLength={3} maxLength={40} value={ad} onChange={(e) => setAd(e.target.value)} required /></label>
        <label>E-posta <input type="email" autoComplete="email" maxLength={254} value={eposta} onChange={(e) => setEposta(e.target.value)} /></label>
        <label>Çalıştığınız şirket <input autoComplete="organization" maxLength={120} value={sirket} onChange={(e) => setSirket(e.target.value)} required /></label>
        <GorevSecimi value={gorev} onChange={setGorev} required />
        <label>Şifre <input type="password" autoComplete="new-password" minLength={8} maxLength={72} value={sifre} onChange={(e) => setSifre(e.target.value)} required /></label>
        {hata && <p role="alert">{hata}</p>}
        <button className="oturum-ana-dugme" disabled={bekle}>{bekle ? "Kaydediliyor…" : "Kayıt ol"}</button>
      </form>
      <p className="oturum-alt">Hesabın var mı? <Link to="/giris" className="alink">
        Giriş yap
      </Link></p>
    </section>
  );
}
