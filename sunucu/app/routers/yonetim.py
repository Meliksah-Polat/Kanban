from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import delete, func, or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from ..access import yonetici_dogrula
from ..database import get_db
from ..models import Bildirim, DenetimIzi, Kart, KartEki, KartYorumu, Kullanici, Pano, PanoUye, Sutun
from ..schemas import KullaniciSayfasi, PanoDetayCevap, PanoOzetCevap, PanoOzetSayfasi
from .panolar import pano_detay_sozlugu
from ..security import aktif_kullanici_getir

router = APIRouter(prefix="/yonetim", tags=["yonetim"])


@router.get("/panolar/{pano_id}", response_model=PanoDetayCevap)
def yonetici_pano_detayi(
    pano_id: int,
    db: Session = Depends(get_db),
    kullanici: Kullanici = Depends(aktif_kullanici_getir),
):
    yonetici_dogrula(kullanici)
    pano = db.scalar(
        select(Pano)
        .where(Pano.id == pano_id)
        .options(
            selectinload(Pano.uyeler).selectinload(PanoUye.kullanici),
            selectinload(Pano.sutunlar).selectinload(Sutun.kartlar),
        )
    )
    if pano is None:
        raise HTTPException(status_code=404, detail="Pano bulunamadı.")
    return pano_detay_sozlugu(pano)


@router.get("/kullanicilar", response_model=KullaniciSayfasi)
def kullanicilari_listele(
    sayfa: int = Query(default=1, ge=1),
    sayfa_boyutu: int = Query(default=20, ge=1, le=100),
    arama: str = Query(default="", max_length=120),
    sirket: str = Query(default="", max_length=120),
    db: Session = Depends(get_db), kullanici: Kullanici = Depends(aktif_kullanici_getir)
):
    yonetici_dogrula(kullanici)
    kosullar = []
    if arama.strip():
        metin = arama.strip()
        kosullar.append(or_(Kullanici.kullanici_adi.contains(metin, autoescape=True),
                            Kullanici.gorunen_ad.contains(metin, autoescape=True),
                            Kullanici.eposta.contains(metin, autoescape=True)))
    if sirket.strip():
        kosullar.append(func.lower(func.trim(Kullanici.sirket)) == sirket.strip().lower())
    toplam = db.scalar(select(func.count(Kullanici.id)).where(*kosullar)) or 0
    items = db.scalars(select(Kullanici).where(*kosullar).order_by(Kullanici.id)
                       .offset((sayfa - 1) * sayfa_boyutu).limit(sayfa_boyutu)).all()
    return KullaniciSayfasi(items=items, toplam=toplam, sayfa=sayfa, sayfa_boyutu=sayfa_boyutu)


@router.delete("/kullanicilar/{kullanici_id}", status_code=status.HTTP_204_NO_CONTENT)
def kullanici_sil(
    kullanici_id: int,
    db: Session = Depends(get_db),
    kullanici: Kullanici = Depends(aktif_kullanici_getir),
):
    """Kullanıcıyı siler; yorum/ek sahipliği ve kart atamaları NULL yapılır, bildirim/üyelikler silinir.

    Ekip verisinin kazara kaybolmasını önlemek için kullanıcının sahip olduğu panolar
    otomatik silinmez; önce panoların silinmesi gerekir (409). Benzer şekilde mevcut
    veritabanı şeması ve istemci sözleşmesi (`olusturanId: number`) korunarak kart
    oluşturma kaydı bulunan kullanıcılar için de 409 döndürülür.
    """
    yonetici_dogrula(kullanici)
    if kullanici_id == kullanici.id:
        raise HTTPException(status_code=409, detail="Kendi hesabınızı silemezsiniz.")
    hedef = db.get(Kullanici, kullanici_id)
    if hedef is None:
        raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı.")
    sahip_oldugu = db.scalar(select(Pano.id).where(Pano.sahip_id == kullanici_id).limit(1))
    if sahip_oldugu is not None:
        raise HTTPException(
            status_code=409,
            detail="Kullanıcının sahip olduğu panolar var. Ekip verisini korumak için önce bu panoları silin.",
        )
    olusturdugu = db.scalar(select(Kart.id).where(Kart.olusturan_id == kullanici_id).limit(1))
    if olusturdugu is not None:
        raise HTTPException(status_code=409, detail="Kullanıcının oluşturduğu kartlar var. Önce bu kartları silin.")

    db.execute(update(Kart).where(Kart.atanan_id == kullanici_id).values(atanan_id=None))
    db.execute(update(KartYorumu).where(KartYorumu.kullanici_id == kullanici_id).values(kullanici_id=None))
    db.execute(update(KartEki).where(KartEki.kullanici_id == kullanici_id).values(kullanici_id=None))
    db.execute(update(DenetimIzi).where(DenetimIzi.kullanici_id == kullanici_id).values(kullanici_id=None))
    db.execute(delete(Bildirim).where(Bildirim.kullanici_id == kullanici_id))
    db.execute(delete(PanoUye).where(PanoUye.kullanici_id == kullanici_id))
    db.delete(hedef)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Kullanıcıya bağlı kayıtlar bulunduğu için hesap silinemedi.",
        ) from exc
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/panolar", response_model=PanoOzetSayfasi)
def pano_ozetleri(
    sayfa: int = Query(default=1, ge=1),
    sayfa_boyutu: int = Query(default=20, ge=1, le=100),
    sirket: str = Query(default="", max_length=120),
    ortak_sirket: str = Query(default="", max_length=120),
    db: Session = Depends(get_db),
    kullanici: Kullanici = Depends(aktif_kullanici_getir),
):
    yonetici_dogrula(kullanici)
    kosullar = []
    for ad in (sirket, ortak_sirket):
        if ad.strip():
            sirket_eslesmesi = func.lower(func.trim(Kullanici.sirket)) == ad.strip().lower()
            uyelik = select(PanoUye.id).join(Kullanici, PanoUye.kullanici_id == Kullanici.id).where(
                PanoUye.pano_id == Pano.id, sirket_eslesmesi
            ).exists()
            kosullar.append(or_(Pano.sahip.has(sirket_eslesmesi), uyelik))
    toplam = db.scalar(select(func.count(Pano.id)).where(*kosullar)) or 0
    panolar = db.scalars(
        select(Pano).where(*kosullar)
        .options(selectinload(Pano.sahip), selectinload(Pano.uyeler).selectinload(PanoUye.kullanici))
        .order_by(Pano.olusturma_zamani.desc(), Pano.id)
        .offset((sayfa - 1) * sayfa_boyutu).limit(sayfa_boyutu)
    ).all()
    pano_ids = [pano.id for pano in panolar]
    sutun_sayilari = dict(db.execute(
        select(Sutun.pano_id, func.count(Sutun.id)).where(Sutun.pano_id.in_(pano_ids)).group_by(Sutun.pano_id)
    ).all()) if pano_ids else {}
    kart_sayilari = dict(db.execute(
        select(Sutun.pano_id, func.count(Kart.id)).join(Kart, Kart.sutun_id == Sutun.id)
        .where(Sutun.pano_id.in_(pano_ids)).group_by(Sutun.pano_id)
    ).all()) if pano_ids else {}
    items = []
    for pano in panolar:
        items.append(
            PanoOzetCevap(
                id=pano.id,
                ad=pano.ad,
                sahip_id=pano.sahip_id,
                sahip_adi=pano.sahip.gosterim_adi if pano.sahip is not None else "Silinmiş kullanıcı",
                uyeler=[
                    {"kullanici_id": uye.kullanici_id, "kullanici_adi": uye.kullanici.kullanici_adi,
                     "gorunen_ad": uye.kullanici.gorunen_ad,
                     "rol": uye.kullanici.rol}
                    for uye in pano.uyeler
                    if uye.kullanici is not None
                ],
                sutun_sayisi=sutun_sayilari.get(pano.id, 0),
                kart_sayisi=kart_sayilari.get(pano.id, 0),
            )
        )
    return PanoOzetSayfasi(items=items, toplam=toplam, sayfa=sayfa, sayfa_boyutu=sayfa_boyutu)
