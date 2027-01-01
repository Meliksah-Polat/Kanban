# Sütun sıralaması testleri
# 34 - Yeni sütunun sırasını doğrula.
# 35 - Sütun silindiğinde kalan sütunların sırasını kontrol et.


def test_yeni_sutunun_sirasi(istemci, yetkili_kullanici, pano_olustur):
    # 34 - Yeni sütunun sırasını doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"])

    ilk_eklenen = istemci.post(
        f"/panolar/{pano['id']}/sutunlar",
        json={"ad": "İnceleme"},
        headers=yetkili_kullanici["headers"],
    )
    assert ilk_eklenen.status_code == 201
    assert ilk_eklenen.json()["sira"] == 3

    ikinci_eklenen = istemci.post(
        f"/panolar/{pano['id']}/sutunlar",
        json={"ad": "Arşiv"},
        headers=yetkili_kullanici["headers"],
    )
    assert ikinci_eklenen.status_code == 201
    assert ikinci_eklenen.json()["sira"] == 4


def test_sutun_silindiginde_kalan_sutunlarin_sirasi(istemci, yetkili_kullanici, pano_olustur):
    # 35 - Sütun silindiğinde kalan sütunların sırasını kontrol et.
    pano = pano_olustur(yetkili_kullanici["headers"])
    orta_sutun_id = pano["sutunlar"][1]["id"]  # "Yapılıyor" (sıra 1)

    sil = istemci.delete(
        f"/sutunlar/{orta_sutun_id}",
        headers=yetkili_kullanici["headers"],
    )
    assert sil.status_code == 204

    detay = istemci.get(f"/panolar/{pano['id']}", headers=yetkili_kullanici["headers"])
    assert detay.status_code == 200
    kalan_sutunlar = detay.json()["sutunlar"]
    assert [s["ad"] for s in kalan_sutunlar] == ["Yapılacak", "Bitti"]
    assert [s["sira"] for s in kalan_sutunlar] == [0, 1]
