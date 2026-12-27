import codecs
import unicodedata
import zipfile
from pathlib import Path
from urllib.parse import quote
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from ..bildirimler import pano_bildirimi_ekle
from ..canli_pano import pano_olayi_yayinla
from ..database import get_db
from ..denetim import denetim_kaydi_ekle
from ..ek_depolama import dosya_sil, guvenli_dosya_yolu, yukleme_koku
from ..models import Bildirim, KartEki, Kullanici
from ..schemas import KartEkiCevap, KartEkiListesi
from ..security import aktif_kullanici_getir
from .kart_yorumlari import kart_ve_pano_getir

router = APIRouter(prefix="/kartlar/{kart_id}/ekler", tags=["kart ekleri"])
EN_BUYUK_DOSYA = 10 * 1024 * 1024
PARCA_BOYUTU = 64 * 1024

IZINLI_UZANTILAR: dict[str, str] = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".pdf": "application/pdf",
    ".txt": "text/plain",
    ".md": "text/plain",
    ".log": "text/plain",
    ".csv": "text/csv",
    ".json": "application/json",
    ".doc": "application/msword",
    ".xls": "application/vnd.ms-excel",
    ".ppt": "application/vnd.ms-powerpoint",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ".odt": "application/vnd.oasis.opendocument.text",
    ".ods": "application/vnd.oasis.opendocument.spreadsheet",
    ".odp": "application/vnd.oasis.opendocument.presentation",
    ".zip": "application/zip",
}
METIN_UZANTILARI = {".txt", ".md", ".log", ".csv", ".json"}
OOXML_ONEK = {".docx": "word/", ".xlsx": "xl/", ".pptx": "ppt/"}
ODF_UZANTILARI = {".odt", ".ods", ".odp"}
OLE2_UZANTILARI = {".doc", ".xls", ".ppt"}
OLE2_IMZA = b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"
ZIP_IMZALARI = (b"PK\x03\x04", b"PK\x05\x06", b"PK\x07\x08")
CALISTIRILABILIR_IMZALAR = (b"MZ", b"\x7fELF", b"\xfe\xed\xfa", b"\xcf\xfa\xed\xfe")
INLINE_TURLER = {"image/png", "image/jpeg", "image/gif", "image/webp", "application/pdf"}
WINDOWS_AYRILMIS_ADLAR = {
    "CON",
    "PRN",
    "AUX",
    "NUL",
    *(f"COM{i}" for i in range(1, 10)),
    *(f"LPT{i}" for i in range(1, 10)),
}


def dosya_adini_temizle(ham_ad: str | None) -> str:
    parca = (ham_ad or "dosya").replace("\\", "/").split("/")[-1]
    temiz_karakterler = [
        karakter
        for karakter in parca
        if ord(karakter) >= 32 and ord(karakter) != 127 and unicodedata.category(karakter) != "Cf"
    ]
    ad = "".join(temiz_karakterler).strip().rstrip(".")
    if not ad or ad in (".", ".."):
        return "dosya"

    yol = Path(ad)
    uzanti = yol.suffix
    govde = yol.stem
    if govde.upper() in WINDOWS_AYRILMIS_ADLAR:
        govde = "dosya"
    if len(govde) + len(uzanti) > 200:
        uzanti = uzanti[:20]
        govde = govde[: 200 - len(uzanti)].rstrip(". ") or "dosya"
    sonuc = f"{govde}{uzanti}"
    return sonuc or "dosya"


def _ascii_dosya_adi(ad: str) -> str:
    ascii_ad = (
        ad.encode("ascii", "ignore")
        .decode("ascii")
        .replace('"', "")
        .replace("\\", "")
        .replace(";", "")
        .strip()
    )
    return ascii_ad or "dosya"


def _ilk_parca_imza_dogrula(uzanti: str, ilk_parca: bytes) -> bool:
    if uzanti == ".png":
        return ilk_parca.startswith(b"\x89PNG\r\n\x1a\n")
    if uzanti in (".jpg", ".jpeg"):
        return ilk_parca.startswith(b"\xff\xd8\xff")
    if uzanti == ".gif":
        return ilk_parca.startswith((b"GIF87a", b"GIF89a"))
    if uzanti == ".webp":
        return len(ilk_parca) >= 12 and ilk_parca.startswith(b"RIFF") and ilk_parca[8:12] == b"WEBP"
    if uzanti == ".pdf":
        return ilk_parca.startswith(b"%PDF-")
    if uzanti in OLE2_UZANTILARI:
        return ilk_parca.startswith(OLE2_IMZA)
    if uzanti == ".zip" or uzanti in OOXML_ONEK or uzanti in ODF_UZANTILARI:
        return ilk_parca.startswith(ZIP_IMZALARI)
    if uzanti in METIN_UZANTILARI:
        return not ilk_parca.startswith(CALISTIRILABILIR_IMZALAR)
    return False


def _zip_yapisini_dogrula(dosya_yolu: Path, uzanti: str, beklenen_tur: str) -> bool:
    try:
        with zipfile.ZipFile(dosya_yolu, "r") as arsiv:
            isimler = arsiv.namelist()
            if uzanti in OOXML_ONEK:
                return "[Content_Types].xml" in isimler and any(
                    isim.startswith(OOXML_ONEK[uzanti]) for isim in isimler
                )
            if uzanti in ODF_UZANTILARI:
                if "mimetype" not in isimler:
                    return False
                bilgi = arsiv.getinfo("mimetype")
                if bilgi.file_size > 256:
                    return False
                return arsiv.read("mimetype").decode("ascii", "ignore").strip() == beklenen_tur
            return True
    except (zipfile.BadZipFile, OSError, KeyError):
        return False


def _yanit_basliklari(ek: KartEki) -> dict[str, str]:
    davranis = "inline" if ek.icerik_turu in INLINE_TURLER else "attachment"
    ascii_ad = _ascii_dosya_adi(ek.dosya_adi)
    return {
        "Content-Disposition": (
            f"{davranis}; filename=\"{ascii_ad}\"; filename*=UTF-8''{quote(ek.dosya_adi, safe='')}"
        ),
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "sandbox; default-src 'none'",
        "Cache-Control": "private, no-store",
    }


@router.get("", response_model=KartEkiListesi)
def ekleri_listele(
    kart_id: int,
    once: int | None = Query(default=None, ge=1),
    db: Session = Depends(get_db),
    kullanici: Kullanici = Depends(aktif_kullanici_getir),
):
    kart_ve_pano_getir(db, kart_id, kullanici)
    sorgu = select(KartEki).where(KartEki.kart_id == kart_id)
    if once is not None:
        sorgu = sorgu.where(KartEki.id < once)
    ekler = list(db.scalars(sorgu.order_by(KartEki.id.desc()).limit(31)))
    return KartEkiListesi(items=ekler[:30], onceki_cursor=ekler[29].id if len(ekler) > 30 else None)


@router.post("", response_model=KartEkiCevap, status_code=status.HTTP_201_CREATED)
def ek_olustur(
    kart_id: int,
    dosya: UploadFile = File(),
    db: Session = Depends(get_db),
    kullanici: Kullanici = Depends(aktif_kullanici_getir),
):
    kart, pano = kart_ve_pano_getir(db, kart_id, kullanici)
    ad = dosya_adini_temizle(dosya.filename)
    uzanti = Path(ad).suffix.lower()
    icerik_turu = IZINLI_UZANTILAR.get(uzanti)
    if icerik_turu is None:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=(
                "Desteklenmeyen dosya türü. İzin verilenler: görsel (png/jpg/gif/webp), "
                "pdf, office (doc/docx/xls/xlsx/ppt/pptx/odt/ods/odp), metin (txt/md/log/csv/json) ve zip."
            ),
        )

    kok = yukleme_koku()
    kok.mkdir(parents=True, exist_ok=True)
    depolama_anahtari = f"{uuid4().hex}{uzanti}"
    hedef_yol = guvenli_dosya_yolu(depolama_anahtari)
    toplam = 0
    kaydedildi = False
    utf8_cozucu = codecs.getincrementaldecoder("utf-8")("strict") if uzanti in METIN_UZANTILARI else None

    try:
        with open(hedef_yol, "xb") as cikti:
            kaydedildi = True
            while True:
                parca = dosya.file.read(PARCA_BOYUTU)
                if not parca:
                    break
                if toplam == 0 and not _ilk_parca_imza_dogrula(uzanti, parca):
                    raise HTTPException(
                        status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                        detail="Dosya içeriği uzantısıyla uyuşmuyor veya desteklenmiyor.",
                    )
                toplam += len(parca)
                if toplam > EN_BUYUK_DOSYA:
                    raise HTTPException(
                        status_code=413,
                        detail="Dosya 10 MB sınırını aşamaz.",
                    )
                if utf8_cozucu is not None:
                    if b"\x00" in parca:
                        raise HTTPException(
                            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                            detail="Metin dosyaları ikili içerik barındıramaz.",
                        )
                    try:
                        utf8_cozucu.decode(parca, final=False)
                    except UnicodeDecodeError as exc:
                        raise HTTPException(
                            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                            detail="Metin dosyaları geçerli UTF-8 kodlamasında olmalıdır.",
                        ) from exc
                cikti.write(parca)

        if toplam == 0:
            raise HTTPException(status_code=422, detail="Dosya boş olamaz.")

        if utf8_cozucu is not None:
            try:
                utf8_cozucu.decode(b"", final=True)
            except UnicodeDecodeError as exc:
                raise HTTPException(
                    status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                    detail="Metin dosyaları geçerli UTF-8 kodlamasında olmalıdır.",
                ) from exc

        if (uzanti == ".zip" or uzanti in OOXML_ONEK or uzanti in ODF_UZANTILARI) and not _zip_yapisini_dogrula(
            hedef_yol, uzanti, icerik_turu
        ):
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail="Dosya içeriği uzantısıyla uyuşmuyor veya bozuk arşiv.",
            )

        ek = KartEki(
            kart_id=kart.id,
            kullanici_id=kullanici.id,
            dosya_adi=ad,
            icerik_turu=icerik_turu,
            boyut=toplam,
            depolama_anahtari=depolama_anahtari,
            veri=b"",
            yazar_adi=kullanici.gosterim_adi,
        )
        db.add(ek)
        db.flush()
        pano_bildirimi_ekle(
            db,
            pano,
            kullanici.id,
            f"{kullanici.gosterim_adi} «{kart.baslik}» kartına dosya ekledi.",
            kart_id=kart.id,
            hedef_bolum=f"ek-{ek.id}",
        )
        denetim_kaydi_ekle(
            db,
            pano_id=pano.id,
            kullanici=kullanici,
            eylem="ek_eklendi",
            aciklama=f"{kullanici.gosterim_adi}, «{kart.baslik}» kartına «{ad}» dosyasını ekledi",
        )
        db.commit()
        db.refresh(ek)
        pano_olayi_yayinla(
            pano.id,
            "ek_eklendi",
            kullanici.id,
            yapan_adi=kullanici.gosterim_adi,
            ek={"kartId": kart.id},
        )
        return ek
    except BaseException:
        db.rollback()
        if kaydedildi:
            dosya_sil(depolama_anahtari)
        raise


@router.get("/{ek_id}")
def ek_indir(
    kart_id: int,
    ek_id: int,
    db: Session = Depends(get_db),
    kullanici: Kullanici = Depends(aktif_kullanici_getir),
):
    kart_ve_pano_getir(db, kart_id, kullanici)
    ek = db.scalar(select(KartEki).where(KartEki.id == ek_id, KartEki.kart_id == kart_id))
    if ek is None:
        raise HTTPException(status_code=404, detail="Dosya bulunamadı.")
    basliklar = _yanit_basliklari(ek)
    if ek.depolama_anahtari:
        try:
            hedef_yol = guvenli_dosya_yolu(ek.depolama_anahtari)
        except ValueError as exc:
            raise HTTPException(status_code=404, detail="Dosya bulunamadı.") from exc
        if not hedef_yol.is_file():
            raise HTTPException(status_code=404, detail="Dosya bulunamadı.")
        return FileResponse(path=hedef_yol, media_type=ek.icerik_turu, headers=basliklar)
    if ek.veri is None:
        raise HTTPException(status_code=404, detail="Dosya bulunamadı.")
    return Response(content=ek.veri, media_type=ek.icerik_turu, headers=basliklar)


@router.delete("/{ek_id}", status_code=status.HTTP_204_NO_CONTENT)
def ek_sil(
    kart_id: int,
    ek_id: int,
    db: Session = Depends(get_db),
    kullanici: Kullanici = Depends(aktif_kullanici_getir),
):
    kart, pano = kart_ve_pano_getir(db, kart_id, kullanici)
    ek = db.scalar(select(KartEki).where(KartEki.id == ek_id, KartEki.kart_id == kart_id))
    if ek is None:
        raise HTTPException(status_code=404, detail="Dosya bulunamadı.")
    if kullanici.id not in (pano.sahip_id, ek.kullanici_id):
        raise HTTPException(status_code=403, detail="Bu dosyayı kaldırma izniniz yok.")
    depolama_anahtari = ek.depolama_anahtari
    dosya_adi = ek.dosya_adi
    db.execute(
        update(Bildirim)
        .where(Bildirim.kart_id == kart_id, Bildirim.hedef_bolum == f"ek-{ek_id}")
        .values(hedef_bolum="ekler")
    )
    pano_bildirimi_ekle(
        db,
        pano,
        kullanici.id,
        f"{kullanici.gosterim_adi} «{kart.baslik}» kartından «{dosya_adi}» dosyasını kaldırdı.",
        kart_id=kart.id,
        hedef_bolum="ekler",
    )
    denetim_kaydi_ekle(
        db,
        pano_id=pano.id,
        kullanici=kullanici,
        eylem="ek_silindi",
        aciklama=f"{kullanici.gosterim_adi}, «{kart.baslik}» kartından «{dosya_adi}» dosyasını kaldırdı",
    )
    db.delete(ek)
    db.commit()
    dosya_sil(depolama_anahtari)
    pano_olayi_yayinla(
        pano.id,
        "ek_silindi",
        kullanici.id,
        yapan_adi=kullanici.gosterim_adi,
        ek={"kartId": kart.id},
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
