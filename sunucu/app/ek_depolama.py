import logging
import re
from collections.abc import Iterable
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import settings
from .models import Kart, KartEki, Sutun

logger = logging.getLogger(__name__)
DEPOLAMA_ANAHTARI_DESENI = re.compile(r"^[0-9a-f]{32}(\.[a-z0-9]{1,8})?$")


def yukleme_koku() -> Path:
    return Path(settings.upload_dir).resolve()


def guvenli_dosya_yolu(depolama_anahtari: str) -> Path:
    if not DEPOLAMA_ANAHTARI_DESENI.fullmatch(depolama_anahtari):
        raise ValueError("Geçersiz depolama anahtarı.")
    kok = yukleme_koku()
    hedef = (kok / depolama_anahtari).resolve()
    if hedef == kok or not hedef.is_relative_to(kok):
        raise ValueError("Yükleme dizini dışına erişim engellendi.")
    return hedef


def dosya_sil(depolama_anahtari: str | None) -> None:
    if not depolama_anahtari:
        return
    try:
        hedef = guvenli_dosya_yolu(depolama_anahtari)
        hedef.unlink(missing_ok=True)
    except (ValueError, OSError) as exc:
        logger.warning("Ek dosya diskten silinemedi (%s): %s", depolama_anahtari, exc)


def coklu_dosya_sil(anahtarlar: Iterable[str | None]) -> None:
    for anahtar in anahtarlar:
        dosya_sil(anahtar)


def kart_ek_anahtarlari(db: Session, kart_id: int) -> list[str]:
    return [
        anahtar
        for anahtar in db.scalars(
            select(KartEki.depolama_anahtari).where(
                KartEki.kart_id == kart_id,
                KartEki.depolama_anahtari.is_not(None),
            )
        )
        if anahtar
    ]


def pano_ek_anahtarlari(db: Session, pano_id: int) -> list[str]:
    return [
        anahtar
        for anahtar in db.scalars(
            select(KartEki.depolama_anahtari)
            .join(Kart, KartEki.kart_id == Kart.id)
            .join(Sutun, Kart.sutun_id == Sutun.id)
            .where(
                Sutun.pano_id == pano_id,
                KartEki.depolama_anahtari.is_not(None),
            )
        )
        if anahtar
    ]
