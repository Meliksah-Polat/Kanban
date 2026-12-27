import type { PanoKisa, Pano, PanoUyesi, UyeAdayi, DenetimIziSayfasi } from "../types.ts";
import { apiGet, apiPost, apiPatch, apiDelete } from "./istemci.ts";

type IstekSecenekleri = Parameters<typeof apiGet>[1];
type PanoAdi = { ad: string };

export function panolariGetir(secenekler?: IstekSecenekleri): Promise<PanoKisa[]> {
  return apiGet<PanoKisa[]>("/panolar", secenekler);
}

export function panoGetir(panoId: number, secenekler?: IstekSecenekleri): Promise<Pano> {
  return apiGet<Pano>(`/panolar/${panoId}`, secenekler);
}

export function panoDenetimIziGetir(
  panoId: number,
  sayfa = 1,
  limit = 30,
  secenekler?: IstekSecenekleri,
): Promise<DenetimIziSayfasi> {
  const params = new URLSearchParams({ sayfa: String(sayfa), limit: String(limit) });
  return apiGet<DenetimIziSayfasi>(`/panolar/${panoId}/denetim-izi?${params.toString()}`, secenekler);
}

export function uyeAdaylariniGetir(panoId: number, secenekler?: IstekSecenekleri): Promise<UyeAdayi[]> {
  return apiGet<UyeAdayi[]>(`/panolar/${panoId}/uye-adaylari`, secenekler);
}

export function panoOlustur(ad: string, secenekler?: IstekSecenekleri): Promise<PanoKisa> {
  return apiPost<PanoAdi, PanoKisa>("/panolar", { ad }, secenekler);
}

export function panoGuncelle(panoId: number, ad: string, secenekler?: IstekSecenekleri): Promise<PanoKisa> {
  return apiPatch<PanoAdi, PanoKisa>(`/panolar/${panoId}`, { ad }, secenekler);
}

export function panoSil(panoId: number, secenekler?: IstekSecenekleri): Promise<void> {
  return apiDelete(`/panolar/${panoId}`, secenekler);
}

export function panoUyesiEkle(panoId: number, kullaniciAdi: string, secenekler?: IstekSecenekleri): Promise<PanoUyesi> {
  return apiPost<{ kullaniciAdi: string }, PanoUyesi>(`/panolar/${panoId}/uyeler`, { kullaniciAdi }, secenekler);
}

export function panoUyesiSil(panoId: number, kullaniciId: number, secenekler?: IstekSecenekleri): Promise<void> {
  return apiDelete(`/panolar/${panoId}/uyeler/${kullaniciId}`, secenekler);
}
