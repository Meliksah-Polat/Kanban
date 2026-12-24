import type { Sutun, SutunGuncelleGirdisi } from "../types"; 
import { apiGet, apiPost, apiPatch, apiDelete } from "./istemci.ts";

type IstekSecenekleri = Parameters<typeof apiGet>[1];

export function sutunOlustur(panoId: number, ad: string, secenekler?: IstekSecenekleri): Promise<Sutun> {
  return apiPost<{ ad: string }, Sutun>(`/panolar/${panoId}/sutunlar`, { ad }, secenekler);
}
export function sutunGuncelle(sutunId: number, sutunGuncelleGirdisi: SutunGuncelleGirdisi, secenekler?: IstekSecenekleri): Promise<Sutun> {
  return apiPatch<SutunGuncelleGirdisi, Sutun>(`/sutunlar/${sutunId}`, sutunGuncelleGirdisi, secenekler);
}
export function sutunSil(sutunId: number, secenekler?: IstekSecenekleri): Promise<void> {
  return apiDelete(`/sutunlar/${sutunId}`, secenekler);
}