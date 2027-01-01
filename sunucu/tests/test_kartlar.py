# Kart testleri
# 06 - Kart oluşturulduğunda başlık ve açıklamayı doğrula.
# 07 - Kart güncellendiğinde yeni bilgileri doğrula.
# 08 - Kart başka sütuna taşındığında hedef sütunu doğrula.
# 09 - Kart silindiğinde sütundan kaldırıldığını doğrula.
# 19 - Aynı sütunda kart sırası değiştiğinde sıralamanın korunduğunu doğrula.
# 20 - Kartın son tarihi güncellendiğinde yeni tarihi doğrula.
# 21 - Bana atanan kartların son tarihe göre sıralandığını doğrula.
# 22 - Kart oluşturulunca sütundaki kart listesinde göründüğünü doğrula.


def test_kart_olusturuldugunda_baslik_ve_aciklama(istemci, yetkili_kullanici, pano_olustur):
    # 06 - Kart oluşturulduğunda başlık ve açıklamayı doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"])
    sutun_id = pano["sutunlar"][0]["id"]

    yanit = istemci.post(
        f"/sutunlar/{sutun_id}/kartlar",
        json={"baslik": "Veritabanı şeması", "aciklama": "Tabloları ve indeksleri oluştur"},
        headers=yetkili_kullanici["headers"],
    )
    assert yanit.status_code == 201
    kart = yanit.json()
    assert kart["baslik"] == "Veritabanı şeması"
    assert kart["aciklama"] == "Tabloları ve indeksleri oluştur"


def test_kart_guncellendiginde_yeni_bilgiler(istemci, yetkili_kullanici, pano_olustur):
    # 07 - Kart güncellendiğinde yeni bilgileri doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"])
    sutun_id = pano["sutunlar"][0]["id"]
    olustur = istemci.post(
        f"/sutunlar/{sutun_id}/kartlar",
        json={"baslik": "İlk Başlık", "aciklama": "İlk açıklama"},
        headers=yetkili_kullanici["headers"],
    )
    kart_id = olustur.json()["id"]

    guncelle = istemci.patch(
        f"/kartlar/{kart_id}",
        json={"baslik": "Güncellenmiş Başlık", "aciklama": "Güncellenmiş açıklama"},
        headers=yetkili_kullanici["headers"],
    )
    assert guncelle.status_code == 200
    guncel = guncelle.json()
    assert guncel["baslik"] == "Güncellenmiş Başlık"
    assert guncel["aciklama"] == "Güncellenmiş açıklama"


def test_kart_baska_sutuna_tasindiginda_hedef_sutun(istemci, yetkili_kullanici, pano_olustur):
    # 08 - Kart başka sütuna taşındığında hedef sütunu doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"])
    kaynak_sutun_id = pano["sutunlar"][0]["id"]
    hedef_sutun_id = pano["sutunlar"][1]["id"]

    olustur = istemci.post(
        f"/sutunlar/{kaynak_sutun_id}/kartlar",
        json={"baslik": "Taşınacak Kart"},
        headers=yetkili_kullanici["headers"],
    )
    kart_id = olustur.json()["id"]

    tasi = istemci.patch(
        f"/kartlar/{kart_id}/tasi",
        json={"hedefSutunId": hedef_sutun_id, "yeniSira": 0},
        headers=yetkili_kullanici["headers"],
    )
    assert tasi.status_code == 200
    assert tasi.json()["sutunId"] == hedef_sutun_id

    detay = istemci.get(f"/panolar/{pano['id']}", headers=yetkili_kullanici["headers"]).json()
    kaynak_kartlar = detay["sutunlar"][0]["kartlar"]
    hedef_kartlar = detay["sutunlar"][1]["kartlar"]
    assert all(k["id"] != kart_id for k in kaynak_kartlar)
    assert any(k["id"] == kart_id for k in hedef_kartlar)


def test_kart_silindiginde_sutundan_kaldirilir(istemci, yetkili_kullanici, pano_olustur):
    # 09 - Kart silindiğinde sütundan kaldırıldığını doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"])
    sutun_id = pano["sutunlar"][0]["id"]
    olustur = istemci.post(
        f"/sutunlar/{sutun_id}/kartlar",
        json={"baslik": "Silinecek Kart"},
        headers=yetkili_kullanici["headers"],
    )
    kart_id = olustur.json()["id"]

    sil = istemci.delete(f"/kartlar/{kart_id}", headers=yetkili_kullanici["headers"])
    assert sil.status_code == 204

    detay = istemci.get(f"/panolar/{pano['id']}", headers=yetkili_kullanici["headers"]).json()
    sutun_kartlari = detay["sutunlar"][0]["kartlar"]
    assert all(k["id"] != kart_id for k in sutun_kartlari)


def test_ayni_sutunda_kart_sirasi_degistiginde_siralama_korunur(istemci, yetkili_kullanici, pano_olustur):
    # 19 - Aynı sütunda kart sırası değiştiğinde sıralamanın korunduğunu doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"])
    sutun_id = pano["sutunlar"][0]["id"]

    kartlar = []
    for baslik in ("Kart 1", "Kart 2", "Kart 3"):
        yanit = istemci.post(
            f"/sutunlar/{sutun_id}/kartlar",
            json={"baslik": baslik},
            headers=yetkili_kullanici["headers"],
        )
        assert yanit.status_code == 201
        kartlar.append(yanit.json())

    tasi = istemci.patch(
        f"/kartlar/{kartlar[2]['id']}/tasi",
        json={"hedefSutunId": sutun_id, "yeniSira": 0},
        headers=yetkili_kullanici["headers"],
    )
    assert tasi.status_code == 200

    detay = istemci.get(f"/panolar/{pano['id']}", headers=yetkili_kullanici["headers"]).json()
    sutun_kartlari = detay["sutunlar"][0]["kartlar"]
    assert [k["baslik"] for k in sutun_kartlari] == ["Kart 3", "Kart 1", "Kart 2"]
    assert [k["sira"] for k in sutun_kartlari] == [0, 1, 2]


def test_kartin_son_tarihi_guncellendiginde_yeni_tarih(istemci, yetkili_kullanici, pano_olustur):
    # 20 - Kartın son tarihi güncellendiğinde yeni tarihi doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"])
    sutun_id = pano["sutunlar"][0]["id"]
    olustur = istemci.post(
        f"/sutunlar/{sutun_id}/kartlar",
        json={"baslik": "Tarihli Kart", "sonTarih": "2027-02-01"},
        headers=yetkili_kullanici["headers"],
    )
    kart_id = olustur.json()["id"]

    guncelle = istemci.patch(
        f"/kartlar/{kart_id}",
        json={"sonTarih": "2027-03-15"},
        headers=yetkili_kullanici["headers"],
    )
    assert guncelle.status_code == 200
    assert guncelle.json()["sonTarih"] == "2027-03-15"


def test_bana_atanan_kartlar_son_tarihe_gore_siralanir(istemci, yetkili_kullanici, pano_olustur):
    # 21 - Bana atanan kartların son tarihe göre sıralandığını doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"])
    sutun_id = pano["sutunlar"][0]["id"]

    for baslik, tarih in (
        ("Uzak Görev", "2027-05-20"),
        ("Yakın Görev", "2027-01-15"),
        ("Orta Görev", "2027-03-10"),
    ):
        yanit = istemci.post(
            f"/sutunlar/{sutun_id}/kartlar",
            json={
                "baslik": baslik,
                "atananId": yetkili_kullanici["id"],
                "sonTarih": tarih,
            },
            headers=yetkili_kullanici["headers"],
        )
        assert yanit.status_code == 201

    atananlar = istemci.get("/kartlar/bana-atananlar", headers=yetkili_kullanici["headers"])
    assert atananlar.status_code == 200
    veri = atananlar.json()
    assert [k["baslik"] for k in veri] == ["Yakın Görev", "Orta Görev", "Uzak Görev"]
    assert [k["sonTarih"] for k in veri] == ["2027-01-15", "2027-03-10", "2027-05-20"]


def test_kart_olusturulunca_sutundaki_kart_listesinde_gorunur(istemci, yetkili_kullanici, pano_olustur):
    # 22 - Kart oluşturulunca sütundaki kart listesinde göründüğünü doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"])
    sutun_id = pano["sutunlar"][0]["id"]

    olustur = istemci.post(
        f"/sutunlar/{sutun_id}/kartlar",
        json={"baslik": "Listede Görünecek Kart"},
        headers=yetkili_kullanici["headers"],
    )
    assert olustur.status_code == 201
    kart_id = olustur.json()["id"]

    detay = istemci.get(f"/panolar/{pano['id']}", headers=yetkili_kullanici["headers"]).json()
    sutun_kartlari = detay["sutunlar"][0]["kartlar"]
    assert any(k["id"] == kart_id and k["baslik"] == "Listede Görünecek Kart" for k in sutun_kartlari)


def test_pano_uyesi_olmayan_kart_guncelleyemez(
    istemci, yetkili_kullanici, ikinci_kullanici, pano_olustur
):
    pano = pano_olustur(yetkili_kullanici["headers"], ad="Kart Pano")
    sutun_id = pano["sutunlar"][0]["id"]
    olustur = istemci.post(
        f"/sutunlar/{sutun_id}/kartlar",
        json={"baslik": "Korunan Kart"},
        headers=yetkili_kullanici["headers"],
    )
    assert olustur.status_code == 201
    kart_id = olustur.json()["id"]

    cevap = istemci.patch(
        f"/kartlar/{kart_id}",
        json={"baslik": "Yetkisiz Başlık"},
        headers=ikinci_kullanici["headers"],
    )
    assert cevap.status_code == 403
