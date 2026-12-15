from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from ..access import erisim_dogrula, sahip_dogrula
from ..database import get_db
from ..models import Kart, Kullanici, Pano, PanoUye, Sutun
from ..schemas import (
    PanoDetayCevap,
    PanoKisaCevap,
    PanoOlusturIstek,
    SutunCevap,
    SutunOlusturIstek,
    SutunGuncelleIstek,
    UyeCevap,
    UyeEkleIstek,
)
from ..security import aktif_kullanici_getir

router = APIRouter(tags=["panolar"])
VARSAYILAN_SUTUNLAR = ("Yapılacak", "Yapılıyor", "Bitti")


def pano_detay_sozlugu(pano: Pano) -> dict:
    return {
        "id": pano.id,
        "ad": pano.ad,
        "sahip_id": pano.sahip_id,
        "olusturma_zamani": pano.olusturma_zamani,
        "uyeler": [
            {
                "kullanici_id": uye.kullanici.id,
                "kullanici_adi": uye.kullanici.kullanici_adi,
                "rol": uye.kullanici.rol,
            }
            for uye in pano.uyeler
        ],
        "sutunlar": [
            {
                "id": sutun.id,
                "pano_id": sutun.pano_id,
                "ad": sutun.ad,
                "sira": sutun.sira,
                "kartlar": [
                    {
                        "id": kart.id,
                        "sutun_id": kart.sutun_id,
                        "baslik": kart.baslik,
                        "aciklama": kart.aciklama,
                        "sira": kart.sira,
                        "atanan_id": kart.atanan_id,
                        "son_tarih": kart.son_tarih,
                        "olusturan_id": kart.olusturan_id,
                    }
                    for kart in sutun.kartlar
                ],
            }
            for sutun in pano.sutunlar
        ],
    }


@router.get("/panolar", response_model=list[PanoKisaCevap])
def panolarim(
    db: Session = Depends(get_db), kullanici: Kullanici = Depends(aktif_kullanici_getir)
):
    return db.scalars(
        select(Pano)
        .join(PanoUye, PanoUye.pano_id == Pano.id)
        .where(PanoUye.kullanici_id == kullanici.id)
        .order_by(Pano.olusturma_zamani.desc())
    ).all()


@router.post("/panolar", response_model=PanoKisaCevap, status_code=status.HTTP_201_CREATED)
def pano_olustur(
    payload: PanoOlusturIstek,
    db: Session = Depends(get_db),
    kullanici: Kullanici = Depends(aktif_kullanici_getir),
):
    pano = Pano(ad=payload.ad, sahip_id=kullanici.id)
    pano.uyeler.append(PanoUye(kullanici_id=kullanici.id))
    pano.sutunlar.extend(
        Sutun(ad=ad, sira=sira) for sira, ad in enumerate(VARSAYILAN_SUTUNLAR)
    )
    db.add(pano)
    db.commit()
    db.refresh(pano)
    return pano


@router.get("/panolar/{pano_id}", response_model=PanoDetayCevap)
def pano_detayi(
    pano_id: int,
    db: Session = Depends(get_db),
    kullanici: Kullanici = Depends(aktif_kullanici_getir),
):
    pano = db.scalar(
        select(Pano)
        .where(Pano.id == pano_id)
        .options(
            selectinload(Pano.uyeler).selectinload(PanoUye.kullanici),
            selectinload(Pano.sutunlar).selectinload(Sutun.kartlar),
        )
    )
    erisim_dogrula(pano, kullanici)
    return pano_detay_sozlugu(pano)


@router.delete("/panolar/{pano_id}", status_code=status.HTTP_204_NO_CONTENT)
def pano_sil(
    pano_id: int,
    db: Session = Depends(get_db),
    kullanici: Kullanici = Depends(aktif_kullanici_getir),
):
    pano = db.get(Pano, pano_id)
    if pano is None:
        raise HTTPException(status_code=404, detail="Pano bulunamadı")
    if kullanici.rol != "yonetici":
        sahip_dogrula(pano, kullanici)
    db.delete(pano)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/panolar/{pano_id}/uyeler", response_model=UyeCevap, status_code=status.HTTP_201_CREATED)
def uye_ekle(
    pano_id: int,
    payload: UyeEkleIstek,
    db: Session = Depends(get_db),
    kullanici: Kullanici = Depends(aktif_kullanici_getir),
):
    pano = db.get(Pano, pano_id)
    if pano is None:
        raise HTTPException(status_code=404, detail="Pano bulunamadı")
    sahip_dogrula(pano, kullanici)
    yeni_uye = db.scalar(select(Kullanici).where(Kullanici.kullanici_adi == payload.kullanici_adi))
    if yeni_uye is None:
        raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı")
    var_mi = db.scalar(
        select(PanoUye.id).where(PanoUye.pano_id == pano_id, PanoUye.kullanici_id == yeni_uye.id)
    )
    if var_mi is not None:
        raise HTTPException(status_code=409, detail="Kullanıcı zaten pano üyesi")
    db.add(PanoUye(pano_id=pano_id, kullanici_id=yeni_uye.id))
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="Kullanıcı zaten pano üyesi") from exc
    return {"kullanici_id": yeni_uye.id, "kullanici_adi": yeni_uye.kullanici_adi, "rol": yeni_uye.rol}


@router.delete("/panolar/{pano_id}/uyeler/{kullanici_id}", status_code=status.HTTP_204_NO_CONTENT)
def uye_cikar(
    pano_id: int,
    kullanici_id: int,
    db: Session = Depends(get_db),
    kullanici: Kullanici = Depends(aktif_kullanici_getir),
):
    pano = db.get(Pano, pano_id)
    if pano is None:
        raise HTTPException(status_code=404, detail="Pano bulunamadı")
    sahip_dogrula(pano, kullanici)
    if kullanici_id == pano.sahip_id:
        raise HTTPException(status_code=409, detail="Pano sahibi üyelikten çıkarılamaz")
    uye = db.scalar(
        select(PanoUye).where(PanoUye.pano_id == pano_id, PanoUye.kullanici_id == kullanici_id)
    )
    if uye is None:
        raise HTTPException(status_code=404, detail="Pano üyesi bulunamadı")
    db.delete(uye)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/panolar/{pano_id}/sutunlar", response_model=SutunCevap, status_code=status.HTTP_201_CREATED)
def sutun_olustur(
    pano_id: int,
    payload: SutunOlusturIstek,
    db: Session = Depends(get_db),
    kullanici: Kullanici = Depends(aktif_kullanici_getir),
):
    pano = erisim_dogrula(db.get(Pano, pano_id), kullanici)
    yeni_sira = db.scalar(select(func.max(Sutun.sira)).where(Sutun.pano_id == pano.id))
    sutun = Sutun(pano_id=pano.id, ad=payload.ad, sira=(yeni_sira or -1) + 1)
    db.add(sutun)
    db.commit()
    db.refresh(sutun)
    return sutun


@router.patch("/sutunlar/{sutun_id}", response_model=SutunCevap)
def sutun_guncelle(
    sutun_id: int,
    payload: SutunGuncelleIstek,
    db: Session = Depends(get_db),
    kullanici: Kullanici = Depends(aktif_kullanici_getir),
):
    sutun = db.get(Sutun, sutun_id)
    if sutun is None:
        raise HTTPException(status_code=404, detail="Sütun bulunamadı")
    pano = erisim_dogrula(db.get(Pano, sutun.pano_id), kullanici)
    alanlar = payload.model_fields_set
    if "ad" in alanlar and payload.ad is not None:
        sutun.ad = payload.ad
    if "sira" in alanlar and payload.sira is not None:
        sutunlar = list(db.scalars(select(Sutun).where(Sutun.pano_id == pano.id).order_by(Sutun.sira)))
        sutunlar.remove(sutun)
        hedef = min(payload.sira, len(sutunlar))
        sutunlar.insert(hedef, sutun)
        for sira, kayit in enumerate(sutunlar):
            kayit.sira = sira
    db.commit()
    db.refresh(sutun)
    return sutun
