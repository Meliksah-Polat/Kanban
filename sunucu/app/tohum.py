import secrets

import bcrypt
from sqlalchemy import select

from .database import Base, SessionLocal, engine
from .models import Kart, Kullanici, Pano, PanoUye, Sutun


KULLANICI_ADLARI = (("yonetici", "yonetici"), ("ayse", "kullanici"), ("mehmet", "kullanici"))


def tohumla() -> None:
    Base.metadata.create_all(bind=engine)
    olusan_girisler: list[tuple[str, str]] = []
    with SessionLocal() as db:
        kullanicilar: dict[str, Kullanici] = {}
        for kullanici_adi, rol in KULLANICI_ADLARI:
            kullanici = db.scalar(
                select(Kullanici).where(Kullanici.kullanici_adi == kullanici_adi)
            )
            if kullanici is None:
                sifre = secrets.token_urlsafe(15)
                kullanici = Kullanici(
                    kullanici_adi=kullanici_adi,
                    sifre_ozeti=bcrypt.hashpw(sifre.encode("utf-8"), bcrypt.gensalt()).decode("utf-8"),
                    rol=rol,
                )
                db.add(kullanici)
                olusan_girisler.append((kullanici_adi, sifre))
            kullanicilar[kullanici_adi] = kullanici

        db.flush()
        pano = db.scalar(select(Pano).where(Pano.ad == "Örnek Ekip Panosu"))
        if pano is None:
            pano = Pano(ad="Örnek Ekip Panosu", sahip_id=kullanicilar["ayse"].id)
            pano.uyeler.extend(
                [
                    PanoUye(kullanici_id=kullanicilar["ayse"].id),
                    PanoUye(kullanici_id=kullanicilar["mehmet"].id),
                ]
            )
            yapilacak = Sutun(ad="Yapılacak", sira=0)
            yapiliyor = Sutun(ad="Yapılıyor", sira=1)
            bitti = Sutun(ad="Bitti", sira=2)
            pano.sutunlar.extend([yapilacak, yapiliyor, bitti])
            yapilacak.kartlar.extend(
                [
                    Kart(
                        baslik="Gereksinimleri gözden geçir",
                        aciklama="Proje raporundaki zorunlu maddeleri sırala.",
                        sira=0,
                        atanan_id=kullanicilar["mehmet"].id,
                        olusturan_id=kullanicilar["ayse"].id,
                    ),
                    Kart(
                        baslik="İlk pano API uçlarını planla",
                        sira=1,
                        atanan_id=None,
                        olusturan_id=kullanicilar["ayse"].id,
                    ),
                ]
            )
            yapiliyor.kartlar.append(
                Kart(
                    baslik="Başlangıç arayüzünü hazırla",
                    sira=0,
                    atanan_id=kullanicilar["ayse"].id,
                    olusturan_id=kullanicilar["mehmet"].id,
                )
            )
            bitti.kartlar.append(
                Kart(
                    baslik="GitHub deposunu oluştur",
                    sira=0,
                    atanan_id=kullanicilar["mehmet"].id,
                    olusturan_id=kullanicilar["ayse"].id,
                )
            )
            db.add(pano)
        db.commit()

    if olusan_girisler:
        print("Yeni geliştirme hesapları (şifreler yalnızca bu kez gösterilir):")
        for kullanici_adi, sifre in olusan_girisler:
            print(f"{kullanici_adi}: {sifre}")
    print("Örnek pano ve tohum verileri hazır.")


if __name__ == "__main__":
    tohumla()
