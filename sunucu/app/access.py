from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import Kullanici, Pano, PanoUye


def erisim_dogrula(pano: Pano | None, kullanici: Kullanici) -> Pano:
    if pano is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pano bulunamadı")
    if not any(uye.kullanici_id == kullanici.id for uye in pano.uyeler):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Bu panonun üyesi değilsiniz",
        )
    return pano


def sahip_dogrula(pano: Pano, kullanici: Kullanici) -> None:
    if pano.sahip_id != kullanici.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Bu işlem pano sahibine açıktır")


def pano_uyesi_dogrula(db: Session, pano_id: int, kullanici_id: int | None) -> None:
    if kullanici_id is None:
        return
    uye_id = db.scalar(
        select(PanoUye.id).where(
            PanoUye.pano_id == pano_id,
            PanoUye.kullanici_id == kullanici_id,
        )
    )
    if uye_id is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Atanan kişi bu panonun üyesi olmalıdır",
        )


def yonetici_dogrula(kullanici: Kullanici) -> None:
    if kullanici.rol != "yonetici":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Yönetici yetkisi gerekli")
