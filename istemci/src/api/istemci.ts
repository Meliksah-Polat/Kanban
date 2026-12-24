export const TABAN_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000';

// Kullanıcıya gösterilen HTTP hata mesajlarını buradan düzenleyebilirsin.
export const HTTP_HATA_MESAJLARI: Record<number, string> = {
  400: 'İstek geçersiz. Bilgilerini kontrol et.',
  401: 'Oturum açman gerekiyor.',
  403: 'Bu işlemi yapma iznin yok.',
  404: 'Aradığın kayıt bulunamadı.',
  405: 'Bu işlem desteklenmiyor.',
  406: 'İstenen yanıt biçimi desteklenmiyor.',
  407: 'Bağlantı için aracı sunucuda oturum açılmalı.',
  408: 'İstek zaman aşımına uğradı.',
  409: 'İşlem mevcut kayıtla çakışıyor.',
  410: 'Bu kayıt artık mevcut değil.',
  411: 'İstek uzunluğu belirtilmeli.',
  412: 'İşlem için gerekli koşullar sağlanmadı.',
  413: 'Gönderdiğin dosya veya veri çok büyük.',
  415: 'Gönderilen veri biçimi desteklenmiyor.',
  418: 'Bu istek işlenemiyor.',
  422: 'Bilgiler doğrulanamadı. Alanları kontrol et.',
  423: 'Bu kayıt kilitli.',
  424: 'Bağlı işlem tamamlanamadı.',
  425: 'İstek henüz işlenemiyor. Tekrar dene.',
  428: 'İşlem için ek bir koşul gerekiyor.',
  429: 'Çok fazla istek gönderdin. Biraz sonra tekrar dene.',
  451: 'Bu içeriğe erişilemiyor.',
  500: 'Sunucuda bir hata oluştu. Tekrar dene.',
  502: 'Sunucudan geçerli yanıt alınamadı.',
  503: 'Hizmet şu anda kullanılamıyor. Biraz sonra tekrar dene.',
  504: 'Sunucu yanıt vermek için çok bekledi.',
  
};

function sunucuMesaji(detail: unknown): string | undefined {
  if (typeof detail === 'string' && detail.trim()) return detail;
  if (typeof detail === 'object' && detail !== null && 'detail' in detail) {
    const mesaj = detail.detail;
    if (typeof mesaj === 'string' && mesaj.trim()) return mesaj;
  }
  return undefined;
}

export class ApiHatasi extends Error {
  status: number;
  detail: unknown;

  constructor(status: number, detail: unknown, mesaj?: string) {
    super(mesaj ?? HTTP_HATA_MESAJLARI[status] ?? sunucuMesaji(detail) ?? 'İşlem tamamlanamadı. Tekrar dene.');
    this.name = 'ApiHatasi';
    this.status = status;
    this.detail = detail;
  }
}

async function cevabiIsle<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    if (response.status === 429) {
      const bekleSaniye = response.headers.get('Retry-After');
      const mesaj = bekleSaniye
        ? `Çok fazla deneme yaptınız, ${bekleSaniye} saniye sonra tekrar deneyin`
        : 'Çok fazla deneme yaptınız, biraz sonra tekrar deneyin';
      throw new ApiHatasi(response.status, detail, mesaj);
    }
    throw new ApiHatasi(response.status, detail);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

interface IstekSecenekleri {
  signal?: AbortSignal;
  token?: string | null;
}

function yetkiBasligi(token?: string | null): Record<string, string> {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function apiGet<T>(
  yol: string,
  { signal, token }: IstekSecenekleri = {},
): Promise<T> {
  const response = await fetch(`${TABAN_URL}${yol}`, {
    signal,
    headers: yetkiBasligi(token),
  });
  return cevabiIsle<T>(response);
}

export async function apiPost<TIn, TOut>(
  yol: string,
  govde: TIn,
  { signal, token }: IstekSecenekleri = {},
): Promise<TOut> {
  const response = await fetch(`${TABAN_URL}${yol}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...yetkiBasligi(token) },
    body: JSON.stringify(govde),
    signal,
  });
  return cevabiIsle<TOut>(response);
}

export async function apiForm<T>(yol: string, govde: FormData, token: string | null): Promise<T> {
  const response = await fetch(`${TABAN_URL}${yol}`, {
    method: 'POST', headers: yetkiBasligi(token), body: govde,
  });
  return cevabiIsle<T>(response);
}

export async function apiBlob(yol: string, token: string | null, signal?: AbortSignal): Promise<Blob> {
  const response = await fetch(`${TABAN_URL}${yol}`, { headers: yetkiBasligi(token), signal });
  if (!response.ok) await cevabiIsle<never>(response);
  return response.blob();
}

export async function apiPatch<TIn, TOut>(
  yol: string,
  govde: TIn,
  { signal, token }: IstekSecenekleri = {},
): Promise<TOut> {
  const response = await fetch(`${TABAN_URL}${yol}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...yetkiBasligi(token) },
    body: JSON.stringify(govde),
    signal,
  });
  return cevabiIsle<TOut>(response);
}

export async function apiDelete(
  yol: string,
  { signal, token }: IstekSecenekleri = {},
): Promise<void> {
  const response = await fetch(`${TABAN_URL}${yol}`, {
    method: 'DELETE',
    signal,
    headers: yetkiBasligi(token),
  });
  await cevabiIsle<void>(response);
}
