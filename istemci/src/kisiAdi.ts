export function kisiAdi(kisi: { kullaniciAdi: string; gorunenAd?: string | null }): string {
  return kisi.gorunenAd?.trim() || kisi.kullaniciAdi;
}
