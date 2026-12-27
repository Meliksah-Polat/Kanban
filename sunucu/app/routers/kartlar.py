from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import func, or_, select, update
from sqlalchemy.orm import Session, selectinload

from ..access import erisim_dogrula, pano_uyesi_dogrula
from ..bildirimler import pano_bildirimi_ekle
from ..canli_pano import pano_olayi_yayinla
from ..database import get_db
from ..denetim import denetim_kaydi_ekle
from ..ek_depolama import coklu_dosya_sil, kart_ek_anahtarlari
from ..models import Bildirim, Kart, Kullanici, Pano, PanoUye, Sutun
from ..schemas import (
    AtananKartCevap,
    KartCevap,
    KartGuncelleIstek,
    KartOlusturIstek,
    KartTasiIstek,
)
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
        "herkese_atandi": kart.herkese_atandi,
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
    uye_oldugu_panolar = select(PanoUye.pano_id).where(PanoUye.kullanici_id == kullanici.id)
    kartlar = db.scalars(
        select(Kart)
        .join(Sutun, Kart.sutun_id == Sutun.id)
        .where(
            Sutun.pano_id.in_(uye_oldugu_panolar),
            or_(
                Kart.atanan_id == kullanici.id,
                Kart.herkese_atandi.is_(True),
            ),
        )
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
    if payload.herkese_atandi and payload.atanan_id is not None:
        raise HTTPException(status_code=422, detail="Kart ya herkese ya da bir kişiye atanabilir.")
    pano_uyesi_dogrula(db, pano.id, payload.atanan_id)
    son_sira = db.scalar(select(func.max(Kart.sira)).where(Kart.sutun_id == sutun_id))
    kart = Kart(
        sutun_id=sutun_id,
        baslik=payload.baslik,
        aciklama=payload.aciklama,
        sira=(son_sira if son_sira is not None else -1) + 1,
        atanan_id=payload.atanan_id,
        herkese_atandi=payload.herkese_atandi,
        son_tarih=payload.son_tarih,
        olusturan_id=kullanici.id,
    )
    db.add(kart)
    db.flush()
    pano_bildirimi_ekle(
        db,
        pano,
        kullanici.id,
        f"{kullanici.gosterim_adi} «{kart.baslik}» kartını ekledi.",
        kart_id=kart.id,
        sutun_id=sutun_id,
    )
    denetim_kaydi_ekle(
        db,
        pano_id=pano.id,
        kullanici=kullanici,
        eylem="kart_eklendi",
        aciklama=f"{kullanici.gosterim_adi}, «{sutun.ad}» sütununa «{kart.baslik}» kartını ekledi",
    )
    db.commit()
    db.refresh(kart)
    pano_olayi_yayinla(
        pano.id,
        "kart_eklendi",
        kullanici.id,
        yapan_adi=kullanici.gosterim_adi,
        ek={"kartId": kart.id, "sutunId": sutun_id},
    )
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
    if "baslik" in alanlar and payload.baslik is None:
        raise HTTPException(status_code=422, detail="Kart başlığı boş olamaz")
    if "herkese_atandi" in alanlar and payload.herkese_atandi is None:
        raise HTTPException(status_code=422, detail="herkeseAtandi alanı boş olamaz")
    if "atanan_id" in alanlar:
        pano_uyesi_dogrula(db, pano.id, payload.atanan_id)
    if "herkese_atandi" in alanlar and payload.herkese_atandi and payload.atanan_id is not None:
        raise HTTPException(status_code=422, detail="Kart ya herkese ya da bir kişiye atanabilir.")
    eski_baslik = kart.baslik
    eski_aciklama = kart.aciklama
    eski_son_tarih = kart.son_tarih
    eski_atama = (kart.atanan_id, kart.herkese_atandi)
    if "herkese_atandi" in alanlar and payload.herkese_atandi is not None:
        kart.herkese_atandi = payload.herkese_atandi
        if kart.herkese_atandi:
            kart.atanan_id = None
    elif "atanan_id" in alanlar and payload.atanan_id is not None:
        kart.herkese_atandi = False
    degisti = any(
        getattr(kart, alan) != getattr(payload, alan)
        for alan in ("baslik", "aciklama", "atanan_id", "son_tarih")
        if alan in alanlar
    )
    for alan in ("baslik", "aciklama", "atanan_id", "son_tarih"):
        if alan in alanlar:
            setattr(kart, alan, getattr(payload, alan))
    degisti = degisti or eski_atama != (kart.atanan_id, kart.herkese_atandi)
    if degisti:
        hedef_bolum = (
            "bilgiler"
            if (eski_atama != (kart.atanan_id, kart.herkese_atandi) or eski_son_tarih != kart.son_tarih)
            else "aciklama"
            if (eski_aciklama != kart.aciklama and eski_baslik == kart.baslik)
            else None
        )
        pano_bildirimi_ekle(
            db,
            pano,
            kullanici.id,
            f"{kullanici.gosterim_adi} «{kart.baslik}» kartını güncelledi.",
            kart_id=kart.id,
            hedef_bolum=hedef_bolum,
        )
        if eski_baslik != kart.baslik:
            aciklama = (
                f"{kullanici.gosterim_adi}, «{eski_baslik}» kartını «{kart.baslik}» olarak düzenledi"
            )
        else:
            aciklama = f"{kullanici.gosterim_adi}, «{kart.baslik}» kartını düzenledi"
        denetim_kaydi_ekle(
            db,
            pano_id=pano.id,
            kullanici=kullanici,
            eylem="kart_guncellendi",
            aciklama=aciklama,
        )
    db.commit()
    db.refresh(kart)
    if degisti:
        pano_olayi_yayinla(
            pano.id,
            "kart_guncellendi",
            kullanici.id,
            yapan_adi=kullanici.gosterim_adi,
            ek={"kartId": kart.id, "sutunId": kart.sutun_id},
        )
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
    sutun = kart.sutun
    pano = erisim_dogrula(db.get(Pano, sutun.pano_id), kullanici)
    silinen_sutun_id = kart.sutun_id
    silinen_baslik = kart.baslik
    silinen_sutun_adi = sutun.ad
    silinecek_ekler = kart_ek_anahtarlari(db, kart.id)
    db.execute(
        update(Bildirim)
        .where(Bildirim.kart_id == kart_id)
        .values(kart_id=None, sutun_id=silinen_sutun_id, hedef_bolum=f"sutun-{silinen_sutun_id}")
    )
    pano_bildirimi_ekle(
        db,
        pano,
        kullanici.id,
        f"{kullanici.gosterim_adi} «{silinen_baslik}» kartını sildi.",
        sutun_id=silinen_sutun_id,
        hedef_bolum=f"sutun-{silinen_sutun_id}",
    )
    denetim_kaydi_ekle(
        db,
        pano_id=pano.id,
        kullanici=kullanici,
        eylem="kart_silindi",
        aciklama=f"{kullanici.gosterim_adi}, «{silinen_sutun_adi}» sütunundaki «{silinen_baslik}» kartını sildi",
    )
    db.delete(kart)
    kalan_kartlar = list(
        db.scalars(
            select(Kart)
            .where(Kart.sutun_id == silinen_sutun_id, Kart.id != kart_id)
            .order_by(Kart.sira, Kart.id)
        )
    )
    for sira, kayit in enumerate(kalan_kartlar):
        kayit.sira = sira
    db.commit()
    coklu_dosya_sil(silinecek_ekler)
    pano_olayi_yayinla(
        pano.id,
        "kart_silindi",
        kullanici.id,
        yapan_adi=kullanici.gosterim_adi,
        ek={"kartId": kart_id, "sutunId": silinen_sutun_id},
    )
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

    kaynak = list(
        db.scalars(
            select(Kart)
            .where(Kart.sutun_id == kaynak_sutun_id)
            .order_by(Kart.sira, Kart.id)
        )
    )
    eski_indeks = kaynak.index(kart)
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
    yeni_indeks = min(payload.yeni_sira, len(hedef))
    hedef.insert(yeni_indeks, kart)
    kart.sutun_id = payload.hedef_sutun_id
    for sira, kayit in enumerate(kaynak):
        kayit.sira = sira
    if payload.hedef_sutun_id != kaynak_sutun_id:
        for sira, kayit in enumerate(hedef):
            kayit.sira = sira

    degisti = kaynak_sutun_id != kart.sutun_id or eski_indeks != yeni_indeks
    eylem = "kart_tasindi"
    if degisti:
        pano_bildirimi_ekle(
            db,
            kaynak_pano,
            kullanici.id,
            f"{kullanici.gosterim_adi} «{kart.baslik}» kartını taşıdı.",
            kart_id=kart.id,
            sutun_id=kart.sutun_id,
        )
        if kaynak_sutun_id != kart.sutun_id:
            aciklama = (
                f"{kullanici.gosterim_adi}, «{kart.baslik}» kartını «{hedef_sutun.ad}» sütununa taşıdı"
            )
        else:
            eylem = "kart_sirasi_guncellendi"
            aciklama = (
                f"{kullanici.gosterim_adi}, «{hedef_sutun.ad}» sütununda «{kart.baslik}» kartının sırasını güncelledi"
            )
        denetim_kaydi_ekle(
            db,
            pano_id=kaynak_pano.id,
            kullanici=kullanici,
            eylem=eylem,
            aciklama=aciklama,
        )
    db.commit()
    db.refresh(kart)
    if degisti:
        pano_olayi_yayinla(
            kaynak_pano.id,
            eylem,
            kullanici.id,
            yapan_adi=kullanici.gosterim_adi,
            ek={"kartId": kart.id, "sutunId": kart.sutun_id},
        )
    return kart
