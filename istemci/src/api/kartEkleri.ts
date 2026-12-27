import { apiBlob, apiDelete, apiForm, apiGet } from "./istemci";

export interface KartEki {
  id: number;
  kullaniciId: number | null;
  dosyaAdi: string;
  icerikTuru: string;
  boyut: number;
  yazarAdi: string;
  olusturmaZamani: string;
}

interface EkListesi { items: KartEki[]; oncekiCursor: number | null }

export function ekleriGetir(kartId: number, token: string | null, once?: number, signal?: AbortSignal) {
  return apiGet<EkListesi>(`/kartlar/${kartId}/ekler${once ? `?once=${once}` : ""}`, { token, signal });
}

export function ekYukle(kartId: number, dosya: File, token: string | null, signal?: AbortSignal) {
  const govde = new FormData();
  govde.append("dosya", dosya);
  return apiForm<KartEki>(`/kartlar/${kartId}/ekler`, govde, token, signal);
}

export function ekiGetir(kartId: number, ekId: number, token: string | null, signal?: AbortSignal) {
  return apiBlob(`/kartlar/${kartId}/ekler/${ekId}`, token, signal);
}

export function ekiSil(kartId: number, ekId: number, token: string | null) {
  return apiDelete(`/kartlar/${kartId}/ekler/${ekId}`, { token });
}
