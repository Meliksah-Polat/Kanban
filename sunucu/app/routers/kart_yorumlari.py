from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from ..access import erisim_dogrula
from ..bildirimler import pano_bildirimi_ekle
from ..canli_pano import pano_olayi_yayinla
from ..database import get_db
from ..denetim import denetim_kaydi_ekle
from ..models import Bildirim, Kart, KartYorumu, Kullanici, Pano
from ..schemas import KartYorumCevap, KartYorumIstek, KartYorumListesi
from ..security import aktif_kullanici_getir

router = APIRouter(prefix="/kartlar/{kart_id}/yorumlar", tags=["kart yorumları"])


def kart_ve_pano_getir(db: Session, kart_id: int, kullanici: Kullanici):
    kart = db.get(Kart, kart_id)
    if kart is None:
        raise HTTPException(status_code=404, detail="Kart bulunamadı.")
    pano = erisim_dogrula(db.get(Pano, kart.sutun.pano_id), kullanici)
    return kart, pano


@router.get("", response_model=KartYorumListesi)
def yorumlari_listele(
    kart_id: int,
    once: int | None = Query(default=None, ge=1),
    boyut: int = Query(default=30, ge=1, le=100),
    db: Session = Depends(get_db),
    kullanici: Kullanici = Depends(aktif_kullanici_getir),
):
    kart_ve_pano_getir(db, kart_id, kullanici)
    sorgu = select(KartYorumu, Kullanici.gorunen_ad, Kullanici.kullanici_adi).outerjoin(
        Kullanici, KartYorumu.kullanici_id == Kullanici.id
    ).where(KartYorumu.kart_id == kart_id)
    if once is not None:
        sorgu = sorgu.where(KartYorumu.id < once)
    kayitlar = list(db.execute(sorgu.order_by(KartYorumu.id.desc()).limit(boyut + 1)))
    daha_var = len(kayitlar) > boyut
    kayitlar = kayitlar[:boyut]
    yorumlar = [
        KartYorumCevap.model_validate(yorum).model_copy(update={"yazar_adi": gorunen_ad or kullanici_adi or yorum.yazar_adi})
        for yorum, gorunen_ad, kullanici_adi in reversed(kayitlar)
    ]
    return KartYorumListesi(items=yorumlar, onceki_cursor=kayitlar[-1][0].id if daha_var else None)


@router.post("", response_model=KartYorumCevap, status_code=status.HTTP_201_CREATED)
def yorum_ekle(
    kart_id: int,
    payload: KartYorumIstek,
    db: Session = Depends(get_db),
    kullanici: Kullanici = Depends(aktif_kullanici_getir),
):
    kart, pano = kart_ve_pano_getir(db, kart_id, kullanici)
    mesaj = payload.mesaj.strip()
    if not mesaj:
        raise HTTPException(status_code=422, detail="Yorum boş olamaz.")
    yorum = KartYorumu(kart_id=kart.id, kullanici_id=kullanici.id, yazar_adi=kullanici.gosterim_adi, mesaj=mesaj)
    db.add(yorum)
    db.flush()
    pano_bildirimi_ekle(
        db,
        pano,
        kullanici.id,
        f"{kullanici.gosterim_adi} «{kart.baslik}» kartına yorum yazdı.",
        kart_id=kart.id,
        hedef_bolum=f"yorum-{yorum.id}",
    )
    denetim_kaydi_ekle(
        db,
        pano_id=pano.id,
        kullanici=kullanici,
        eylem="yorum_eklendi",
        aciklama=f"{kullanici.gosterim_adi}, «{kart.baslik}» kartına yorum yazdı",
    )
    db.commit()
    db.refresh(yorum)
    pano_olayi_yayinla(
        pano.id,
        "yorum_eklendi",
        kullanici.id,
        yapan_adi=kullanici.gosterim_adi,
        ek={"kartId": kart.id},
    )
    return yorum


@router.delete("/{yorum_id}", status_code=status.HTTP_204_NO_CONTENT)
def yorum_sil(
    kart_id: int, yorum_id: int,
    db: Session = Depends(get_db), kullanici: Kullanici = Depends(aktif_kullanici_getir),
):
    kart, pano = kart_ve_pano_getir(db, kart_id, kullanici)
    yorum = db.scalar(select(KartYorumu).where(KartYorumu.id == yorum_id, KartYorumu.kart_id == kart_id))
    if yorum is None:
        raise HTTPException(status_code=404, detail="Yorum bulunamadı.")
    if kullanici.id not in (pano.sahip_id, yorum.kullanici_id):
        raise HTTPException(status_code=403, detail="Bu yorumu kaldırma izniniz yok.")
    denetim_kaydi_ekle(
        db,
        pano_id=pano.id,
        kullanici=kullanici,
        eylem="yorum_silindi",
        aciklama=f"{kullanici.gosterim_adi}, «{kart.baslik}» kartından bir yorum kaldırdı",
    )
    db.execute(
        update(Bildirim)
        .where(Bildirim.kart_id == kart_id, Bildirim.hedef_bolum == f"yorum-{yorum_id}")
        .values(hedef_bolum="yorumlar")
    )
    db.delete(yorum)
    db.commit()
    pano_olayi_yayinla(
        pano.id,
        "yorum_silindi",
        kullanici.id,
        yapan_adi=kullanici.gosterim_adi,
        ek={"kartId": kart.id},
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
