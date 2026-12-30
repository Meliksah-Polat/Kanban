export interface Kullanici {
  id: number;
  kullaniciAdi: string;
  gorunenAd?: string | null;
  eposta: string | null;
  sirket?: string | null;
  gorev?: string | null;
  rol: "kullanici" | "yonetici";
}
export interface KullaniciSayfasi {
  items: Kullanici[];
  toplam: number;
  sayfa: number;
  sayfaBoyutu: number;
}
export interface PanoKisa {
  id: number;
  ad: string;
  sahipId: number;
  olusturmaZamani: string;
}
export interface PanoUyesi {
  kullaniciId: number;
  kullaniciAdi: string;
  gorunenAd?: string | null;
  rol: string;
}
export interface UyeAdayi extends PanoUyesi {
  sirket: string | null;
  gorev: string | null;
}
export interface Kart {
  id: number;
  sutunId: number;
  baslik: string;
  aciklama: string | null;
  sira: number;
  atananId: number | null;
  herkeseAtandi: boolean;
  sonTarih: string | null;
  olusturanId: number;
}
export interface Sutun {
  id: number;
  panoId: number;
  ad: string;
  sira: number;
  kartlar: Kart[];
}
export interface Pano {
  id: number;
  ad: string;
  sahipId: number;
  olusturmaZamani: string;
  uyeler: PanoUyesi[];
  sutunlar: Sutun[];
}
export interface KartGirdisi {
  baslik: string;
  aciklama: string | null;
  atananId: number | null;
  herkeseAtandi: boolean;
  sonTarih: string | null;
}
export interface AtananKart extends Kart {
  panoId: number;
  panoAdi: string;
  sutunAdi: string;
}
export interface PanoOzet {
  id: number;
  ad: string;
  sahipId: number;
  sahipAdi: string;
  uyeler: PanoUyesi[];
  sutunSayisi: number;
  kartSayisi: number;
}
export interface PanoOzetSayfasi {
  items: PanoOzet[];
  toplam: number;
  sayfa: number;
  sayfaBoyutu: number;
}
export interface KartTasiGirdisi {
  hedefSutunId: number;
  yeniSira: number;
}

export interface SutunGuncelleGirdisi {
  ad?: string;
  sira?: number;
}

export type KartGuncelleGirdisi = Partial<KartGirdisi>;

export interface DenetimIziKaydi {
  id: number;
  panoId: number;
  kullaniciId: number | null;
  kullaniciAdi: string;
  eylem: string;
  aciklama: string;
  olusturmaZamani: string;
}

export interface DenetimIziSayfasi {
  items: DenetimIziKaydi[];
  toplam: number;
  sayfa: number;
  sayfaBoyutu: number;
}

export interface CanliPanoMesaji {
  tur: string;
  panoId?: number;
  eylem?: string;
  yapanId?: number;
  yapanAdi?: string;
  kartId?: number;
  sutunId?: number;
  cikarilanKullaniciId?: number;
}
