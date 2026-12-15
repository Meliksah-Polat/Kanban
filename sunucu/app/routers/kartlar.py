from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from ..access import erisim_dogrula, pano_uyesi_dogrula
from ..database import get_db
from ..models import Kart, Kullanici, Pano, Sutun
from ..schemas import AtananKartCevap, KartCevap, KartGuncelleIstek, KartOlusturIstek, KartTasiIstek
from ..security import aktif_kullanici_getir

router = APIRouter(tags=["kartlar"])


def kart_atanan_sozlugu(kart: Kart) -> dict:
    return {
        "id": kart.id,
        "sutun_id": kart.sutun_id,
        "baslik": kart.baslik,
        "aciklama": kart.aciklama,
        "sira": kart.sira,
        "atanan_id": kart.atanan_id,
        "son_tarih": kart.son_tarih,
        "olusturan_id": kart.olusturan_id,
        "pano_id": kart.sutun.pano_id,
        "pano_adi": kart.sutun.pano.ad,
        "sutun_adi": kart.sutun.ad,
    }


@router.get("/kartlar/bana-atananlar", response_model=list[AtananKartCevap])
def bana_atananlar(
    db: Session = Depends(get_db), kullanici: Kullanici = Depends(aktif_kullanici_getir)
):
    kartlar = db.scalars(
        select(Kart)
        .where(Kart.atanan_id == kullanici.id)
        .options(selectinload(Kart.sutun).selectinload(Sutun.pano))
        .order_by(Kart.son_tarih.is_(None), Kart.son_tarih, Kart.id)
    ).all()
    return [kart_atanan_sozlugu(kart) for kart in kartlar]


@router.post("/sutunlar/{sutun_id}/kartlar", response_model=KartCevap, status_code=status.HTTP_201_CREATED)
def kart_olustur(
    sutun_id: int,
    payload: KartOlusturIstek,
    db: Session = Depends(get_db),
    kullanici: Kullanici = Depends(aktif_kullanici_getir),
):
    sutun = db.get(Sutun, sutun_id)
    if sutun is None:
        raise HTTPException(status_code=404, detail="Sütun bulunamadı")
    pano = erisim_dogrula(db.get(Pano, sutun.pano_id), kullanici)
    pano_uyesi_dogrula(db, pano.id, payload.atanan_id)
    son_sira = db.scalar(select(func.max(Kart.sira)).where(Kart.sutun_id == sutun_id))
    kart = Kart(
        sutun_id=sutun_id,
        baslik=payload.baslik,
        aciklama=payload.aciklama,
        sira=(son_sira or -1) + 1,
        atanan_id=payload.atanan_id,
        son_tarih=payload.son_tarih,
        olusturan_id=kullanici.id,
    )
    db.add(kart)
    db.commit()
    db.refresh(kart)
    return kart


@router.patch("/kartlar/{kart_id}", response_model=KartCevap)
def kart_guncelle(
    kart_id: int,
    payload: KartGuncelleIstek,
    db: Session = Depends(get_db),
    kullanici: Kullanici = Depends(aktif_kullanici_getir),
):
    kart = db.get(Kart, kart_id)
    if kart is None:
        raise HTTPException(status_code=404, detail="Kart bulunamadı")
    pano = erisim_dogrula(db.get(Pano, kart.sutun.pano_id), kullanici)
    alanlar = payload.model_fields_set
    if "atanan_id" in alanlar:
        pano_uyesi_dogrula(db, pano.id, payload.atanan_id)
    for alan in ("baslik", "aciklama", "atanan_id", "son_tarih"):
        if alan in alanlar:
            setattr(kart, alan, getattr(payload, alan))
    db.commit()
    db.refresh(kart)
    return kart


@router.delete("/kartlar/{kart_id}", status_code=status.HTTP_204_NO_CONTENT)
def kart_sil(
    kart_id: int,
    db: Session = Depends(get_db),
    kullanici: Kullanici = Depends(aktif_kullanici_getir),
):
    kart = db.get(Kart, kart_id)
    if kart is None:
        raise HTTPException(status_code=404, detail="Kart bulunamadı")
    erisim_dogrula(db.get(Pano, kart.sutun.pano_id), kullanici)
    db.delete(kart)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.patch("/kartlar/{kart_id}/tasi", response_model=KartCevap)
def kart_tasi(
    kart_id: int,
    payload: KartTasiIstek,
    db: Session = Depends(get_db),
    kullanici: Kullanici = Depends(aktif_kullanici_getir),
):
    kart = db.get(Kart, kart_id)
    if kart is None:
        raise HTTPException(status_code=404, detail="Kart bulunamadı")
    kaynak_sutun_id = kart.sutun_id
    kaynak_pano = erisim_dogrula(db.get(Pano, kart.sutun.pano_id), kullanici)
    hedef_sutun = db.get(Sutun, payload.hedef_sutun_id)
    if hedef_sutun is None:
        raise HTTPException(status_code=404, detail="Hedef sütun bulunamadı")
    if hedef_sutun.pano_id != kaynak_pano.id:
        raise HTTPException(status_code=422, detail="Hedef sütun aynı panoda olmalıdır")

    kaynak = list(db.scalars(select(Kart).where(Kart.sutun_id == kaynak_sutun_id).order_by(Kart.sira, Kart.id)))
    kaynak.remove(kart)
    if payload.hedef_sutun_id == kaynak_sutun_id:
        hedef = kaynak
    else:
        hedef = list(
            db.scalars(
                select(Kart)
                .where(Kart.sutun_id == payload.hedef_sutun_id)
                .order_by(Kart.sira, Kart.id)
            )
        )
    hedef.insert(min(payload.yeni_sira, len(hedef)), kart)
    kart.sutun_id = payload.hedef_sutun_id
    for sira, kayit in enumerate(kaynak):
        kayit.sira = sira
    for sira, kayit in enumerate(hedef):
        kayit.sira = sira
    db.commit()
    db.refresh(kart)
    return kart
