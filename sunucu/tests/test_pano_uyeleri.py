# Pano üyeleri testleri
# 36 - Yeni panoda sahibin üye listesinde olduğunu doğrula.
# 37 - Eklenen üyenin pano detayındaki listede göründüğünü doğrula.
# 38 - Çıkarılan üyenin listeden kaldırıldığını doğrula.


def test_yeni_panoda_sahip_uye_listesinde(yetkili_kullanici, pano_olustur):
    # 36 - Yeni panoda sahibin üye listesinde olduğunu doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"])

    uye_idleri = [u["kullaniciId"] for u in pano["uyeler"]]
    assert yetkili_kullanici["id"] in uye_idleri


def test_eklenen_uye_pano_detayinda_gorunur(istemci, yetkili_kullanici, ikinci_kullanici, pano_olustur):
    # 37 - Eklenen üyenin pano detayındaki listede göründüğünü doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"])

    ekle = istemci.post(
        f"/panolar/{pano['id']}/uyeler",
        json={"kullaniciAdi": ikinci_kullanici["kullanici_adi"]},
        headers=yetkili_kullanici["headers"],
    )
    assert ekle.status_code == 201
    assert ekle.json()["kullaniciId"] == ikinci_kullanici["id"]

    detay = istemci.get(f"/panolar/{pano['id']}", headers=yetkili_kullanici["headers"])
    assert detay.status_code == 200
    uye_idleri = [u["kullaniciId"] for u in detay.json()["uyeler"]]
    assert ikinci_kullanici["id"] in uye_idleri


def test_cikarilan_uye_listeden_kaldirilir(istemci, yetkili_kullanici, ikinci_kullanici, pano_olustur):
    # 38 - Çıkarılan üyenin listeden kaldırıldığını doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"])
    ekle = istemci.post(
        f"/panolar/{pano['id']}/uyeler",
        json={"kullaniciAdi": ikinci_kullanici["kullanici_adi"]},
        headers=yetkili_kullanici["headers"],
    )
    assert ekle.status_code == 201

    cikar = istemci.delete(
        f"/panolar/{pano['id']}/uyeler/{ikinci_kullanici['id']}",
        headers=yetkili_kullanici["headers"],
    )
    assert cikar.status_code == 204

    detay = istemci.get(f"/panolar/{pano['id']}", headers=yetkili_kullanici["headers"])
    assert detay.status_code == 200
    uye_idleri = [u["kullaniciId"] for u in detay.json()["uyeler"]]
    assert ikinci_kullanici["id"] not in uye_idleri
