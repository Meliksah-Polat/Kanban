# Kart eki testleri
# 12 - Dosya eklendiğinde ek listesinde göründüğünü doğrula.
# 25 - Ek listesinde dosya boyutunun doğru döndüğünü doğrula.


def test_dosya_eklendiginde_ek_listesinde_gorunur(istemci, yetkili_kullanici, pano_olustur):
    # 12 - Dosya eklendiğinde ek listesinde göründüğünü doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"])
    sutun_id = pano["sutunlar"][0]["id"]
    kart = istemci.post(
        f"/sutunlar/{sutun_id}/kartlar",
        json={"baslik": "Ekli Kart"},
        headers=yetkili_kullanici["headers"],
    ).json()

    yukle = istemci.post(
        f"/kartlar/{kart['id']}/ekler",
        files={"dosya": ("toplanti_notu.txt", "Toplantı özeti".encode("utf-8"), "text/plain")},
        headers=yetkili_kullanici["headers"],
    )
    assert yukle.status_code == 201
    ek_id = yukle.json()["id"]

    liste = istemci.get(f"/kartlar/{kart['id']}/ekler", headers=yetkili_kullanici["headers"])
    assert liste.status_code == 200
    ekler = liste.json()["items"]
    assert any(ek["id"] == ek_id and ek["dosyaAdi"] == "toplanti_notu.txt" for ek in ekler)


def test_ek_listesinde_dosya_boyutu_dogru_doner(istemci, yetkili_kullanici, pano_olustur):
    # 25 - Ek listesinde dosya boyutunun doğru döndüğünü doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"])
    sutun_id = pano["sutunlar"][0]["id"]
    kart = istemci.post(
        f"/sutunlar/{sutun_id}/kartlar",
        json={"baslik": "Boyut Testi Kartı"},
        headers=yetkili_kullanici["headers"],
    ).json()

    icerik = "Dosya boyutu kontrol metni — UTF-8 içerik.".encode("utf-8")
    yukle = istemci.post(
        f"/kartlar/{kart['id']}/ekler",
        files={"dosya": ("boyut.txt", icerik, "text/plain")},
        headers=yetkili_kullanici["headers"],
    )
    assert yukle.status_code == 201
    assert yukle.json()["boyut"] == len(icerik)

    liste = istemci.get(f"/kartlar/{kart['id']}/ekler", headers=yetkili_kullanici["headers"])
    assert liste.status_code == 200
    ekler = liste.json()["items"]
    assert len(ekler) == 1
    assert ekler[0]["boyut"] == len(icerik)
