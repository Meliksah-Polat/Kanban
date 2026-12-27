from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import Bildirim, Pano, PanoUye


def kisiye_bildirim_ekle(
    db: Session,
    kullanici_id: int,
    mesaj: str,
    pano_id: int | None,
    kart_id: int | None = None,
    sutun_id: int | None = None,
    hedef_bolum: str | None = None,
) -> None:
    db.add(
        Bildirim(
            kullanici_id=kullanici_id,
            mesaj=mesaj,
            pano_id=pano_id,
            sutun_id=sutun_id,
            kart_id=kart_id,
            hedef_bolum=hedef_bolum,
        )
    )


def pano_bildirimi_ekle(
    db: Session,
    pano: Pano,
    yapan_id: int,
    mesaj: str,
    siliniyor: bool = False,
    kart_id: int | None = None,
    sutun_id: int | None = None,
    hedef_bolum: str | None = None,
) -> None:
    uyeler = set(db.scalars(select(PanoUye.kullanici_id).where(PanoUye.pano_id == pano.id)))
    uyeler.add(pano.sahip_id)
    hedef_pano_id = None if siliniyor else pano.id
    hedef_kart_id = None if siliniyor else kart_id
    hedef_sutun_id = None if siliniyor else sutun_id
    bolum = None if siliniyor else hedef_bolum
    for uye_id in uyeler - {yapan_id}:
        kisiye_bildirim_ekle(
            db,
            uye_id,
            f"{pano.ad} · {mesaj}",
            hedef_pano_id,
            kart_id=hedef_kart_id,
            sutun_id=hedef_sutun_id,
            hedef_bolum=bolum,
        )
