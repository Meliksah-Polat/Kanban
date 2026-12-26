import { sutunOlustur, sutunGuncelle, sutunSil } from "../api/sutunlar";
import { useContext } from "react";
import { AuthContext } from "../context/AuthContext";
import type { SutunGuncelleGirdisi } from "../types";
import { usePano } from "./usePano";

export function useSutunlar() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useSutunlar, AuthProvider içinde kullanılmalıdır.");
  const { token } = auth;
  const { pano, yenidenYukle } = usePano();

  async function ekle(ad: string) {
    if (!pano) throw new Error("Pano yüklenmedi.");
    const sutun = await sutunOlustur(pano.id, ad, { token });
    await yenidenYukle();
    return sutun;
  }

  async function guncelle(sutunId: number, girdi: SutunGuncelleGirdisi) {
    const sutun = await sutunGuncelle(sutunId, girdi, { token });
    await yenidenYukle();
    return sutun;
  }

  async function sil(sutunId: number) {
    await sutunSil(sutunId, { token });
    await yenidenYukle();
  }

  return { sutunlar: pano?.sutunlar ?? [], ekle, guncelle, sil };
}
