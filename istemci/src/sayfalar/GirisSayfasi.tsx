import { useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router";
import { useOturum } from "../hooks/useoturum";

export function GirisSayfasi() {
  const { girisYap, kullanici } = useOturum();
  const [ad, setAd] = useState("");
  const [sifre, setSifre] = useState("");
  const [hata, setHata] = useState("");
  const [bekle, setBekle] = useState(false);

  async function gonder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setHata("");
    setBekle(true);
    try {
      await girisYap(ad.trim(), sifre);
    } catch (error) {
      setHata(error instanceof Error ? error.message : "Giriş yapılamadı.");
    } finally {
      setBekle(false);
    }
  }

  if (kullanici) return <Navigate to={kullanici.rol === "yonetici" ? "/yonetici" : "/panolarim"} replace />;
  return (
    <section className="sayfa-form oturum-formu">
      <img src="/logo.png" className="oturum-logo" alt="" />
      <h1>Makit’e giriş yap</h1>
      <p className="oturum-aciklama">Panolarına erişmek için hesabınla giriş yap.</p>
      <form onSubmit={gonder}>
        <label>Kullanıcı adı <input autoComplete="username" value={ad} onChange={(e) => setAd(e.target.value)} required /></label>
        <label>Şifre <input type="password" autoComplete="current-password" value={sifre} onChange={(e) => setSifre(e.target.value)} required /></label>
        {hata && <p role="alert">{hata}</p>}
        <button className="oturum-ana-dugme" disabled={bekle}>{bekle ? "Giriş yapılıyor…" : "Giriş yap"}</button>
      </form>
      <p className="oturum-alt">Hesabın yok mu? <Link to="/kayit" className="alink">
        Kayıt ol
      </Link></p>
    </section>
  );
}
