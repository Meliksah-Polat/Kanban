import type { PanoOzetSayfasi } from "../types.ts";
import { apiGet } from "./istemci.ts";

type IstekSecenekleri = Parameters<typeof apiGet>[1];

export function panoOzetleriniGetir(
  sayfa = 1,
  sayfaBoyutu = 20,
  secenekler?: IstekSecenekleri
): Promise<PanoOzetSayfasi> {
  const sorgu = new URLSearchParams({
    sayfa: String(sayfa),
    sayfa_boyutu: String(sayfaBoyutu),
  });

  return apiGet<PanoOzetSayfasi>(
    `/yonetim/panolar?${sorgu}`,
    secenekler
  );
}