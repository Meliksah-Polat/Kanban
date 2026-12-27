from sqlalchemy.orm import Session

from .models import DenetimIzi, Kullanici


def denetim_kaydi_ekle(
    db: Session,
    *,
    pano_id: int,
    kullanici: Kullanici,
    eylem: str,
    aciklama: str,
) -> DenetimIzi:
    """Aynı veritabanı işlemi (transaction) içinde denetim izi satırı oluşturur."""
    kayit = DenetimIzi(
        pano_id=pano_id,
        kullanici_id=kullanici.id,
        kullanici_adi=kullanici.gosterim_adi[:40],
        eylem=eylem[:40],
        aciklama=aciklama[:500],
    )
    db.add(kayit)
    return kayit
