import re
import unicodedata
from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

EPOSTA_DESENI = re.compile(r"^[^\s@]+@(?:[^\s@.]+\.)+[^\s@.]{2,}$")
KULLANICI_ADI_YASAK_KARAKTER = re.compile(r"[\s]")


def to_camel(value: str) -> str:
    first, *rest = value.split("_")
    return first + "".join(part.capitalize() for part in rest)


def _yasak_karakter_var_mi(metin: str, satir_sonu_izinli: bool = False) -> bool:
    for karakter in metin:
        kod = ord(karakter)
        if unicodedata.category(karakter) == "Cf":
            return True
        if satir_sonu_izinli and karakter in ("\n", "\r", "\t"):
            continue
        if kod < 32 or kod == 127:
            return True
    return False


def _temizle_zorunlu_metin(deger: str, min_uzunluk: int = 1, satir_sonu_izinli: bool = False) -> str:
    if _yasak_karakter_var_mi(deger, satir_sonu_izinli=satir_sonu_izinli):
        raise ValueError("Metin geçersiz kontrol veya biçim karakteri içeremez.")
    temiz = deger.strip()
    if len(temiz) < min_uzunluk:
        raise ValueError(f"En az {min_uzunluk} karakter girilmelidir.")
    return temiz


def _temizle_opsiyonel_metin(deger: str | None, satir_sonu_izinli: bool = False) -> str | None:
    if deger is None:
        return None
    if _yasak_karakter_var_mi(deger, satir_sonu_izinli=satir_sonu_izinli):
        raise ValueError("Metin geçersiz kontrol veya biçim karakteri içeremez.")
    return deger.strip() or None


def _eposta_dogrula(deger: str | None) -> str | None:
    temiz = _temizle_opsiyonel_metin(deger)
    if temiz is None:
        return None
    if len(temiz) > 254 or ".." in temiz or not EPOSTA_DESENI.fullmatch(temiz):
        raise ValueError("Geçerli bir e-posta adresi girin.")
    yerel, _alan = temiz.split("@", 1)
    if not yerel or len(yerel) > 64:
        raise ValueError("Geçerli bir e-posta adresi girin.")
    return temiz


def _kullanici_adi_dogrula(deger: str) -> str:
    temiz = _temizle_zorunlu_metin(deger, min_uzunluk=3)
    if KULLANICI_ADI_YASAK_KARAKTER.search(temiz):
        raise ValueError("Kullanıcı adı boşluk içeremez.")
    return temiz


class TabanModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        from_attributes=True,
    )


class KayitIstek(TabanModel):
    kullanici_adi: str = Field(min_length=3, max_length=40)
    gorunen_ad: str | None = Field(default=None, max_length=40)
    eposta: str | None = Field(default=None, max_length=254)
    sirket: str | None = Field(default=None, max_length=120)
    gorev: str | None = Field(default=None, max_length=120)
    sifre: str = Field(min_length=8, max_length=72)

    @field_validator("kullanici_adi")
    @classmethod
    def kullanici_adi_kontrol(cls, deger: str) -> str:
        return _kullanici_adi_dogrula(deger)

    @field_validator("gorunen_ad", "sirket", "gorev")
    @classmethod
    def profil_metni_kontrol(cls, deger: str | None) -> str | None:
        return _temizle_opsiyonel_metin(deger)

    @field_validator("eposta")
    @classmethod
    def eposta_kontrol(cls, deger: str | None) -> str | None:
        return _eposta_dogrula(deger)

    @field_validator("sifre")
    @classmethod
    def sifre_bayt_siniri(cls, deger: str) -> str:
        if len(deger.encode("utf-8")) > 72:
            raise ValueError("Şifre UTF-8 kodlamasında en fazla 72 bayt olabilir.")
        return deger


class KullaniciCevap(TabanModel):
    id: int
    kullanici_adi: str
    gorunen_ad: str | None = None
    eposta: str | None = None
    sirket: str | None = None
    gorev: str | None = None
    rol: str


class KullaniciGuncelleIstek(TabanModel):
    gorunen_ad: str | None = Field(default=None, max_length=40)
    eposta: str | None = Field(default=None, max_length=254)
    sirket: str | None = Field(default=None, max_length=120)
    gorev: str | None = Field(default=None, max_length=120)

    @field_validator("gorunen_ad", "sirket", "gorev")
    @classmethod
    def profil_metni_kontrol(cls, deger: str | None) -> str | None:
        return _temizle_opsiyonel_metin(deger)

    @field_validator("eposta")
    @classmethod
    def eposta_kontrol(cls, deger: str | None) -> str | None:
        return _eposta_dogrula(deger)


class KullaniciSayfasi(TabanModel):
    items: list[KullaniciCevap]
    toplam: int
    sayfa: int
    sayfa_boyutu: int


class TokenCevap(BaseModel):
    access_token: str
    token_type: str = "bearer"


class PanoOlusturIstek(TabanModel):
    ad: str = Field(min_length=1, max_length=120)

    @field_validator("ad")
    @classmethod
    def ad_kontrol(cls, deger: str) -> str:
        return _temizle_zorunlu_metin(deger)


class PanoGuncelleIstek(TabanModel):
    ad: str = Field(min_length=1, max_length=120)

    @field_validator("ad")
    @classmethod
    def ad_kontrol(cls, deger: str) -> str:
        return _temizle_zorunlu_metin(deger)


class PanoKisaCevap(TabanModel):
    id: int
    ad: str
    sahip_id: int
    olusturma_zamani: datetime


class UyeCevap(TabanModel):
    kullanici_id: int
    kullanici_adi: str
    gorunen_ad: str | None = None
    rol: str


class UyeAdayCevap(UyeCevap):
    sirket: str | None = None
    gorev: str | None = None


class UyeEkleIstek(TabanModel):
    kullanici_adi: str = Field(min_length=3, max_length=40)

    @field_validator("kullanici_adi")
    @classmethod
    def kullanici_adi_kontrol(cls, deger: str) -> str:
        return _kullanici_adi_dogrula(deger)


class SutunOlusturIstek(TabanModel):
    ad: str = Field(min_length=1, max_length=80)

    @field_validator("ad")
    @classmethod
    def ad_kontrol(cls, deger: str) -> str:
        return _temizle_zorunlu_metin(deger)


class SutunGuncelleIstek(TabanModel):
    ad: str | None = Field(default=None, min_length=1, max_length=80)
    sira: int | None = Field(default=None, ge=0, le=100_000)

    @field_validator("ad")
    @classmethod
    def ad_kontrol(cls, deger: str | None) -> str | None:
        if deger is None:
            return None
        return _temizle_zorunlu_metin(deger)


class KartOlusturIstek(TabanModel):
    baslik: str = Field(min_length=1, max_length=200)
    aciklama: str | None = Field(default=None, max_length=10_000)
    atanan_id: int | None = Field(default=None, ge=1)
    herkese_atandi: bool = False
    son_tarih: date | None = None

    @field_validator("baslik")
    @classmethod
    def baslik_kontrol(cls, deger: str) -> str:
        return _temizle_zorunlu_metin(deger)

    @field_validator("aciklama")
    @classmethod
    def aciklama_kontrol(cls, deger: str | None) -> str | None:
        return _temizle_opsiyonel_metin(deger, satir_sonu_izinli=True)

    @model_validator(mode="after")
    def tekil_atama_kontrol(self):
        if self.herkese_atandi and self.atanan_id is not None:
            raise ValueError("Kart ya herkese ya da bir kişiye atanabilir.")
        return self


class KartGuncelleIstek(TabanModel):
    baslik: str | None = Field(default=None, min_length=1, max_length=200)
    aciklama: str | None = Field(default=None, max_length=10_000)
    atanan_id: int | None = Field(default=None, ge=1)
    herkese_atandi: bool | None = None
    son_tarih: date | None = None

    @field_validator("baslik")
    @classmethod
    def baslik_kontrol(cls, deger: str | None) -> str | None:
        if deger is None:
            return None
        return _temizle_zorunlu_metin(deger)

    @field_validator("aciklama")
    @classmethod
    def aciklama_kontrol(cls, deger: str | None) -> str | None:
        return _temizle_opsiyonel_metin(deger, satir_sonu_izinli=True)

    @model_validator(mode="after")
    def tekil_atama_kontrol(self):
        if self.herkese_atandi and self.atanan_id is not None:
            raise ValueError("Kart ya herkese ya da bir kişiye atanabilir.")
        return self


class KartTasiIstek(TabanModel):
    hedef_sutun_id: int = Field(ge=1)
    yeni_sira: int = Field(ge=0, le=100_000)


class KartYorumIstek(TabanModel):
    mesaj: str = Field(min_length=1, max_length=2000)

    @field_validator("mesaj")
    @classmethod
    def mesaj_kontrol(cls, deger: str) -> str:
        return _temizle_zorunlu_metin(deger, satir_sonu_izinli=True)


class KartYorumCevap(TabanModel):
    id: int
    kart_id: int
    kullanici_id: int | None = None
    yazar_adi: str
    mesaj: str
    olusturma_zamani: datetime


class KartYorumListesi(TabanModel):
    items: list[KartYorumCevap]
    onceki_cursor: int | None = None


class KartEkiCevap(TabanModel):
    id: int
    kullanici_id: int | None = None
    dosya_adi: str
    icerik_turu: str
    boyut: int
    yazar_adi: str
    olusturma_zamani: datetime


class KartEkiListesi(TabanModel):
    items: list[KartEkiCevap]
    onceki_cursor: int | None = None


class KartCevap(TabanModel):
    id: int
    sutun_id: int
    baslik: str
    aciklama: str | None
    sira: int
    atanan_id: int | None
    herkese_atandi: bool = False
    son_tarih: date | None
    olusturan_id: int


class SutunCevap(TabanModel):
    id: int
    pano_id: int
    ad: str
    sira: int
    kartlar: list[KartCevap] = Field(default_factory=list)


class PanoDetayCevap(TabanModel):
    id: int
    ad: str
    sahip_id: int
    olusturma_zamani: datetime
    uyeler: list[UyeCevap] = Field(default_factory=list)
    sutunlar: list[SutunCevap] = Field(default_factory=list)


class AtananKartCevap(KartCevap):
    pano_id: int
    pano_adi: str
    sutun_adi: str


class PanoOzetCevap(TabanModel):
    id: int
    ad: str
    sahip_id: int
    sahip_adi: str
    uyeler: list[UyeCevap] = Field(default_factory=list)
    sutun_sayisi: int
    kart_sayisi: int


class PanoOzetSayfasi(TabanModel):
    items: list[PanoOzetCevap]
    toplam: int
    sayfa: int
    sayfa_boyutu: int


class BildirimCevap(TabanModel):
    id: int
    pano_id: int | None
    sutun_id: int | None = None
    kart_id: int | None = None
    hedef_bolum: str | None = None
    mesaj: str
    okundu: bool
    olusturma_zamani: datetime


class BildirimListesi(TabanModel):
    items: list[BildirimCevap]
    okunmamis_sayisi: int


class DenetimIziCevap(TabanModel):
    id: int
    pano_id: int
    kullanici_id: int | None = None
    kullanici_adi: str
    eylem: str
    aciklama: str
    olusturma_zamani: datetime


class DenetimIziSayfasi(TabanModel):
    items: list[DenetimIziCevap]
    toplam: int
    sayfa: int
    sayfa_boyutu: int
