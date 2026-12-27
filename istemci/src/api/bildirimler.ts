import { apiGet, apiPatch } from "./istemci";

export interface Bildirim {
  id: number;
  panoId: number | null;
  sutunId?: number | null;
  kartId?: number | null;
  hedefBolum?: string | null;
  mesaj: string;
  okundu: boolean;
  olusturmaZamani: string;
}

export interface BildirimListesi {
  items: Bildirim[];
  okunmamisSayisi: number;
}

export function bildirimleriGetir(token: string, signal?: AbortSignal) {
  return apiGet<BildirimListesi>("/bildirimler", { token, signal });
}

export function bildirimOku(id: number, token: string) {
  return apiPatch<object, void>(`/bildirimler/${id}`, {}, { token });
}

export function tumBildirimleriOku(token: string) {
  return apiPatch<object, void>("/bildirimler/tumunu-oku", {}, { token });
}
