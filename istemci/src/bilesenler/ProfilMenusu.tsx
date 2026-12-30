import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import type { Kullanici } from "../types";
import { kisiAdi } from "../kisiAdi";

export function ProfilMenusu({ kullanici, onCikis }: { kullanici: Kullanici; onCikis: () => void }) {
  const [acik, setAcik] = useState(false);
  const kapsayici = useRef<HTMLDivElement>(null);
  const dugme = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!acik) return;
    function disari(event: PointerEvent) {
      if (event.target instanceof Node && !kapsayici.current?.contains(event.target)) setAcik(false);
    }
    function tus(event: KeyboardEvent) {
      if (event.key === "Escape") { setAcik(false); dugme.current?.focus(); }
    }
    document.addEventListener("pointerdown", disari);
    document.addEventListener("keydown", tus);
    return () => {
      document.removeEventListener("pointerdown", disari);
      document.removeEventListener("keydown", tus);
    };
  }, [acik]);

  return <div className="profil-kapsayici" ref={kapsayici} onBlur={(event) => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setAcik(false);
  }}>
    <button ref={dugme} type="button" className="profil-dugmesi" aria-expanded={acik}
      aria-controls="profil-menusu" onClick={() => setAcik(!acik)}>
      <span className="profil-avatar" aria-hidden="true">{kisiAdi(kullanici).slice(0, 1).toLocaleUpperCase("tr-TR")}</span>
      {kisiAdi(kullanici)}
    </button>
    {acik && <section id="profil-menusu" className="profil-menusu" aria-label="Profil menüsü">
      <header>
        <span className="profil-avatar" aria-hidden="true">{kisiAdi(kullanici).slice(0, 1).toLocaleUpperCase("tr-TR")}</span>
        <div><strong>{kisiAdi(kullanici)}</strong><small>Hesap</small></div>
      </header>
      <div className="profil-bilgileri">
        {kullanici.eposta && <span>{kullanici.eposta}</span>}
        {kullanici.sirket && <span>{kullanici.sirket}</span>}
        {kullanici.gorev && <span>{kullanici.gorev}</span>}
      </div>
      <Link to="/profil" className="profil-menu-islem alink" onClick={() => setAcik(false)}>Profil ayarları</Link>
      <button type="button" className="profil-menu-islem profil-cikis" onClick={() => { setAcik(false); onCikis(); }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M12 2v10M7.1 5.8a9 9 0 1 0 9.8 0" />
        </svg>
        Çıkış yap
      </button>
    </section>}
  </div>;
}
