import { useCallback, useEffect, useRef, useState } from "react";
import { AuthContext } from "../context/AuthContext";
import { panoOlustur, panoSil, panoGuncelle, panolariGetir } from "../api/panolar";
import type { PanoKisa } from "../types";
import { useContext } from "react";

export function usePanolar() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("usePanolar, AuthProvider içinde kullanılmalıdır.");
  const { token } = auth;

  const [panolar, setPanolar] = useState<PanoKisa[]>([]);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState("");
  const istekNo = useRef(0);

  const yukle = useCallback(async (signal?: AbortSignal) => {
    const no = ++istekNo.current;
    if (!token) {
      setPanolar([]);
      setHata("");
      setYukleniyor(false);
      return;
    }
    setYukleniyor(true);
    setHata("");
    try {
      const sonuc = await panolariGetir({ token, signal });
      if (no === istekNo.current && !signal?.aborted) setPanolar(sonuc);
    } catch (error) {
      if (no === istekNo.current && !signal?.aborted) {
        setHata(error instanceof Error ? error.message : "Panolar yüklenemedi.");
      }
    } finally {
      if (no === istekNo.current && !signal?.aborted) setYukleniyor(false);
    }
  }, [token]);

  useEffect(() => {
    const kontrol = new AbortController();
    void yukle(kontrol.signal);
    return () => { kontrol.abort(); ++istekNo.current; };
  }, [yukle]);

  async function ekle(ad: string) {
    const pano = await panoOlustur(ad, { token });
    ++istekNo.current;
    setYukleniyor(false);
    setPanolar((onceki) => [pano, ...onceki.filter((p) => p.id !== pano.id)]);
    return pano;
  }

  async function guncelle(panoId: number, ad: string) {
    const pano = await panoGuncelle(panoId, ad, { token });
    ++istekNo.current;
    setYukleniyor(false);
    setPanolar((onceki) => onceki.map((p) => p.id === panoId ? pano : p));
    return pano;
  }

  async function sil(panoId: number) {
    await panoSil(panoId, { token });
    ++istekNo.current;
    setYukleniyor(false);
    setPanolar((onceki) => onceki.filter((p) => p.id !== panoId));
  }

  return { panolar, yukleniyor, hata, yukle, ekle, guncelle, sil };
}
