import type { Kart, KartGirdisi, KartTasiGirdisi, KartGuncelleGirdisi, AtananKart } from "../types.ts";
import { apiGet, apiPost, apiPatch, apiDelete } from "./istemci.ts";

type IstekSecenekleri = Parameters<typeof apiGet>[1];
export function kartOlustur(sutunId:number, kartGirdisi: KartGirdisi, secenekler?: IstekSecenekleri): Promise<Kart> {
    return apiPost<KartGirdisi, Kart>('/sutunlar/' + sutunId + '/kartlar', kartGirdisi, secenekler);
}
export function kartGuncelle(kartId: number, kartGuncelleGirdisi: KartGuncelleGirdisi, secenekler?: IstekSecenekleri): Promise<Kart> {
    return apiPatch<KartGuncelleGirdisi, Kart>('/kartlar/' + kartId, kartGuncelleGirdisi, secenekler);
}
export function kartSil(kartId: number, secenekler?: IstekSecenekleri): Promise<void> {
    return apiDelete(`/kartlar/${kartId}`, secenekler);
}
export function kartTasi(kartId: number, kartTasiGirdisi: KartTasiGirdisi, secenekler?: IstekSecenekleri): Promise<Kart> {
    return apiPatch<KartTasiGirdisi, Kart>('/kartlar/' + kartId + '/tasi', kartTasiGirdisi, secenekler);
}
export function atananKartlariGetir(secenekler?: IstekSecenekleri): Promise<AtananKart[]> {
  return apiGet<AtananKart[]>("/kartlar/bana-atananlar", secenekler);
}
