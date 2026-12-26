import { createContext, useEffect, useState, type ReactNode } from 'react';
import type { Kullanici } from '../types.ts';
import { girisYap as girisYapApi, kayitOl as kayitOlApi, profilGetir, profilGuncelle } from '../api/auth.ts';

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

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [kullanici, setKullanici] = useState<Kullanici | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);

  useEffect(() => {
    const kayitliToken = localStorage.getItem(TOKEN_ANAHTARI);
    const kayitliKullanici = localStorage.getItem(KULLANICI_ANAHTARI);
    if (kayitliToken && kayitliKullanici) {
      setToken(kayitliToken);
      setKullanici(JSON.parse(kayitliKullanici) as Kullanici);
      let aktif = true;
      void profilGetir(kayitliToken).then((profil) => {
        if (aktif && localStorage.getItem(TOKEN_ANAHTARI) === kayitliToken) {
          setKullanici(profil);
          localStorage.setItem(KULLANICI_ANAHTARI, JSON.stringify(profil));
        }
      }).catch(() => {});
      setYukleniyor(false);
      return () => { aktif = false; };
    }
    setYukleniyor(false);
  }, []);

  function oturumuKaydet(yeniToken: string, yeniKullanici: Kullanici) {
    setToken(yeniToken);
    setKullanici(yeniKullanici);
    localStorage.setItem(TOKEN_ANAHTARI, yeniToken);
    localStorage.setItem(KULLANICI_ANAHTARI, JSON.stringify(yeniKullanici));
  }

  async function girisYap(kullaniciAdi: string, sifre: string) {
    const cevap = await girisYapApi(kullaniciAdi, sifre);
    const profil = await profilGetir(cevap.accessToken);
    oturumuKaydet(cevap.accessToken, profil);
  }

  async function kayitOl(kullaniciAdi: string, eposta: string, sifre: string, sirket: string, gorev: string) {
    const yeniKullanici = await kayitOlApi({ kullaniciAdi, eposta, sifre, sirket, gorev });
    const cevap = await girisYapApi(kullaniciAdi, sifre);
    oturumuKaydet(cevap.accessToken, yeniKullanici);
  }

  async function profiliGuncelle(sirket: string, gorev: string, eposta?: string | null, gorunenAd?: string | null) {
    if (!token || !kullanici) throw new Error('Oturum gerekli.');
    const profil = await profilGuncelle({ sirket, gorev,
      ...(eposta !== undefined ? { eposta } : {}), ...(gorunenAd !== undefined ? { gorunenAd } : {}) }, token);
    oturumuKaydet(token, profil);
  }

  function cikisYap() {
    setToken(null);
    setKullanici(null);
    localStorage.removeItem(TOKEN_ANAHTARI);
    localStorage.removeItem(KULLANICI_ANAHTARI);
  }

  const deger: AuthBaglami = {
    kullanici,
    token,
    yukleniyor,
    girisYap,
    kayitOl,
    profiliGuncelle,
    cikisYap,
  };

  return <AuthContext.Provider value={deger}>{children}</AuthContext.Provider>;
}
