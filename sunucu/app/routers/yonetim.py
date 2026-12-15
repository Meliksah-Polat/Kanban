from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..access import yonetici_dogrula
from ..database import get_db
from ..models import Kart, Kullanici, Pano, Sutun
from ..schemas import PanoOzetCevap, PanoOzetSayfasi
from ..security import aktif_kullanici_getir

router = APIRouter(prefix="/yonetim", tags=["yonetim"])


@router.get("/panolar", response_model=PanoOzetSayfasi)
def pano_ozetleri(
    sayfa: int = Query(default=1, ge=1),
    sayfa_boyutu: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    kullanici: Kullanici = Depends(aktif_kullanici_getir),
):
    yonetici_dogrula(kullanici)
    toplam = db.scalar(select(func.count(Pano.id))) or 0
    panolar = db.scalars(
        select(Pano).order_by(Pano.olusturma_zamani.desc(), Pano.id).offset((sayfa - 1) * sayfa_boyutu).limit(sayfa_boyutu)
    ).all()
    items = []
    for pano in panolar:
        sutun_sayisi = db.scalar(select(func.count(Sutun.id)).where(Sutun.pano_id == pano.id)) or 0
        kart_sayisi = db.scalar(
            select(func.count(Kart.id)).join(Sutun, Kart.sutun_id == Sutun.id).where(Sutun.pano_id == pano.id)
        ) or 0
        items.append(
            PanoOzetCevap(
                id=pano.id,
                ad=pano.ad,
                sahip_id=pano.sahip_id,
                sutun_sayisi=sutun_sayisi,
                kart_sayisi=kart_sayisi,
            )
        )
    return PanoOzetSayfasi(items=items, toplam=toplam, sayfa=sayfa, sayfa_boyutu=sayfa_boyutu)
