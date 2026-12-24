import type { Kullanici } from '../types.ts';

import { apiGet, apiPatch, apiPost, ApiHatasi,TABAN_URL} from './istemci.ts';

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
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    throw new ApiHatasi(response.status, detail, response.status === 401 ? 'Kullanıcı adı veya şifre hatalı.' : undefined);
  }
  const veri = (await response.json()) as { access_token: string; token_type: string };
  return { accessToken: veri.access_token, tokenType: veri.token_type };
}

export interface KullaniciKayitGirdisi {
  kullaniciAdi: string;
  eposta?: string | null;
  sirket?: string | null;
  gorev?: string | null;
  sifre: string;
}

export function profilGetir(token: string): Promise<Kullanici> {
  return apiGet<Kullanici>('/auth/me', { token });
}

export function profilGuncelle(girdi: Omit<KullaniciKayitGirdisi, 'sifre'>, token: string): Promise<Kullanici> {
  return apiPatch<typeof girdi, Kullanici>('/auth/me', girdi, { token });
}

export function kayitOl(girdi: KullaniciKayitGirdisi): Promise<Kullanici> {
  return apiPost<KullaniciKayitGirdisi, Kullanici>('/auth/kayit', {
    ...girdi,
    eposta: girdi.eposta?.trim() || null,
  });
}
