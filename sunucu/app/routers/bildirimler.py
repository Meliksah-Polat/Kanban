from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Bildirim, Kullanici
from ..schemas import BildirimListesi
from ..security import aktif_kullanici_getir

router = APIRouter(prefix="/bildirimler", tags=["bildirimler"])


@router.get("", response_model=BildirimListesi)
def bildirimleri_listele(db: Session = Depends(get_db), kullanici: Kullanici = Depends(aktif_kullanici_getir)):
    items = db.scalars(
        select(Bildirim).where(Bildirim.kullanici_id == kullanici.id).order_by(Bildirim.id.desc()).limit(50)
    ).all()
    okunmamis = db.scalar(
        select(func.count(Bildirim.id)).where(Bildirim.kullanici_id == kullanici.id, Bildirim.okundu.is_(False))
    ) or 0
    return BildirimListesi(items=items, okunmamis_sayisi=okunmamis)


@router.patch("/tumunu-oku", status_code=status.HTTP_204_NO_CONTENT)
def tumunu_oku(db: Session = Depends(get_db), kullanici: Kullanici = Depends(aktif_kullanici_getir)):
    db.execute(delete(Bildirim).where(Bildirim.kullanici_id == kullanici.id))
    db.commit()
    return Response(status_code=204)


@router.patch("/{bildirim_id}", status_code=status.HTTP_204_NO_CONTENT)
def bildirimi_oku(
    bildirim_id: int, db: Session = Depends(get_db), kullanici: Kullanici = Depends(aktif_kullanici_getir)
):
    bildirim = db.scalar(select(Bildirim).where(Bildirim.id == bildirim_id, Bildirim.kullanici_id == kullanici.id))
    if bildirim is None:
        raise HTTPException(status_code=404, detail="Bildirim bulunamadı.")
    db.delete(bildirim)
    db.commit()
    return Response(status_code=204)
