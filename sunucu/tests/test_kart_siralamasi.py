# Kart sıralaması testleri
# 31 - Yeni kartın sütunun sonuna eklendiğini doğrula.
# 32 - Kart başka sütuna taşınınca kaynak sırasının boşluksuz kaldığını doğrula.
# 33 - Hedef sütunda kart sıralarının boşluksuz olduğunu doğrula.


def test_yeni_kart_sutunun_sonuna_eklenir(istemci, yetkili_kullanici, pano_olustur):
    # 31 - Yeni kartın sütunun sonuna eklendiğini doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"])
    sutun_id = pano["sutunlar"][0]["id"]

    for beklenen_sira, baslik in enumerate(("İlk Kart", "İkinci Kart", "Son Kart")):
        yanit = istemci.post(
            f"/sutunlar/{sutun_id}/kartlar",
            json={"baslik": baslik},
            headers=yetkili_kullanici["headers"],
        )
        assert yanit.status_code == 201
        assert yanit.json()["sira"] == beklenen_sira

    detay = istemci.get(f"/panolar/{pano['id']}", headers=yetkili_kullanici["headers"]).json()
    kartlar = detay["sutunlar"][0]["kartlar"]
    assert kartlar[-1]["baslik"] == "Son Kart"
    assert [k["sira"] for k in kartlar] == [0, 1, 2]


def test_kart_tasininca_kaynak_sirasi_bosluksuz_kalir(istemci, yetkili_kullanici, pano_olustur):
    # 32 - Kart başka sütuna taşınınca kaynak sırasının boşluksuz kaldığını doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"])
    kaynak_id = pano["sutunlar"][0]["id"]
    hedef_id = pano["sutunlar"][1]["id"]

    olusanlar = [
        istemci.post(
            f"/sutunlar/{kaynak_id}/kartlar",
            json={"baslik": f"Kaynak {i}"},
            headers=yetkili_kullanici["headers"],
        ).json()
        for i in range(3)
    ]

    tasi = istemci.patch(
        f"/kartlar/{olusanlar[1]['id']}/tasi",
        json={"hedefSutunId": hedef_id, "yeniSira": 0},
        headers=yetkili_kullanici["headers"],
    )
    assert tasi.status_code == 200

    detay = istemci.get(f"/panolar/{pano['id']}", headers=yetkili_kullanici["headers"]).json()
    kaynak_kartlari = detay["sutunlar"][0]["kartlar"]
    assert [k["baslik"] for k in kaynak_kartlari] == ["Kaynak 0", "Kaynak 2"]
    assert [k["sira"] for k in kaynak_kartlari] == [0, 1]


def test_hedef_sutunda_kart_siralari_bosluksuz(istemci, yetkili_kullanici, pano_olustur):
    # 33 - Hedef sütunda kart sıralarının boşluksuz olduğunu doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"])
    kaynak_id = pano["sutunlar"][0]["id"]
    hedef_id = pano["sutunlar"][1]["id"]

    tasinacak = istemci.post(
        f"/sutunlar/{kaynak_id}/kartlar",
        json={"baslik": "Araya Girecek Kart"},
        headers=yetkili_kullanici["headers"],
    ).json()

    for baslik in ("Hedef 1", "Hedef 2"):
        istemci.post(
            f"/sutunlar/{hedef_id}/kartlar",
            json={"baslik": baslik},
            headers=yetkili_kullanici["headers"],
        )

    tasi = istemci.patch(
        f"/kartlar/{tasinacak['id']}/tasi",
        json={"hedefSutunId": hedef_id, "yeniSira": 1},
        headers=yetkili_kullanici["headers"],
    )
    assert tasi.status_code == 200

    detay = istemci.get(f"/panolar/{pano['id']}", headers=yetkili_kullanici["headers"]).json()
    hedef_kartlari = detay["sutunlar"][1]["kartlar"]
    assert [k["baslik"] for k in hedef_kartlari] == ["Hedef 1", "Araya Girecek Kart", "Hedef 2"]
    assert [k["sira"] for k in hedef_kartlari] == [0, 1, 2]
