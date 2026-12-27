import argparse
import os
import sys
from datetime import date, timedelta
from pathlib import Path

if __package__ in (None, ""):
    sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
    __package__ = "sunucu.app"

from sqlalchemy import func, select

from .database import SessionLocal
from .models import DenetimIzi, Kart, KartYorumu, Kullanici, Pano, PanoUye, Sutun
from .security import sifre_ozeti_uret
from .sema_guncelle import semayi_guncelle

TOHUM_HESAPLARI: tuple[dict[str, str], ...] = (
    {
        "kullanici_adi": "yonetici",
        "gorunen_ad": "Sistem Yöneticisi",
        "eposta": "yonetici@ornek.local",
        "sirket": "Örnek Teknoloji",
        "gorev": "Sistem Yöneticisi",
        "rol": "yonetici",
        "sifre_ortam": "TOHUM_YONETICI_SIFRE",
        "varsayilan_sifre": "Yonetici123!",
    },
    {
        "kullanici_adi": "ayse",
        "gorunen_ad": "Ayşe",
        "eposta": "ayse@ornek.local",
        "sirket": "Örnek Teknoloji",
        "gorev": "Ürün Sahibi & Geliştirici",
        "rol": "kullanici",
        "sifre_ortam": "TOHUM_AYSE_SIFRE",
        "varsayilan_sifre": "Ayse1234!",
    },
    {
        "kullanici_adi": "mehmet",
        "gorunen_ad": "Mehmet",
        "eposta": "mehmet@ornek.local",
        "sirket": "Örnek Teknoloji",
        "gorev": "Yazılım Geliştirici",
        "rol": "kullanici",
        "sifre_ortam": "TOHUM_MEHMET_SIFRE",
        "varsayilan_sifre": "Mehmet1234!",
    },
)


def _hesap_sifresi(tanim: dict[str, str]) -> str:
    ortam_degeri = os.getenv(tanim["sifre_ortam"], "").strip()
    return ortam_degeri or tanim["varsayilan_sifre"]


def tohumla(sifirla: bool = False) -> None:
    semayi_guncelle()
    olusan_girisler: list[tuple[str, str, str]] = []
    sifirlanan_girisler: list[tuple[str, str, str]] = []

    with SessionLocal() as db:
        kullanicilar: dict[str, Kullanici] = {}
        for tanim in TOHUM_HESAPLARI:
            kullanici_adi = tanim["kullanici_adi"]
            sifre = _hesap_sifresi(tanim)
            kullanici = db.scalar(
                select(Kullanici).where(Kullanici.kullanici_adi == kullanici_adi)
            )
            if kullanici is None:
                kullanici = Kullanici(
                    kullanici_adi=kullanici_adi,
                    gorunen_ad=tanim["gorunen_ad"],
                    eposta=tanim["eposta"],
                    sirket=tanim["sirket"],
                    gorev=tanim["gorev"],
                    sifre_ozeti=sifre_ozeti_uret(sifre),
                    rol=tanim["rol"],
                )
                db.add(kullanici)
                olusan_girisler.append((kullanici_adi, sifre, tanim["rol"]))
            else:
                if not kullanici.gorunen_ad:
                    kullanici.gorunen_ad = tanim["gorunen_ad"]
                if not kullanici.eposta:
                    kullanici.eposta = tanim["eposta"]
                if not kullanici.sirket:
                    kullanici.sirket = tanim["sirket"]
                if not kullanici.gorev:
                    kullanici.gorev = tanim["gorev"]
                if sifirla:
                    kullanici.sifre_ozeti = sifre_ozeti_uret(sifre)
                    kullanici.rol = tanim["rol"]
                    sifirlanan_girisler.append((kullanici_adi, sifre, tanim["rol"]))
            kullanicilar[kullanici_adi] = kullanici

        db.flush()
        ayse = kullanicilar["ayse"]
        mehmet = kullanicilar["mehmet"]
        bugun = date.today()

        pano = db.scalar(select(Pano).where(Pano.ad == "Örnek Ekip Panosu"))
        if pano is None:
            pano = Pano(ad="Örnek Ekip Panosu", sahip_id=ayse.id)
            pano.uyeler.extend(
                [
                    PanoUye(kullanici_id=ayse.id),
                    PanoUye(kullanici_id=mehmet.id),
                ]
            )
            yapilacak = Sutun(ad="Yapılacak", sira=0)
            yapiliyor = Sutun(ad="Yapılıyor", sira=1)
            bitti = Sutun(ad="Bitti", sira=2)
            pano.sutunlar.extend([yapilacak, yapiliyor, bitti])

            kart_gereksinim = Kart(
                baslik="Gereksinimleri gözden geçir",
                aciklama="Proje şartnamesindeki zorunlu ve ek puan maddelerini doğrula.",
                sira=0,
                atanan_id=mehmet.id,
                son_tarih=bugun + timedelta(days=3),
                olusturan_id=ayse.id,
            )
            kart_ws = Kart(
                baslik="Canlı pano WebSocket entegrasyonu",
                aciklama="Kart taşındığında açık sekmelere anlık güncelleme ilet.",
                sira=1,
                herkese_atandi=True,
                son_tarih=bugun + timedelta(days=5),
                olusturan_id=ayse.id,
            )
            yapilacak.kartlar.extend([kart_gereksinim, kart_ws])

            kart_arayuz = Kart(
                baslik="Sürükle-bırak kart taşıma akışı",
                aciklama="İyimser güncelleme ve hata durumunda geri alma davranışını sına.",
                sira=0,
                atanan_id=ayse.id,
                son_tarih=bugun + timedelta(days=2),
                olusturan_id=mehmet.id,
            )
            kart_arayuz.yorumlar.append(
                KartYorumu(
                    kullanici_id=mehmet.id,
                    yazar_adi=mehmet.gosterim_adi,
                    mesaj="API tarafında sıra numaraları 0'dan boşluksuz yeniden hesaplanıyor.",
                )
            )
            yapiliyor.kartlar.append(kart_arayuz)

            bitti.kartlar.append(
                Kart(
                    baslik="Giriş sayfası",
                    aciklama="JWT kimlik doğrulama ve oturum koruma akışı tamamlandı.",
                    sira=0,
                    atanan_id=mehmet.id,
                    son_tarih=bugun - timedelta(days=1),
                    olusturan_id=ayse.id,
                )
            )
            db.add(pano)
            db.flush()

        iz_sayisi = db.scalar(
            select(func.count(DenetimIzi.id)).where(DenetimIzi.pano_id == pano.id)
        ) or 0
        if iz_sayisi == 0:
            db.add_all(
                [
                    DenetimIzi(
                        pano_id=pano.id,
                        kullanici_id=ayse.id,
                        kullanici_adi=ayse.gosterim_adi,
                        eylem="pano_olusturuldu",
                        aciklama=f"{ayse.gosterim_adi}, «{pano.ad}» panosunu oluşturdu",
                    ),
                    DenetimIzi(
                        pano_id=pano.id,
                        kullanici_id=ayse.id,
                        kullanici_adi=ayse.gosterim_adi,
                        eylem="uye_eklendi",
                        aciklama=f"{ayse.gosterim_adi}, {mehmet.gosterim_adi} kullanıcısını panoya üye olarak ekledi",
                    ),
                    DenetimIzi(
                        pano_id=pano.id,
                        kullanici_id=mehmet.id,
                        kullanici_adi=mehmet.gosterim_adi,
                        eylem="kart_eklendi",
                        aciklama=f"{mehmet.gosterim_adi}, «Yapılıyor» sütununa «Sürükle-bırak kart taşıma akışı» kartını ekledi",
                    ),
                    DenetimIzi(
                        pano_id=pano.id,
                        kullanici_id=ayse.id,
                        kullanici_adi=ayse.gosterim_adi,
                        eylem="kart_tasindi",
                        aciklama=f"{ayse.gosterim_adi}, «Giriş sayfası» kartını «Bitti» sütununa taşıdı",
                    ),
                ]
            )
        db.commit()

    if olusan_girisler:
        print("Yeni oluşturulan geliştirme hesapları:")
        for kullanici_adi, sifre, rol in olusan_girisler:
            print(f"  - {kullanici_adi} ({rol}) -> şifre: {sifre}")
    if sifirlanan_girisler:
        print("Şifresi sıfırlanan geliştirme hesapları:")
        for kullanici_adi, sifre, rol in sifirlanan_girisler:
            print(f"  - {kullanici_adi} ({rol}) -> şifre: {sifre}")
    if not olusan_girisler and not sifirlanan_girisler:
        print(
            "Geliştirme hesapları (yonetici, ayse, mehmet) zaten mevcut. "
            "Deneme şifrelerini varsayılana sıfırlamak için '--sifirla' bayrağını kullanabilirsiniz."
        )
    print("Örnek pano, sütunlar, kartlar ve denetim izi verileri hazır.")


def _komut_satiri() -> None:
    ayristirici = argparse.ArgumentParser(
        description="Kanban örnek kullanıcı, pano ve denetim izi tohumlama aracı."
    )
    ayristirici.add_argument(
        "--sifirla",
        action="store_true",
        help="Mevcut yonetici/ayse/mehmet hesaplarının şifrelerini geliştirme varsayılanlarına sıfırlar.",
    )
    argumanlar = ayristirici.parse_args()
    tohumla(sifirla=argumanlar.sifirla)


if __name__ == "__main__":
    _komut_satiri()
