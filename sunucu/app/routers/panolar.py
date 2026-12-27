from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from ..access import erisim_dogrula, sahip_dogrula
from ..bildirimler import kisiye_bildirim_ekle, pano_bildirimi_ekle
from ..canli_pano import pano_olayi_yayinla, pano_silindi_yayinla, uye_cikarildi_yayinla
from ..database import get_db
from ..denetim import denetim_kaydi_ekle
from ..ek_depolama import coklu_dosya_sil, pano_ek_anahtarlari
from ..models import Bildirim, DenetimIzi, Kart, Kullanici, Pano, PanoUye, Sutun
from ..schemas import (
    DenetimIziCevap,
    DenetimIziSayfasi,
    PanoDetayCevap,
    PanoGuncelleIstek,
    PanoKisaCevap,
    PanoOlusturIstek,
    SutunCevap,
    SutunGuncelleIstek,
    SutunOlusturIstek,
    UyeAdayCevap,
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
                "gorunen_ad": uye.kullanici.gorunen_ad,
                "rol": uye.kullanici.rol,
            }
            for uye in pano.uyeler
            if uye.kullanici is not None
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
                        "herkese_atandi": kart.herkese_atandi,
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
        .order_by(Pano.olusturma_zamani.desc(), Pano.id.desc())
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
    db.flush()
    denetim_kaydi_ekle(
        db,
        pano_id=pano.id,
        kullanici=kullanici,
        eylem="pano_olusturuldu",
        aciklama=f"{kullanici.gosterim_adi}, «{pano.ad}» panosunu oluşturdu",
    )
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


@router.get("/panolar/{pano_id}/denetim-izi", response_model=DenetimIziSayfasi)
def pano_denetim_izi(
    pano_id: int,
    sayfa: int = Query(default=1, ge=1),
    limit: int = Query(default=30, ge=1, le=100),
    sayfa_boyutu: int | None = Query(default=None, ge=1, le=100),
    db: Session = Depends(get_db),
    kullanici: Kullanici = Depends(aktif_kullanici_getir),
):
    pano = db.scalar(
        select(Pano).where(Pano.id == pano_id).options(selectinload(Pano.uyeler))
    )
    erisim_dogrula(pano, kullanici)
    boyut = sayfa_boyutu if sayfa_boyutu is not None else limit
    toplam = db.scalar(
        select(func.count(DenetimIzi.id)).where(DenetimIzi.pano_id == pano_id)
    ) or 0
    kayitlar = db.execute(
        select(DenetimIzi, Kullanici.gorunen_ad, Kullanici.kullanici_adi)
        .outerjoin(Kullanici, DenetimIzi.kullanici_id == Kullanici.id)
        .where(DenetimIzi.pano_id == pano_id)
        .order_by(DenetimIzi.olusturma_zamani.desc(), DenetimIzi.id.desc())
        .offset((sayfa - 1) * boyut)
        .limit(boyut)
    ).all()
    items = [
        DenetimIziCevap.model_validate(iz).model_copy(
            update={"kullanici_adi": gorunen_ad or k_adi or iz.kullanici_adi}
        )
        for iz, gorunen_ad, k_adi in kayitlar
    ]
    return DenetimIziSayfasi(items=items, toplam=toplam, sayfa=sayfa, sayfa_boyutu=boyut)


@router.patch("/panolar/{pano_id}", response_model=PanoKisaCevap)
def pano_guncelle(
    pano_id: int,
    payload: PanoGuncelleIstek,
    db: Session = Depends(get_db),
    kullanici: Kullanici = Depends(aktif_kullanici_getir),
):
    pano = db.get(Pano, pano_id)
    if pano is None:
        raise HTTPException(status_code=404, detail="Pano bulunamadı")
    sahip_dogrula(pano, kullanici)
    ad_degisti = pano.ad != payload.ad
    if ad_degisti:
        eski_ad = pano.ad
        pano.ad = payload.ad
        pano_bildirimi_ekle(
            db,
            pano,
            kullanici.id,
            f"{kullanici.gosterim_adi}, {eski_ad} panosunun adını değiştirdi.",
        )
        denetim_kaydi_ekle(
            db,
            pano_id=pano.id,
            kullanici=kullanici,
            eylem="pano_guncellendi",
            aciklama=f"{kullanici.gosterim_adi}, pano adını «{eski_ad}» yerine «{pano.ad}» olarak değiştirdi",
        )
    db.commit()
    db.refresh(pano)
    if ad_degisti:
        pano_olayi_yayinla(
            pano.id,
            "pano_guncellendi",
            kullanici.id,
            yapan_adi=kullanici.gosterim_adi,
        )
    return pano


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
    silinecek_ekler = pano_ek_anahtarlari(db, pano.id)
    pano_bildirimi_ekle(
        db, pano, kullanici.id, f"{kullanici.gosterim_adi} panoyu sildi.", siliniyor=True
    )
    db.execute(
        update(Bildirim)
        .where(Bildirim.pano_id == pano.id)
        .values(pano_id=None, sutun_id=None, kart_id=None, hedef_bolum=None)
    )
    db.delete(pano)
    db.commit()
    coklu_dosya_sil(silinecek_ekler)
    pano_silindi_yayinla(pano_id, kullanici.id, yapan_adi=kullanici.gosterim_adi)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/panolar/{pano_id}/uye-adaylari", response_model=list[UyeAdayCevap])
def uye_adaylari(
    pano_id: int,
    q: str = Query(default="", max_length=120),
    limit: int = Query(default=30, ge=1, le=100),
    db: Session = Depends(get_db),
    kullanici: Kullanici = Depends(aktif_kullanici_getir),
):
    pano = db.get(Pano, pano_id)
    if pano is None:
        raise HTTPException(status_code=404, detail="Pano bulunamadı")
    sahip_dogrula(pano, kullanici)
    uye_idleri = select(PanoUye.kullanici_id).where(PanoUye.pano_id == pano_id)
    kosullar = [
        Kullanici.rol == "kullanici",
        Kullanici.id.not_in(uye_idleri),
    ]
    if q.strip():
        metin = q.strip()
        kosullar.append(
            or_(
                Kullanici.kullanici_adi.contains(metin, autoescape=True),
                Kullanici.gorunen_ad.contains(metin, autoescape=True),
                Kullanici.sirket.contains(metin, autoescape=True),
                Kullanici.gorev.contains(metin, autoescape=True),
            )
        )
    adaylar = db.scalars(
        select(Kullanici)
        .where(*kosullar)
        .order_by(Kullanici.kullanici_adi)
        .limit(limit)
    ).all()
    return [
        {
            "kullanici_id": aday.id,
            "kullanici_adi": aday.kullanici_adi,
            "gorunen_ad": aday.gorunen_ad,
            "rol": aday.rol,
            "sirket": aday.sirket,
            "gorev": aday.gorev,
        }
        for aday in adaylar
    ]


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
    yeni_uye = db.scalar(
        select(Kullanici).where(Kullanici.kullanici_adi == payload.kullanici_adi)
    )
    if yeni_uye is None:
        raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı")
    if yeni_uye.rol != "kullanici":
        raise HTTPException(
            status_code=422, detail="Yönetici hesapları panoya üye olarak eklenemez"
        )
    var_mi = db.scalar(
        select(PanoUye.id).where(
            PanoUye.pano_id == pano_id, PanoUye.kullanici_id == yeni_uye.id
        )
    )
    if var_mi is not None:
        raise HTTPException(status_code=409, detail="Bu kullanıcı zaten pano üyesi")
    db.add(PanoUye(pano_id=pano_id, kullanici_id=yeni_uye.id))
    kisiye_bildirim_ekle(
        db,
        yeni_uye.id,
        f"{kullanici.gosterim_adi} sizi {pano.ad} panosuna ekledi.",
        pano.id,
        hedef_bolum="uyeler",
    )
    denetim_kaydi_ekle(
        db,
        pano_id=pano.id,
        kullanici=kullanici,
        eylem="uye_eklendi",
        aciklama=f"{kullanici.gosterim_adi}, {yeni_uye.gosterim_adi} kullanıcısını panoya üye olarak ekledi",
    )
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=409, detail="Bu kullanıcı zaten pano üyesi"
        ) from exc
    pano_olayi_yayinla(
        pano.id,
        "uye_eklendi",
        kullanici.id,
        yapan_adi=kullanici.gosterim_adi,
    )
    return {
        "kullanici_id": yeni_uye.id,
        "kullanici_adi": yeni_uye.kullanici_adi,
        "gorunen_ad": yeni_uye.gorunen_ad,
        "rol": yeni_uye.rol,
    }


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
        select(PanoUye)
        .where(PanoUye.pano_id == pano_id, PanoUye.kullanici_id == kullanici_id)
        .options(selectinload(PanoUye.kullanici))
    )
    if uye is None:
        raise HTTPException(status_code=404, detail="Pano üyesi bulunamadı")
    cikarilan_ad = (
        uye.kullanici.gosterim_adi if uye.kullanici is not None else f"#{kullanici_id}"
    )
    pano_sutun_idleri = select(Sutun.id).where(Sutun.pano_id == pano_id)
    db.execute(
        update(Kart)
        .where(Kart.sutun_id.in_(pano_sutun_idleri), Kart.atanan_id == kullanici_id)
        .values(atanan_id=None)
    )
    db.execute(
        update(Bildirim)
        .where(Bildirim.pano_id == pano_id, Bildirim.kullanici_id == kullanici_id)
        .values(pano_id=None, sutun_id=None, kart_id=None, hedef_bolum=None)
    )
    kisiye_bildirim_ekle(
        db,
        kullanici_id,
        f"{kullanici.gosterim_adi} sizi {pano.ad} panosundan çıkardı.",
        None,
    )
    denetim_kaydi_ekle(
        db,
        pano_id=pano.id,
        kullanici=kullanici,
        eylem="uye_cikarildi",
        aciklama=f"{kullanici.gosterim_adi}, {cikarilan_ad} kullanıcısını panodan çıkardı",
    )
    db.delete(uye)
    db.commit()
    uye_cikarildi_yayinla(
        pano_id,
        kullanici.id,
        cikarilan_id=kullanici_id,
        yapan_adi=kullanici.gosterim_adi,
    )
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
    sutun = Sutun(
        pano_id=pano.id,
        ad=payload.ad,
        sira=(yeni_sira if yeni_sira is not None else -1) + 1,
    )
    db.add(sutun)
    db.flush()
    pano_bildirimi_ekle(
        db,
        pano,
        kullanici.id,
        f"{kullanici.gosterim_adi} «{sutun.ad}» sütununu ekledi.",
        sutun_id=sutun.id,
        hedef_bolum=f"sutun-{sutun.id}",
    )
    denetim_kaydi_ekle(
        db,
        pano_id=pano.id,
        kullanici=kullanici,
        eylem="sutun_eklendi",
        aciklama=f"{kullanici.gosterim_adi}, «{sutun.ad}» sütununu ekledi",
    )
    db.commit()
    db.refresh(sutun)
    pano_olayi_yayinla(
        pano.id,
        "sutun_eklendi",
        kullanici.id,
        yapan_adi=kullanici.gosterim_adi,
    )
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
    eski_ad, eski_sira = sutun.ad, sutun.sira
    if "ad" in alanlar:
        if payload.ad is None:
            raise HTTPException(status_code=422, detail="Sütun adı boş olamaz")
        sutun.ad = payload.ad
    if "sira" in alanlar:
        if payload.sira is None:
            raise HTTPException(status_code=422, detail="Sütun sırası boş olamaz")
        sutunlar = list(
            db.scalars(
                select(Sutun)
                .where(Sutun.pano_id == pano.id)
                .order_by(Sutun.sira, Sutun.id)
            )
        )
        sutunlar.remove(sutun)
        hedef = min(payload.sira, len(sutunlar))
        sutunlar.insert(hedef, sutun)
        for sira, kayit in enumerate(sutunlar):
            kayit.sira = sira

    degisti = (sutun.ad, sutun.sira) != (eski_ad, eski_sira)
    eylem = "sutun_guncellendi"
    if degisti:
        pano_bildirimi_ekle(
            db,
            pano,
            kullanici.id,
            f"{kullanici.gosterim_adi} «{sutun.ad}» sütununu güncelledi.",
            sutun_id=sutun.id,
            hedef_bolum=f"sutun-{sutun.id}",
        )
        if sutun.ad != eski_ad and sutun.sira != eski_sira:
            aciklama = f"{kullanici.gosterim_adi}, «{eski_ad}» sütununun adını «{sutun.ad}» ve sırasını güncelledi"
        elif sutun.ad != eski_ad:
            aciklama = f"{kullanici.gosterim_adi}, «{eski_ad}» sütununun adını «{sutun.ad}» olarak değiştirdi"
        else:
            eylem = "sutun_sirasi_guncellendi"
            aciklama = f"{kullanici.gosterim_adi}, «{sutun.ad}» sütununun sırasını güncelledi"
        denetim_kaydi_ekle(
            db,
            pano_id=pano.id,
            kullanici=kullanici,
            eylem=eylem,
            aciklama=aciklama,
        )
    db.commit()
    db.refresh(sutun)
    if degisti:
        pano_olayi_yayinla(
            pano.id,
            eylem,
            kullanici.id,
            yapan_adi=kullanici.gosterim_adi,
        )
    return sutun


@router.delete("/sutunlar/{sutun_id}", status_code=status.HTTP_204_NO_CONTENT)
def sutun_sil(
    sutun_id: int,
    db: Session = Depends(get_db),
    kullanici: Kullanici = Depends(aktif_kullanici_getir),
):
    sutun = db.get(Sutun, sutun_id)
    if sutun is None:
        raise HTTPException(status_code=404, detail="Sütun bulunamadı")
    pano = erisim_dogrula(db.get(Pano, sutun.pano_id), kullanici)
    if sutun.kartlar:
        raise HTTPException(
            status_code=409,
            detail="Önce sütundaki kartları başka bir sütuna taşıyın",
        )
    silinen_ad = sutun.ad
    db.execute(
        update(Bildirim)
        .where(Bildirim.sutun_id == sutun_id)
        .values(sutun_id=None, hedef_bolum=None)
    )
    pano_bildirimi_ekle(
        db,
        pano,
        kullanici.id,
        f"{kullanici.gosterim_adi} «{silinen_ad}» sütununu sildi.",
    )
    denetim_kaydi_ekle(
        db,
        pano_id=pano.id,
        kullanici=kullanici,
        eylem="sutun_silindi",
        aciklama=f"{kullanici.gosterim_adi}, «{silinen_ad}» sütununu sildi",
    )
    db.delete(sutun)
    kalan_sutunlar = list(
        db.scalars(
            select(Sutun)
            .where(Sutun.pano_id == pano.id, Sutun.id != sutun_id)
            .order_by(Sutun.sira, Sutun.id)
        )
    )
    for sira, kayit in enumerate(kalan_sutunlar):
        kayit.sira = sira
    db.commit()
    pano_olayi_yayinla(
        pano.id,
        "sutun_silindi",
        kullanici.id,
        yapan_adi=kullanici.gosterim_adi,
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
