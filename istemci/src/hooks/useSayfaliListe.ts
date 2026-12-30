import { useCallback, useEffect, useRef, useState } from "react";

export interface SayfaliListeVerisi<T> {
  items: T[];
  toplam: number;
  sayfa: number;
  sayfaBoyutu: number;
}

interface UseSayfaliListeAyarlari<T> {
  token: string | null;
  sayfaBoyutu: number;
  filtreAnahtari: string;
  hataVarsayilan: string;
  getir: (sayfa: number, signal: AbortSignal) => Promise<SayfaliListeVerisi<T>>;
}

export function useSayfaliListe<T>({
  token,
  sayfaBoyutu,
  filtreAnahtari,
  hataVarsayilan,
  getir,
}: UseSayfaliListeAyarlari<T>) {
  const [veri, setVeri] = useState<SayfaliListeVerisi<T> | null>(null);
  const [sayfa, setSayfa] = useState(1);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState("");
  const [yenileme, setYenileme] = useState(0);

  const getirRef = useRef(getir);
  const hataVarsayilanRef = useRef(hataVarsayilan);
  const veriRef = useRef<SayfaliListeVerisi<T> | null>(null);
  const sayfaRef = useRef(1);
  const sonFiltreRef = useRef(filtreAnahtari);

  getirRef.current = getir;
  hataVarsayilanRef.current = hataVarsayilan;
  veriRef.current = veri;
  sayfaRef.current = sayfa;

  useEffect(() => {
    const kontrol = new AbortController();
    const filtreDegisti = sonFiltreRef.current !== filtreAnahtari;
    setYukleniyor(true);
    setHata("");
    const bekleme = filtreDegisti ? 300 : 0;
    const zamanlayici = window.setTimeout(() => {
      sonFiltreRef.current = filtreAnahtari;
      getirRef
        .current(sayfa, kontrol.signal)
        .then((sonuc) => {
          if (kontrol.signal.aborted) return;
          const sonSayfa = Math.max(1, Math.ceil(sonuc.toplam / sayfaBoyutu));
          if (sayfa > sonSayfa) {
            setSayfa(sonSayfa);
            return;
          }
          setVeri(sonuc);
        })
        .catch((error: unknown) => {
          if (!kontrol.signal.aborted) {
            setHata(error instanceof Error ? error.message : hataVarsayilanRef.current);
          }
        })
        .finally(() => {
          if (!kontrol.signal.aborted) setYukleniyor(false);
        });
    }, bekleme);
    return () => {
      kontrol.abort();
      window.clearTimeout(zamanlayici);
    };
  }, [token, sayfa, sayfaBoyutu, filtreAnahtari, yenileme]);

  const yenile = useCallback(() => {
    setYenileme((n) => n + 1);
  }, []);

  const silmeSonrasiYenile = useCallback((silinenSayfa: number) => {
    const aktifSayfa = sayfaRef.current;
    if (veriRef.current?.items.length === 1 && silinenSayfa === aktifSayfa && aktifSayfa > 1) {
      setSayfa((mevcut) => (mevcut > 1 ? mevcut - 1 : mevcut));
    } else {
      setYenileme((n) => n + 1);
    }
  }, []);

  return {
    veri,
    sayfa,
    setSayfa,
    yukleniyor,
    hata,
    setHata,
    yenile,
    silmeSonrasiYenile,
  };
}
