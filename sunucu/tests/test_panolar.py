# Pano testleri
# 01 - Pano oluşturulduğunda varsayılan sütunları doğrula.
# 02 - Pano adını güncelledikten sonra yeni adı doğrula.
# 03 - Pano silindiğinde listeden kaldırıldığını doğrula.
# 16 - Pano listesi boşken boş liste döndüğünü doğrula.
# 17 - Pano detayında sütunların yer aldığını doğrula.


def test_pano_olusturuldugunda_varsayilan_sutunlar(istemci, yetkili_kullanici):
    # 01 - Pano oluşturulduğunda varsayılan sütunları doğrula.
    olustur = istemci.post(
        "/panolar",
        json={"ad": "Proje Panosu"},
        headers=yetkili_kullanici["headers"],
    )
    assert olustur.status_code == 201
    pano_id = olustur.json()["id"]

    detay = istemci.get(f"/panolar/{pano_id}", headers=yetkili_kullanici["headers"])
    assert detay.status_code == 200
    sutunlar = detay.json()["sutunlar"]
    assert [s["ad"] for s in sutunlar] == ["Yapılacak", "Yapılıyor", "Bitti"]
    assert [s["sira"] for s in sutunlar] == [0, 1, 2]


def test_pano_adini_guncelle(istemci, yetkili_kullanici, pano_olustur):
    # 02 - Pano adını güncelledikten sonra yeni adı doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"], ad="Eski Pano Adı")

    guncelle = istemci.patch(
        f"/panolar/{pano['id']}",
        json={"ad": "Yeni Pano Adı"},
        headers=yetkili_kullanici["headers"],
    )
    assert guncelle.status_code == 200
    assert guncelle.json()["ad"] == "Yeni Pano Adı"

    detay = istemci.get(f"/panolar/{pano['id']}", headers=yetkili_kullanici["headers"])
    assert detay.status_code == 200
    assert detay.json()["ad"] == "Yeni Pano Adı"


def test_pano_silindiginde_listeden_kaldirilir(istemci, yetkili_kullanici, pano_olustur):
    # 03 - Pano silindiğinde listeden kaldırıldığını doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"], ad="Silinecek Pano")

    sil = istemci.delete(f"/panolar/{pano['id']}", headers=yetkili_kullanici["headers"])
    assert sil.status_code == 204

    liste = istemci.get("/panolar", headers=yetkili_kullanici["headers"])
    assert liste.status_code == 200
    assert all(kayit["id"] != pano["id"] for kayit in liste.json())


def test_pano_listesi_bosken_bos_liste_doner(istemci, yetkili_kullanici):
    # 16 - Pano listesi boşken boş liste döndüğünü doğrula.
    yanit = istemci.get("/panolar", headers=yetkili_kullanici["headers"])
    assert yanit.status_code == 200
    assert yanit.json() == []


def test_pano_detayinda_sutunlar_yer_alir(istemci, yetkili_kullanici, pano_olustur):
    # 17 - Pano detayında sütunların yer aldığını doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"], ad="Detay Panosu")

    detay = istemci.get(f"/panolar/{pano['id']}", headers=yetkili_kullanici["headers"])
    assert detay.status_code == 200
    veri = detay.json()
    assert "sutunlar" in veri
    assert isinstance(veri["sutunlar"], list)
    assert len(veri["sutunlar"]) == 3
    for sutun in veri["sutunlar"]:
        assert sutun["panoId"] == pano["id"]
        assert "ad" in sutun
        assert "kartlar" in sutun


def test_pano_detayina_uye_olmayan_403(
    istemci, yetkili_kullanici, ikinci_kullanici, pano_olustur
):
    pano = pano_olustur(yetkili_kullanici["headers"], ad="Özel Pano")

    cevap = istemci.get(
        f"/panolar/{pano['id']}",
        headers=ikinci_kullanici["headers"],
    )
    assert cevap.status_code == 403


def test_pano_adini_sahip_olmayan_kullanici_guncelleyemez(
    istemci, yetkili_kullanici, ikinci_kullanici, pano_olustur
):
    pano = pano_olustur(yetkili_kullanici["headers"], ad="Ayşe'nin Panosu")
    cevap_uye = istemci.post(
        f"/panolar/{pano['id']}/uyeler",
        json={"kullaniciAdi": ikinci_kullanici["kullanici_adi"]},
        headers=yetkili_kullanici["headers"],
    )
    assert cevap_uye.status_code == 201

    cevap = istemci.patch(
        f"/panolar/{pano['id']}",
        json={"ad": "Yetkisiz Değişiklik"},
        headers=ikinci_kullanici["headers"],
    )
    assert cevap.status_code == 403


def test_pano_sahibi_olmayan_silemez(
    istemci, yetkili_kullanici, ikinci_kullanici, pano_olustur
):
    pano = pano_olustur(yetkili_kullanici["headers"], ad="Silinemez Pano")
    cevap_uye = istemci.post(
        f"/panolar/{pano['id']}/uyeler",
        json={"kullaniciAdi": ikinci_kullanici["kullanici_adi"]},
        headers=yetkili_kullanici["headers"],
    )
    assert cevap_uye.status_code == 201

    cevap = istemci.delete(
        f"/panolar/{pano['id']}",
        headers=ikinci_kullanici["headers"],
    )
    assert cevap.status_code == 403


def test_uye_ekleme_sahip_disinda_403(
    istemci, yetkili_kullanici, ikinci_kullanici, pano_olustur
):
    pano = pano_olustur(yetkili_kullanici["headers"], ad="Üyelik Pano")
    cevap_uye = istemci.post(
        f"/panolar/{pano['id']}/uyeler",
        json={"kullaniciAdi": ikinci_kullanici["kullanici_adi"]},
        headers=yetkili_kullanici["headers"],
    )
    assert cevap_uye.status_code == 201

    ucuncu = istemci.post(
        "/auth/kayit",
        json={
            "kullaniciAdi": "mehmet2",
            "eposta": "mehmet2@ktu.edu.tr",
            "sifre": "Mehmet1234!",
        },
    )
    assert ucuncu.status_code == 201

    cevap = istemci.post(
        f"/panolar/{pano['id']}/uyeler",
        json={"kullaniciAdi": "mehmet2"},
        headers=ikinci_kullanici["headers"],
    )
    assert cevap.status_code == 403


def test_normal_kullanici_yonetim_403(istemci, yetkili_kullanici):
    cevap = istemci.get(
        "/yonetim/kullanicilar",
        headers=yetkili_kullanici["headers"],
    )
    assert cevap.status_code == 403
