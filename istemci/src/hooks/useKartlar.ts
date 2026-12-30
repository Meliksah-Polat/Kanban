import { kartOlustur, kartGuncelle, kartSil, kartTasi } from "../api/kartlar";
import { useOturum } from "./useoturum";
import type { KartGirdisi, KartGuncelleGirdisi, KartTasiGirdisi } from "../types";
import { usePano } from "./usePano";

export function useKartlar() {
  const { token } = useOturum();
  const { pano, dispatch, istekGecersizKil, guncelPanoGetir, tasimaBaslat, tasimaBitir } = usePano();

  async function ekle(sutunId: number, girdi: KartGirdisi) {
    const kart = await kartOlustur(sutunId, girdi, { token });
    istekGecersizKil();
    dispatch({ tur: "KART_EKLE", kart });
    return kart;
  }

  async function guncelle(kartId: number, girdi: KartGuncelleGirdisi) {
    const kart = await kartGuncelle(kartId, girdi, { token });
    istekGecersizKil();
    dispatch({ tur: "KART_GUNCELLE", kart });
    return kart;
  }

  async function sil(kartId: number) {
    await kartSil(kartId, { token });
    istekGecersizKil();
    dispatch({ tur: "KART_SIL", kartId });
  }

  async function tasi(kartId: number, girdi: KartTasiGirdisi) {
    const onceki = guncelPanoGetir() ?? pano;
    const kaynak = onceki?.sutunlar.find((sutun) => sutun.kartlar.some((kart) => kart.id === kartId));
    const siraliKaynakKartlar = kaynak ? [...kaynak.kartlar].sort((a, b) => a.sira - b.sira) : [];
    const kaynakSirasi = siraliKaynakKartlar.findIndex((kart) => kart.id === kartId);
    const hedefSutun = onceki?.sutunlar.find((sutun) => sutun.id === girdi.hedefSutunId);
    if (!onceki || !kaynak || kaynakSirasi < 0 || !hedefSutun) {
      throw new Error("Kart veya hedef sütun bulunamadı.");
    }
    const maksSira = kaynak.id === hedefSutun.id
      ? Math.max(0, siraliKaynakKartlar.length - 1)
      : hedefSutun.kartlar.length;
    const normalizeYeniSira = Math.max(0, Math.min(girdi.yeniSira, maksSira));
    if (kaynak.id === hedefSutun.id && kaynakSirasi === normalizeYeniSira) {
      return siraliKaynakKartlar[kaynakSirasi];
    }
    if (!tasimaBaslat()) throw new Error("Önceki kart taşıma işlemi henüz tamamlanmadı.");

    istekGecersizKil();
    dispatch({
      tur: "KART_TASI",
      kartId,
      hedefSutunId: girdi.hedefSutunId,
      yeniSira: normalizeYeniSira,
    });
    try {
      const kart = await kartTasi(kartId, { hedefSutunId: girdi.hedefSutunId, yeniSira: normalizeYeniSira }, { token });
      istekGecersizKil();
      if (kart.sutunId !== girdi.hedefSutunId || kart.sira !== normalizeYeniSira) {
        dispatch({ tur: "KART_TASI", kartId, hedefSutunId: kart.sutunId, yeniSira: kart.sira });
      }
      return kart;
    } catch (error) {
      istekGecersizKil();
      dispatch({ tur: "YUKLE", pano: onceki });
      const neden = error instanceof Error ? ` ${error.message}` : "";
      throw new Error(`Kart taşınamadı ve eski yerine döndürüldü.${neden}`);
    } finally {
      tasimaBitir();
    }
  }

  return { pano, ekle, guncelle, sil, tasi };
}
