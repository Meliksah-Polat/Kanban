# Kart tarihleri testleri
# 29 - Son tarih verilmeden oluşturulan kartı kontrol et.
# 30 - Son tarih kaldırıldığında alanın boş kaldığını doğrula.


def test_son_tarih_verilmeden_olusturulan_kart(istemci, yetkili_kullanici, pano_olustur):
    # 29 - Son tarih verilmeden oluşturulan kartı kontrol et.
    pano = pano_olustur(yetkili_kullanici["headers"])
    sutun_id = pano["sutunlar"][0]["id"]

    yanit = istemci.post(
        f"/sutunlar/{sutun_id}/kartlar",
        json={"baslik": "Tarihsiz Kart"},
        headers=yetkili_kullanici["headers"],
    )
    assert yanit.status_code == 201
    assert yanit.json()["sonTarih"] is None


def test_son_tarih_kaldirildiginda_alan_bos_kalir(istemci, yetkili_kullanici, pano_olustur):
    # 30 - Son tarih kaldırıldığında alanın boş kaldığını doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"])
    sutun_id = pano["sutunlar"][0]["id"]

    kart = istemci.post(
        f"/sutunlar/{sutun_id}/kartlar",
        json={"baslik": "Tarihi Silinecek Kart", "sonTarih": "2027-06-15"},
        headers=yetkili_kullanici["headers"],
    ).json()
    assert kart["sonTarih"] == "2027-06-15"

    guncelle = istemci.patch(
        f"/kartlar/{kart['id']}",
        json={"sonTarih": None},
        headers=yetkili_kullanici["headers"],
    )
    assert guncelle.status_code == 200
    assert guncelle.json()["sonTarih"] is None
