import { createContext, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import type { Kullanici } from '../types.ts';
import { girisYap as girisYapApi, kayitOl as kayitOlApi, profilGetir, profilGuncelle } from '../api/auth.ts';
import { ApiHatasi, yetkisizIsleyiciKaydet } from '../api/istemci.ts';

export interface AuthBaglami {
  kullanici: Kullanici | null;
  token: string | null;
  yukleniyor: boolean;
  girisYap: (kullaniciAdi: string, sifre: string) => Promise<void>;
  kayitOl: (kullaniciAdi: string, eposta: string, sifre: string, sirket: string, gorev: string) => Promise<void>;
  profiliGuncelle: (sirket: string, gorev: string, eposta?: string | null, gorunenAd?: string | null) => Promise<void>;
  cikisYap: () => void;
}

export const AuthContext = createContext<AuthBaglami | null>(null);

const TOKEN_ANAHTARI = 'oturum-token';
const KULLANICI_ANAHTARI = 'oturum-kullanici';

function depoOku(anahtar: string): string | null {
  try {
    return localStorage.getItem(anahtar);
  } catch {
    return null;
  }
}

function depoYaz(anahtar: string, deger: string): void {
  try {
    localStorage.setItem(anahtar, deger);
  } catch { /* Depolama kapalı veya doluysa oturum bellek içinde sürer. */ }
}

function depoSil(anahtar: string): void {
  try {
    localStorage.removeItem(anahtar);
  } catch { /* Depolama erişilemiyorsa yok say. */ }
}

function gecerliKullaniciMi(veri: unknown): veri is Kullanici {
  if (typeof veri !== 'object' || veri === null) return false;
  if (!('id' in veri) || !('kullaniciAdi' in veri) || !('rol' in veri)) return false;
  return (
    typeof veri.id === 'number' &&
    Number.isFinite(veri.id) &&
    typeof veri.kullaniciAdi === 'string' &&
    veri.kullaniciAdi.trim().length > 0 &&
    (veri.rol === 'kullanici' || veri.rol === 'yonetici')
  );
}

function kullaniciOku(ham: string | null): Kullanici | null {
  if (!ham) return null;
  try {
    const veri: unknown = JSON.parse(ham);
    return gecerliKullaniciMi(veri) ? veri : null;
  } catch {
    return null;
  }
}

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [kullanici, setKullanici] = useState<Kullanici | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);
  const tokenRef = useRef<string | null>(null);
  const pathnameRef = useRef(pathname);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  const oturumuTemizle = useCallback((yonlendir: boolean) => {
    tokenRef.current = null;
    setToken(null);
    setKullanici(null);
    depoSil(TOKEN_ANAHTARI);
    depoSil(KULLANICI_ANAHTARI);
    if (yonlendir && pathnameRef.current !== '/giris' && pathnameRef.current !== '/kayit') {
      navigate('/giris', { replace: true });
    }
  }, [navigate]);

  const oturumuKaydet = useCallback((yeniToken: string, yeniKullanici: Kullanici) => {
    tokenRef.current = yeniToken;
    setToken(yeniToken);
    setKullanici(yeniKullanici);
    depoYaz(TOKEN_ANAHTARI, yeniToken);
    depoYaz(KULLANICI_ANAHTARI, JSON.stringify(yeniKullanici));
  }, []);

  useEffect(() => {
    return yetkisizIsleyiciKaydet((hataliToken) => {
      if (hataliToken && tokenRef.current === hataliToken) {
        oturumuTemizle(true);
      }
    });
  }, [oturumuTemizle]);

  useEffect(() => {
    const kayitliToken = depoOku(TOKEN_ANAHTARI);
    const ayristirilanKullanici = kullaniciOku(depoOku(KULLANICI_ANAHTARI));
    if (kayitliToken && ayristirilanKullanici) {
      tokenRef.current = kayitliToken;
      setToken(kayitliToken);
      setKullanici(ayristirilanKullanici);
      let aktif = true;
      void profilGetir(kayitliToken).then((profil) => {
        if (aktif && tokenRef.current === kayitliToken) {
          setKullanici(profil);
          depoYaz(KULLANICI_ANAHTARI, JSON.stringify(profil));
        }
      }).catch((error: unknown) => {
        if (aktif && error instanceof ApiHatasi && error.status === 401 && tokenRef.current === kayitliToken) {
          oturumuTemizle(true);
        }
      });
      setYukleniyor(false);
      return () => { aktif = false; };
    }
    if (kayitliToken || depoOku(KULLANICI_ANAHTARI) !== null) {
      depoSil(TOKEN_ANAHTARI);
      depoSil(KULLANICI_ANAHTARI);
    }
    setYukleniyor(false);
  }, [oturumuTemizle]);

  const girisYap = useCallback(async (kullaniciAdi: string, sifre: string) => {
    const cevap = await girisYapApi(kullaniciAdi, sifre);
    const profil = await profilGetir(cevap.accessToken);
    oturumuKaydet(cevap.accessToken, profil);
  }, [oturumuKaydet]);

  const kayitOl = useCallback(async (kullaniciAdi: string, eposta: string, sifre: string, sirket: string, gorev: string) => {
    const yeniKullanici = await kayitOlApi({ kullaniciAdi, eposta, sifre, sirket, gorev });
    try {
      const cevap = await girisYapApi(kullaniciAdi, sifre);
      oturumuKaydet(cevap.accessToken, yeniKullanici);
    } catch (error) {
      const detay = error instanceof Error && error.message ? ` (${error.message})` : '';
      throw new Error(`Hesabınız oluşturuldu ancak otomatik giriş yapılamadı. Giriş sayfasından devam edin.${detay}`);
    }
  }, [oturumuKaydet]);

  const profiliGuncelle = useCallback(async (sirket: string, gorev: string, eposta?: string | null, gorunenAd?: string | null) => {
    const aktifToken = tokenRef.current;
    if (!aktifToken) throw new Error('Oturum gerekli.');
    const profil = await profilGuncelle({
      sirket,
      gorev,
      ...(eposta !== undefined ? { eposta } : {}),
      ...(gorunenAd !== undefined ? { gorunenAd } : {}),
    }, aktifToken);
    if (tokenRef.current === aktifToken) {
      oturumuKaydet(aktifToken, profil);
    }
  }, [oturumuKaydet]);

  const cikisYap = useCallback(() => {
    oturumuTemizle(false);
  }, [oturumuTemizle]);

  const deger = useMemo<AuthBaglami>(() => ({
    kullanici,
    token,
    yukleniyor,
    girisYap,
    kayitOl,
    profiliGuncelle,
    cikisYap,
  }), [kullanici, token, yukleniyor, girisYap, kayitOl, profiliGuncelle, cikisYap]);

  return <AuthContext.Provider value={deger}>{children}</AuthContext.Provider>;
}
