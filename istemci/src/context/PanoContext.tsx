import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
} from "react";
import { panoGetir } from "../api/panolar";
import { useOturum } from "../hooks/useoturum";
import type { Kart, Pano } from "../types";

type Eylem =
  | { tur: "TEMIZLE" }
  | { tur: "YUKLE"; pano: Pano }
  | { tur: "KART_EKLE"; kart: Kart }
  | { tur: "KART_GUNCELLE"; kart: Kart }
  | { tur: "KART_SIL"; kartId: number }
  | { tur: "KART_TASI"; kartId: number; hedefSutunId: number; yeniSira: number };

export interface PanoBaglami {
  pano: Pano | null;
  yukleniyor: boolean;
  hata: string;
  dispatch: Dispatch<Eylem>;
  istekGecersizKil: () => void;
  guncelPanoGetir: () => Pano | null;
  tasimaBaslat: () => boolean;
  tasimaBitir: () => void;
  tasimaAktifMi: () => boolean;
  yenidenYukle: () => Promise<void>;
  arkaPlandaYenile: (signal?: AbortSignal) => Promise<void>;
}

export const PanoContext = createContext<PanoBaglami | null>(null);

export function panoReducer(durum: Pano | null, eylem: Eylem): Pano | null {
  if (eylem.tur === "TEMIZLE") return null;
  if (eylem.tur === "YUKLE") return eylem.pano;
  if (!durum) return durum;

  if (eylem.tur === "KART_EKLE") {
    return {
      ...durum,
      sutunlar: durum.sutunlar.map((s) =>
        s.id === eylem.kart.sutunId ? { ...s, kartlar: [...s.kartlar, eylem.kart] } : s,
      ),
    };
  }
  if (eylem.tur === "KART_GUNCELLE") {
    return {
      ...durum,
      sutunlar: durum.sutunlar.map((s) => ({
        ...s,
        kartlar: s.kartlar.map((k) => k.id === eylem.kart.id ? eylem.kart : k),
      })),
    };
  }
  if (eylem.tur === "KART_SIL") {
    return {
      ...durum,
      sutunlar: durum.sutunlar.map((s) => ({
        ...s,
        kartlar: s.kartlar.filter((k) => k.id !== eylem.kartId),
      })),
    };
  }

  const kaynak = durum.sutunlar.find((s) => s.kartlar.some((k) => k.id === eylem.kartId));
  const hedef = durum.sutunlar.find((s) => s.id === eylem.hedefSutunId);
  const kart = kaynak?.kartlar.find((k) => k.id === eylem.kartId);
  if (!kaynak || !hedef || !kart) return durum;

  const sutunlar = durum.sutunlar.map((s) => {
    if (s.id !== kaynak.id && s.id !== hedef.id) return s;
    const kartlar = [...s.kartlar]
      .sort((a, b) => a.sira - b.sira)
      .filter((k) => k.id !== kart.id);
    if (s.id === hedef.id) {
      const index = Math.max(0, Math.min(eylem.yeniSira, kartlar.length));
      kartlar.splice(index, 0, { ...kart, sutunId: hedef.id });
    }
    return { ...s, kartlar: kartlar.map((k, sira) => ({ ...k, sira })) };
  });
  return { ...durum, sutunlar };
}

interface PanoProviderProps {
  children: ReactNode;
  panoId: number;
}

export function PanoProvider({ children, panoId }: PanoProviderProps) {
  const { token } = useOturum();
  const [pano, dispatch] = useReducer(panoReducer, null);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState("");
  const istekNo = useRef(0);
  const tasimaKilidi = useRef(false);
  const panoRef = useRef<Pano | null>(null);
  panoRef.current = pano;

  const istekGecersizKil = useCallback(() => {
    ++istekNo.current;
    setYukleniyor(false);
  }, []);

  const guncelPanoGetir = useCallback(() => panoRef.current, []);

  const tasimaBaslat = useCallback(() => {
    if (tasimaKilidi.current) return false;
    tasimaKilidi.current = true;
    return true;
  }, []);

  const tasimaBitir = useCallback(() => {
    tasimaKilidi.current = false;
  }, []);

  const tasimaAktifMi = useCallback(() => tasimaKilidi.current, []);

  const arkaPlandaYenile = useCallback(async (signal?: AbortSignal) => {
    if (!token || tasimaKilidi.current) return;
    const no = ++istekNo.current;
    try {
      const sonuc = await panoGetir(panoId, { token, signal });
      if (no === istekNo.current && !signal?.aborted && !tasimaKilidi.current) {
        dispatch({ tur: "YUKLE", pano: sonuc });
        setHata("");
      }
    } catch {
      /* Sessiz arka plan güncellemesinde geçici ağ hataları ekranı bozmaz. */
    }
  }, [panoId, token]);

  const yenidenYukle = useCallback(async (signal?: AbortSignal) => {
    const no = ++istekNo.current;
    if (!token) {
      dispatch({ tur: "TEMIZLE" });
      setHata("");
      setYukleniyor(false);
      return;
    }
    setYukleniyor(true);
    setHata("");
    try {
      const sonuc = await panoGetir(panoId, { token, signal });
      if (no === istekNo.current && !signal?.aborted) {
        dispatch({ tur: "YUKLE", pano: sonuc });
      }
    } catch (error) {
      if (no === istekNo.current && !signal?.aborted) {
        if (panoRef.current?.id !== panoId) {
          dispatch({ tur: "TEMIZLE" });
        }
        setHata(error instanceof Error ? error.message : "Pano yüklenemedi.");
      }
    } finally {
      if (no === istekNo.current && !signal?.aborted) setYukleniyor(false);
    }
  }, [panoId, token]);

  useEffect(() => {
    const kontrol = new AbortController();
    void yenidenYukle(kontrol.signal);
    return () => {
      kontrol.abort();
      ++istekNo.current;
    };
  }, [yenidenYukle]);

  const value = useMemo(
    () => ({
      pano,
      yukleniyor,
      hata,
      dispatch,
      istekGecersizKil,
      guncelPanoGetir,
      tasimaBaslat,
      tasimaBitir,
      tasimaAktifMi,
      yenidenYukle,
      arkaPlandaYenile,
    }),
    [
      pano,
      yukleniyor,
      hata,
      istekGecersizKil,
      guncelPanoGetir,
      tasimaBaslat,
      tasimaBitir,
      tasimaAktifMi,
      yenidenYukle,
      arkaPlandaYenile,
    ],
  );
  return <PanoContext.Provider value={value}>{children}</PanoContext.Provider>;
}
