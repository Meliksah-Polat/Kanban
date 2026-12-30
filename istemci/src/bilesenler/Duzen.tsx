import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router';
import { useOturum } from '../hooks/useoturum.ts';
import { BildirimMenusu } from './BildirimMenusu';
import { ProfilMenusu } from './ProfilMenusu';


export function Duzen() {
  const { kullanici, token, cikisYap } = useOturum();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const oturumSayfasi = pathname === '/giris' || pathname === '/kayit';
  const [tema, setTema] = useState<'acik' | 'koyu'>(() => {
    try {
      const kayitli = localStorage.getItem('kanban-tema');
      if (kayitli === 'acik' || kayitli === 'koyu') return kayitli;
    } catch { /* Depolama kullanılamıyorsa sistem tercihini kullan. */ }
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'koyu' : 'acik';
  });
  const gecisZamanlayici = useRef<number | undefined>(undefined);

  useEffect(() => () => {
    window.clearTimeout(gecisZamanlayici.current);
    document.documentElement.classList.remove('tema-gecisi');
  }, []);

  function temaDegistir(yeniTema: 'acik' | 'koyu') {
    if (yeniTema === tema) return;
    const kok = document.documentElement;
    window.clearTimeout(gecisZamanlayici.current);
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      kok.classList.add('tema-gecisi');
      void kok.offsetWidth;
      gecisZamanlayici.current = window.setTimeout(() => kok.classList.remove('tema-gecisi'), 350);
    } else {
      kok.classList.remove('tema-gecisi');
    }
    setTema(yeniTema);
  }

  useLayoutEffect(() => {
    document.documentElement.dataset.tema = tema;
    try { localStorage.setItem('kanban-tema', tema); } catch { /* Tema oturum boyunca uygulanır. */ }
  }, [tema]);

  const temaSecici = <button type="button" className="tema-secici" role="switch"
    aria-label="Karanlık mod" aria-checked={tema === 'koyu'} data-secim={tema}
    title={tema === 'koyu' ? 'Aydınlık moda geç' : 'Karanlık moda geç'}
    onClick={() => temaDegistir(tema === 'acik' ? 'koyu' : 'acik')}>
    <span className="tema-simgesi" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19" />
      </svg>
    </span>
    <span className="tema-simgesi" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
        <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" />
      </svg>
    </span>
  </button>;

  function cikisYapVeYonlendir() {
    cikisYap();
    navigate('/');
  }

  return (
    <div className={oturumSayfasi ? 'duzen oturum-duzeni' : 'duzen'}>
      {oturumSayfasi ? <div className="oturum-tema">{temaSecici}</div> : <nav className="duzen-nav">
        <Link to="/" className="duzen-baslik">
          <span className="site-logo-zemin"><img src="/logo.png" alt="" className="site-logo" /></span>
          <span>Makit</span>
        </Link>
        {kullanici && kullanici.rol !== "yonetici" && (
          <>
            <Link
              to="/panolarim"
              className="alink"
              aria-current={pathname === '/panolarim' ? 'page' : undefined}
            >
              Panolarım
            </Link>
            <Link
              to="/bana-atananlar"
              className="alink"
              aria-current={pathname === '/bana-atananlar' || pathname === '/atananlar' ? 'page' : undefined}
            >
              Bana Atananlar
            </Link>
          </>
        )}
        {kullanici && kullanici.rol === 'yonetici' && (
          <Link to="/yonetici" className="alink">Yönetici Paneli</Link>
        )}
        <div className="nav-oturum">
          {temaSecici}
          {kullanici ? (
            <>
              {token && <BildirimMenusu key={token} token={token} />}
              <ProfilMenusu kullanici={kullanici} onCikis={cikisYapVeYonlendir} />
            </>
          ) : (
            <>
              <Link to="/giris" className="alink oturum-bag">
                Giriş Yap
              </Link>
              <Link to="/kayit" className="alink oturum-bag oturum-bag-ana">
                Kayıt Ol
              </Link>
            </>
          )}
        </div>
      </nav>}
      <main>
        <Outlet />
      </main>
    </div>
  );
}
