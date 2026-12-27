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

const ALAN_ETIKETLERI: Record<string, string> = {
  kullanici_adi: 'Kullanıcı adı',
  kullaniciAdi: 'Kullanıcı adı',
  gorunen_ad: 'Görünen ad',
  gorunenAd: 'Görünen ad',
  eposta: 'E-posta',
  sirket: 'Şirket',
  gorev: 'Görev',
  sifre: 'Şifre',
  username: 'Kullanıcı adı',
  password: 'Şifre',
  ad: 'Ad',
  baslik: 'Başlık',
  aciklama: 'Açıklama',
  son_tarih: 'Son tarih',
  sonTarih: 'Son tarih',
  hedef_sutun_id: 'Hedef sütun',
  hedefSutunId: 'Hedef sütun',
  yeni_sira: 'Sıra',
  yeniSira: 'Sıra',
  mesaj: 'Mesaj',
  dosya: 'Dosya',
};

function dogrulamaOgesiMetni(oge: unknown): string | undefined {
  if (typeof oge === 'string' && oge.trim()) return oge.trim();
  if (typeof oge !== 'object' || oge === null || !('msg' in oge)) return undefined;
  const hamMesaj = oge.msg;
  if (typeof hamMesaj !== 'string' || !hamMesaj.trim()) return undefined;
  const temizMesaj = hamMesaj.trim().replace(/^Value error,\s*/i, '');
  if ('loc' in oge && Array.isArray(oge.loc)) {
    const konum = oge.loc.filter(
      (parca): parca is string | number =>
        (typeof parca === 'string' && !['body', 'query', 'path', 'header'].includes(parca)) ||
        typeof parca === 'number',
    );
    const alan = konum.at(-1);
    if (alan !== undefined) {
      const etiket = typeof alan === 'string' ? (ALAN_ETIKETLERI[alan] ?? alan) : String(alan);
      return `${etiket}: ${temizMesaj}`;
    }
  }
  return temizMesaj;
}

function dogrulamaMesaji(detail: unknown): string | undefined {
  if (typeof detail === 'string' && detail.trim()) return detail.trim();
  if (Array.isArray(detail)) {
    const mesajlar = [...new Set(detail.map(dogrulamaOgesiMetni).filter((m): m is string => Boolean(m)))];
    return mesajlar.length ? mesajlar.join('; ') : undefined;
  }
  return undefined;
}

function sunucuMesaji(detail: unknown): string | undefined {
  const dogrudan = dogrulamaMesaji(detail);
  if (dogrudan) return dogrudan;
  if (typeof detail === 'object' && detail !== null && 'detail' in detail) {
    return dogrulamaMesaji(detail.detail);
  }
  return undefined;
}

type YetkisizIsleyici = (token: string | null) => void;
let yetkisizIsleyici: YetkisizIsleyici | null = null;

export function yetkisizIsleyiciKaydet(cb: YetkisizIsleyici): () => void {
  yetkisizIsleyici = cb;
  return () => {
    if (yetkisizIsleyici === cb) {
      yetkisizIsleyici = null;
    }
  };
}

export class ApiHatasi extends Error {
  status: number;
  detail: unknown;

  constructor(status: number, detail: unknown, mesaj?: string) {
    super(mesaj ?? sunucuMesaji(detail) ?? HTTP_HATA_MESAJLARI[status] ?? 'İşlem tamamlanamadı. Tekrar dene.');
    this.name = 'ApiHatasi';
    this.status = status;
    this.detail = detail;
  }
}

interface CevapSecenekleri {
  yetkisizYoksay?: boolean;
  kullanilanToken?: string | null;
  yetkisizMesaji?: string;
}

export async function cevabiIsle<T>(
  response: Response,
  { yetkisizYoksay = false, kullanilanToken = null, yetkisizMesaji }: CevapSecenekleri = {},
): Promise<T> {
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    if (response.status === 401 && !yetkisizYoksay && kullanilanToken) {
      yetkisizIsleyici?.(kullanilanToken);
    }
    if (response.status === 429) {
      const bekleSaniye = response.headers.get('Retry-After');
      const mesaj = bekleSaniye
        ? `Çok fazla deneme yaptınız, ${bekleSaniye} saniye sonra tekrar deneyin`
        : 'Çok fazla deneme yaptınız, biraz sonra tekrar deneyin';
      throw new ApiHatasi(response.status, detail, mesaj);
    }
    if (response.status === 401 && yetkisizMesaji) {
      throw new ApiHatasi(response.status, detail, yetkisizMesaji);
    }
    throw new ApiHatasi(response.status, detail);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export interface IstekSecenekleri {
  signal?: AbortSignal;
  token?: string | null;
  yetkisizYoksay?: boolean;
}

function yetkiBasligi(token?: string | null): Record<string, string> {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function apiGet<T>(
  yol: string,
  { signal, token, yetkisizYoksay }: IstekSecenekleri = {},
): Promise<T> {
  const response = await fetch(`${TABAN_URL}${yol}`, {
    signal,
    headers: yetkiBasligi(token),
  });
  return cevabiIsle<T>(response, { yetkisizYoksay, kullanilanToken: token });
}

export async function apiPost<TIn, TOut>(
  yol: string,
  govde: TIn,
  { signal, token, yetkisizYoksay }: IstekSecenekleri = {},
): Promise<TOut> {
  const response = await fetch(`${TABAN_URL}${yol}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...yetkiBasligi(token) },
    body: JSON.stringify(govde),
    signal,
  });
  return cevabiIsle<TOut>(response, { yetkisizYoksay, kullanilanToken: token });
}

export async function apiForm<T>(
  yol: string,
  govde: FormData,
  token: string | null,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(`${TABAN_URL}${yol}`, {
    method: 'POST',
    headers: yetkiBasligi(token),
    body: govde,
    signal,
  });
  return cevabiIsle<T>(response, { kullanilanToken: token });
}

export async function apiBlob(yol: string, token: string | null, signal?: AbortSignal): Promise<Blob> {
  const response = await fetch(`${TABAN_URL}${yol}`, { headers: yetkiBasligi(token), signal });
  if (!response.ok) await cevabiIsle<never>(response, { kullanilanToken: token });
  return response.blob();
}

export async function apiPatch<TIn, TOut>(
  yol: string,
  govde: TIn,
  { signal, token, yetkisizYoksay }: IstekSecenekleri = {},
): Promise<TOut> {
  const response = await fetch(`${TABAN_URL}${yol}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...yetkiBasligi(token) },
    body: JSON.stringify(govde),
    signal,
  });
  return cevabiIsle<TOut>(response, { yetkisizYoksay, kullanilanToken: token });
}

export async function apiDelete(
  yol: string,
  { signal, token, yetkisizYoksay }: IstekSecenekleri = {},
): Promise<void> {
  const response = await fetch(`${TABAN_URL}${yol}`, {
    method: 'DELETE',
    signal,
    headers: yetkiBasligi(token),
  });
  await cevabiIsle<void>(response, { yetkisizYoksay, kullanilanToken: token });
}
