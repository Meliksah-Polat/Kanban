import logging

from sqlalchemy import Engine, inspect

from . import models  # noqa: F401 - Tüm modellerin Base.metadata kaydını garanti eder
from .database import Base, engine

logger = logging.getLogger(__name__)

# Sabit şema yamaları (yalnız SQLite için; kullanıcı girdisi içermez).
SQLITE_EK_SUTUNLAR: tuple[tuple[str, str, str], ...] = (
    ("kullanicilar", "eposta", "ALTER TABLE kullanicilar ADD COLUMN eposta VARCHAR(254)"),
    ("kullanicilar", "sirket", "ALTER TABLE kullanicilar ADD COLUMN sirket VARCHAR(120)"),
    ("kullanicilar", "gorev", "ALTER TABLE kullanicilar ADD COLUMN gorev VARCHAR(120)"),
    ("kullanicilar", "gorunen_ad", "ALTER TABLE kullanicilar ADD COLUMN gorunen_ad VARCHAR(40)"),
    (
        "kullanicilar",
        "rol",
        "ALTER TABLE kullanicilar ADD COLUMN rol VARCHAR(20) NOT NULL DEFAULT 'kullanici'",
    ),
    (
        "kartlar",
        "herkese_atandi",
        "ALTER TABLE kartlar ADD COLUMN herkese_atandi BOOLEAN NOT NULL DEFAULT 0",
    ),
    ("kartlar", "son_tarih", "ALTER TABLE kartlar ADD COLUMN son_tarih DATE"),
    (
        "kart_ekleri",
        "kullanici_id",
        "ALTER TABLE kart_ekleri ADD COLUMN kullanici_id INTEGER "
        "REFERENCES kullanicilar(id) ON DELETE SET NULL",
    ),
    (
        "kart_ekleri",
        "depolama_anahtari",
        "ALTER TABLE kart_ekleri ADD COLUMN depolama_anahtari VARCHAR(128)",
    ),
    (
        "bildirimler",
        "sutun_id",
        "ALTER TABLE bildirimler ADD COLUMN sutun_id INTEGER "
        "REFERENCES sutunlar(id) ON DELETE SET NULL",
    ),
    (
        "bildirimler",
        "kart_id",
        "ALTER TABLE bildirimler ADD COLUMN kart_id INTEGER "
        "REFERENCES kartlar(id) ON DELETE SET NULL",
    ),
    (
        "bildirimler",
        "hedef_bolum",
        "ALTER TABLE bildirimler ADD COLUMN hedef_bolum VARCHAR(64)",
    ),
)

SQLITE_INDEKSLER: tuple[str, ...] = (
    "CREATE INDEX IF NOT EXISTS ix_panolar_sahip_id ON panolar (sahip_id)",
    "CREATE INDEX IF NOT EXISTS ix_pano_uyeleri_pano_id ON pano_uyeleri (pano_id)",
    "CREATE INDEX IF NOT EXISTS ix_pano_uyeleri_kullanici_id ON pano_uyeleri (kullanici_id)",
    "CREATE UNIQUE INDEX IF NOT EXISTS uq_pano_uye_idx ON pano_uyeleri (pano_id, kullanici_id)",
    "CREATE INDEX IF NOT EXISTS ix_sutunlar_pano_id ON sutunlar (pano_id)",
    "CREATE INDEX IF NOT EXISTS ix_kartlar_sutun_id ON kartlar (sutun_id)",
    "CREATE INDEX IF NOT EXISTS ix_kartlar_atanan_id ON kartlar (atanan_id)",
    "CREATE INDEX IF NOT EXISTS ix_kartlar_olusturan_id ON kartlar (olusturan_id)",
    "CREATE INDEX IF NOT EXISTS ix_kart_yorumlari_kullanici_id ON kart_yorumlari (kullanici_id)",
    "CREATE INDEX IF NOT EXISTS ix_kart_ekleri_kullanici_id ON kart_ekleri (kullanici_id)",
    "CREATE UNIQUE INDEX IF NOT EXISTS uq_kart_ekleri_depolama_anahtari "
    "ON kart_ekleri (depolama_anahtari) WHERE depolama_anahtari IS NOT NULL",
    "CREATE INDEX IF NOT EXISTS ix_bildirimler_pano_id ON bildirimler (pano_id)",
    "CREATE INDEX IF NOT EXISTS ix_bildirimler_sutun_id ON bildirimler (sutun_id)",
    "CREATE INDEX IF NOT EXISTS ix_bildirimler_kart_id ON bildirimler (kart_id)",
    "CREATE INDEX IF NOT EXISTS ix_denetim_izleri_pano_id ON denetim_izleri (pano_id)",
    "CREATE INDEX IF NOT EXISTS ix_denetim_izleri_kullanici_id ON denetim_izleri (kullanici_id)",
    "CREATE INDEX IF NOT EXISTS ix_denetim_izleri_pano_id_id ON denetim_izleri (pano_id, id DESC)",
)


def semayi_guncelle(hedef_engine: Engine | None = None) -> list[str]:
    """Eksik tabloları oluşturur ve eski SQLite şemalarına eksik sütun/indeksleri güvenle ekler."""
    aktif_engine = hedef_engine or engine
    Base.metadata.create_all(bind=aktif_engine)
    if aktif_engine.dialect.name != "sqlite":
        return []

    eklenenler: list[str] = []
    with aktif_engine.begin() as baglanti:
        mufettis = inspect(baglanti)
        tablolar = set(mufettis.get_table_names())
        sutun_onbellegi: dict[str, set[str]] = {}

        for tablo, sutun_adi, sql in SQLITE_EK_SUTUNLAR:
            if tablo not in tablolar:
                continue
            if tablo not in sutun_onbellegi:
                sutun_onbellegi[tablo] = {s["name"] for s in mufettis.get_columns(tablo)}
            if sutun_adi not in sutun_onbellegi[tablo]:
                baglanti.exec_driver_sql(sql)
                sutun_onbellegi[tablo].add(sutun_adi)
                eklenenler.append(f"{tablo}.{sutun_adi}")

        for indeks_sql in SQLITE_INDEKSLER:
            baglanti.exec_driver_sql(indeks_sql)

        if {"bildirimler", "kartlar", "sutunlar"}.issubset(tablolar):
            _eski_bildirim_hedeflerini_doldur(baglanti)

    yetim_kayitlari_raporla(aktif_engine)
    return eklenenler


def _eski_bildirim_hedeflerini_doldur(baglanti) -> None:
    """Önceki şemadan kalan bildirim kayıtlarına mesaj metninden kart/bölüm hedeflerini eşler."""
    import re

    satirlar = baglanti.exec_driver_sql(
        "SELECT id, pano_id, mesaj FROM bildirimler "
        "WHERE pano_id IS NOT NULL AND kart_id IS NULL AND sutun_id IS NULL"
    ).fetchall()
    if not satirlar:
        return

    for bildirim_id, pano_id, mesaj in satirlar:
        eslesme = re.search(r"«([^»]+)»", mesaj or "")
        if not eslesme:
            if "panosuna ekledi" in (mesaj or ""):
                baglanti.exec_driver_sql(
                    "UPDATE bildirimler SET hedef_bolum = 'uyeler' WHERE id = ? AND hedef_bolum IS NULL",
                    (bildirim_id,),
                )
            continue
        baslik = eslesme.group(1)
        if "sütununu" in mesaj:
            sutun = baglanti.exec_driver_sql(
                "SELECT id FROM sutunlar WHERE pano_id = ? AND ad = ? LIMIT 2",
                (pano_id, baslik),
            ).fetchall()
            if len(sutun) == 1:
                sid = sutun[0][0]
                baglanti.exec_driver_sql(
                    "UPDATE bildirimler SET sutun_id = ?, hedef_bolum = ? WHERE id = ?",
                    (sid, f"sutun-{sid}", bildirim_id),
                )
            continue

        kartlar = baglanti.exec_driver_sql(
            "SELECT k.id FROM kartlar k JOIN sutunlar s ON k.sutun_id = s.id "
            "WHERE s.pano_id = ? AND k.baslik = ? LIMIT 2",
            (pano_id, baslik),
        ).fetchall()
        if len(kartlar) == 1:
            kid = kartlar[0][0]
            bolum = (
                "yorumlar"
                if "yorum yazdı" in mesaj
                else "ekler"
                if ("dosya ekledi" in mesaj or "dosyasını kaldırdı" in mesaj)
                else None
            )
            baglanti.exec_driver_sql(
                "UPDATE bildirimler SET kart_id = ?, hedef_bolum = ? WHERE id = ?",
                (kid, bolum, bildirim_id),
            )


def yetim_kayitlari_raporla(hedef_engine: Engine | None = None) -> list[tuple]:
    """Yetim FK kayıtlarını açılışta çökmeden günlükler ve döndürür."""
    aktif_engine = hedef_engine or engine
    if aktif_engine.dialect.name != "sqlite":
        return []
    with aktif_engine.connect() as baglanti:
        yetimler = [tuple(satir) for satir in baglanti.exec_driver_sql("PRAGMA foreign_key_check").fetchall()]
    if yetimler:
        logger.warning(
            "SQLite veritabanında %d yetim yabancı anahtar kaydı bulundu (ilk 20): %s",
            len(yetimler),
            yetimler[:20],
        )
    return yetimler
