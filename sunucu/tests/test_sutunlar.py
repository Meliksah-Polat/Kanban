# Sütun testleri
# 04 - Panoya sütun eklenince listede göründüğünü doğrula.
# 05 - Sütun sırası değişince yeni sırayı doğrula.
# 18 - Sütun adı güncellendiğinde pano detayındaki adı doğrula.


def test_panoya_sutun_eklenince_listede_gorunur(istemci, yetkili_kullanici, pano_olustur):
    # 04 - Panoya sütun eklenince listede göründüğünü doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"])

    ekle = istemci.post(
        f"/panolar/{pano['id']}/sutunlar",
        json={"ad": "Test Aşaması"},
        headers=yetkili_kullanici["headers"],
    )
    assert ekle.status_code == 201
    eklenen_id = ekle.json()["id"]

    detay = istemci.get(f"/panolar/{pano['id']}", headers=yetkili_kullanici["headers"])
    assert detay.status_code == 200
    sutunlar = detay.json()["sutunlar"]
    assert any(s["id"] == eklenen_id and s["ad"] == "Test Aşaması" for s in sutunlar)


def test_sutun_sirasi_degisince_yeni_sira(istemci, yetkili_kullanici, pano_olustur):
    # 05 - Sütun sırası değişince yeni sırayı doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"])
    son_sutun = pano["sutunlar"][2]  # "Bitti" (sıra 2)

    guncelle = istemci.patch(
        f"/sutunlar/{son_sutun['id']}",
        json={"sira": 0},
        headers=yetkili_kullanici["headers"],
    )
    assert guncelle.status_code == 200
    assert guncelle.json()["sira"] == 0

    detay = istemci.get(f"/panolar/{pano['id']}", headers=yetkili_kullanici["headers"])
    assert detay.status_code == 200
    sutunlar = detay.json()["sutunlar"]
    assert [s["ad"] for s in sutunlar] == ["Bitti", "Yapılacak", "Yapılıyor"]
    assert [s["sira"] for s in sutunlar] == [0, 1, 2]


def test_sutun_adi_guncellendiginde_pano_detayindaki_adi(istemci, yetkili_kullanici, pano_olustur):
    # 18 - Sütun adı güncellendiğinde pano detayındaki adı doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"])
    hedef_sutun = pano["sutunlar"][0]

    guncelle = istemci.patch(
        f"/sutunlar/{hedef_sutun['id']}",
        json={"ad": "Bekleyen İşler"},
        headers=yetkili_kullanici["headers"],
    )
    assert guncelle.status_code == 200

    detay = istemci.get(f"/panolar/{pano['id']}", headers=yetkili_kullanici["headers"])
    assert detay.status_code == 200
    guncel_sutun = next(s for s in detay.json()["sutunlar"] if s["id"] == hedef_sutun["id"])
    assert guncel_sutun["ad"] == "Bekleyen İşler"
