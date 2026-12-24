import type { KullaniciSayfasi, Pano, PanoOzetSayfasi } from "../types.ts";
import { apiDelete, apiGet } from "./istemci.ts";

type IstekSecenekleri = Parameters<typeof apiGet>[1];

export function yoneticiPanoGetir(id: number, secenekler?: IstekSecenekleri): Promise<Pano> {
  return apiGet<Pano>(`/yonetim/panolar/${id}`, secenekler);
}

export function kullanicilariGetir(sayfa: number, arama: string, sirket: string, secenekler?: IstekSecenekleri): Promise<KullaniciSayfasi> {
  const sorgu = new URLSearchParams({ sayfa: String(sayfa), sayfa_boyutu: "20", arama, sirket });
  return apiGet<KullaniciSayfasi>(`/yonetim/kullanicilar?${sorgu}`, secenekler);
}

export function kullaniciSil(id: number, secenekler?: IstekSecenekleri): Promise<void> {
  return apiDelete(`/yonetim/kullanicilar/${id}`, secenekler);
}

export function panoOzetleriniGetir(
  sayfa = 1,
  sayfaBoyutu = 20,
  secenekler?: IstekSecenekleri,
  sirket = "",
  ortakSirket = ""
): Promise<PanoOzetSayfasi> {
  const sorgu = new URLSearchParams({
    sayfa: String(sayfa),
    sayfa_boyutu: String(sayfaBoyutu),
    sirket,
    ortak_sirket: ortakSirket,
  });

  return apiGet<PanoOzetSayfasi>(
    `/yonetim/panolar?${sorgu}`,
    secenekler
  );
}
