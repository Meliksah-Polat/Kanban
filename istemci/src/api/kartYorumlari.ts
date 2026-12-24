import { apiGet, apiPost } from "./istemci";

export interface KartYorumu {
  id: number;
  kartId: number;
  yazarAdi: string;
  mesaj: string;
  olusturmaZamani: string;
}

interface YorumListesi {
  items: KartYorumu[];
  oncekiCursor: number | null;
}

export function yorumlariGetir(kartId: number, token: string | null, once?: number, signal?: AbortSignal) {
  const sorgu = once ? `?once=${once}` : "";
  return apiGet<YorumListesi>(`/kartlar/${kartId}/yorumlar${sorgu}`, { token, signal });
}

export function yorumEkle(kartId: number, mesaj: string, token: string | null) {
  return apiPost<{ mesaj: string }, KartYorumu>(`/kartlar/${kartId}/yorumlar`, { mesaj }, { token });
}
