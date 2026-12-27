import type { Kullanici } from '../types.ts';

import { apiGet, apiPatch, apiPost, cevabiIsle, TABAN_URL } from './istemci.ts';

export interface TokenCevabi {
  accessToken: string;
  tokenType: string;
}

export async function girisYap(
  kullaniciAdi: string,
  sifre: string,
): Promise<TokenCevabi> {
  const govde = new URLSearchParams({ username: kullaniciAdi, password: sifre });
  const response = await fetch(`${TABAN_URL}/auth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: govde,
  });
  const veri = await cevabiIsle<{ access_token: string; token_type: string }>(response, {
    yetkisizYoksay: true,
    yetkisizMesaji: 'Kullanıcı adı veya şifre hatalı.',
  });
  return { accessToken: veri.access_token, tokenType: veri.token_type };
}

export interface KullaniciKayitGirdisi {
  kullaniciAdi: string;
  gorunenAd?: string | null;
  eposta?: string | null;
  sirket?: string | null;
  gorev?: string | null;
  sifre: string;
}

export function profilGetir(token: string): Promise<Kullanici> {
  return apiGet<Kullanici>('/auth/me', { token });
}

export function profilGuncelle(girdi: Omit<KullaniciKayitGirdisi, 'sifre' | 'kullaniciAdi'>, token: string): Promise<Kullanici> {
  return apiPatch<typeof girdi, Kullanici>('/auth/me', girdi, { token });
}

export function kayitOl(girdi: KullaniciKayitGirdisi): Promise<Kullanici> {
  return apiPost<KullaniciKayitGirdisi, Kullanici>('/auth/kayit', {
    ...girdi,
    eposta: girdi.eposta?.trim() || null,
  });
}
