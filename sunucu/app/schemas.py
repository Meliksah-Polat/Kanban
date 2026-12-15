from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field


def to_camel(value: str) -> str:
    first, *rest = value.split("_")
    return first + "".join(part.capitalize() for part in rest)


class TabanModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        from_attributes=True,
    )


class KayitIstek(TabanModel):
    kullanici_adi: str = Field(min_length=3, max_length=40)
    sifre: str = Field(min_length=8, max_length=72)


class KullaniciCevap(TabanModel):
    id: int
    kullanici_adi: str
    rol: str


class TokenCevap(BaseModel):
    access_token: str
    token_type: str = "bearer"


class PanoOlusturIstek(TabanModel):
    ad: str = Field(min_length=1, max_length=120)


class PanoKisaCevap(TabanModel):
    id: int
    ad: str
    sahip_id: int
    olusturma_zamani: datetime


class UyeCevap(TabanModel):
    kullanici_id: int
    kullanici_adi: str
    rol: str


class UyeEkleIstek(TabanModel):
    kullanici_adi: str = Field(min_length=3, max_length=40)


class SutunOlusturIstek(TabanModel):
    ad: str = Field(min_length=1, max_length=80)


class SutunGuncelleIstek(TabanModel):
    ad: str | None = Field(default=None, min_length=1, max_length=80)
    sira: int | None = Field(default=None, ge=0)


class KartOlusturIstek(TabanModel):
    baslik: str = Field(min_length=1, max_length=200)
    aciklama: str | None = None
    atanan_id: int | None = None
    son_tarih: date | None = None


class KartGuncelleIstek(TabanModel):
    baslik: str | None = Field(default=None, min_length=1, max_length=200)
    aciklama: str | None = None
    atanan_id: int | None = None
    son_tarih: date | None = None


class KartTasiIstek(TabanModel):
    hedef_sutun_id: int
    yeni_sira: int = Field(ge=0)


class KartCevap(TabanModel):
    id: int
    sutun_id: int
    baslik: str
    aciklama: str | None
    sira: int
    atanan_id: int | None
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
    sutun_sayisi: int
    kart_sayisi: int


class PanoOzetSayfasi(TabanModel):
    items: list[PanoOzetCevap]
    toplam: int
    sayfa: int
    sayfa_boyutu: int
