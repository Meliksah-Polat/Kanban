import { kartOlustur, kartGuncelle, kartSil, kartTasi } from "../api/kartlar";
import { AuthContext } from "../context/AuthContext";
import type { KartGirdisi, KartGuncelleGirdisi, KartTasiGirdisi } from "../types";
import { usePano } from "./usePano";
import { useContext } from "react";

export function useKartlar() {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error("useKartlar, AuthProvider içinde kullanılmalıdır.");
  const { token } = auth;
  
  const { pano, dispatch, tasimaKilidi } = usePano();

  async function ekle(sutunId: number, girdi: KartGirdisi) {
    const kart = await kartOlustur(sutunId, girdi, { token });
    dispatch({ tur: "KART_EKLE", kart });
    return kart;
  }

  async function guncelle(kartId: number, girdi: KartGuncelleGirdisi) {
    const kart = await kartGuncelle(kartId, girdi, { token });
    dispatch({ tur: "KART_GUNCELLE", kart });
    return kart;
  }

  async function sil(kartId: number) {
    await kartSil(kartId, { token });
    dispatch({ tur: "KART_SIL", kartId });
  }

  async function tasi(kartId: number, girdi: KartTasiGirdisi) {
    if (tasimaKilidi.current) throw new Error("Önceki kart taşıma işlemi henüz tamamlanmadı.");
    const kaynak = pano?.sutunlar.find((sutun) => sutun.kartlar.some((kart) => kart.id === kartId));
    const kaynakSirasi = kaynak?.kartlar.findIndex((kart) => kart.id === kartId) ?? -1;
    const hedefVar = pano?.sutunlar.some((sutun) => sutun.id === girdi.hedefSutunId);
    if (!kaynak || kaynakSirasi < 0 || !hedefVar) throw new Error("Kart veya hedef sütun bulunamadı.");

    tasimaKilidi.current = true;
    dispatch({
      tur: "KART_TASI",
      kartId,
      hedefSutunId: girdi.hedefSutunId,
      yeniSira: girdi.yeniSira,
    });
    try {
      const kart = await kartTasi(kartId, girdi, { token });
      if (kart.sutunId !== girdi.hedefSutunId || kart.sira !== girdi.yeniSira) {
        dispatch({ tur: "KART_TASI", kartId, hedefSutunId: kart.sutunId, yeniSira: kart.sira });
      }
      return kart;
    } catch (error) {
      // Yalnızca taşıma işlemini geri al, diğer kart değişikliklerini koru.
      dispatch({ tur: "KART_TASI", kartId, hedefSutunId: kaynak.id, yeniSira: kaynakSirasi });
      const neden = error instanceof Error ? ` ${error.message}` : "";
      throw new Error(`Kart taşınamadı ve eski yerine döndürüldü.${neden}`);
    } finally {
      tasimaKilidi.current = false;
    }
  }

  return { pano, ekle, guncelle, sil, tasi };
}
