# Bildirim testleri
# 13 - Kart ataması sonrası bildirimin oluştuğunu doğrula.
# 14 - Bildirim okundu işaretlendiğinde durumunu doğrula.
# 24 - Okunmamış bildirim sayısının güncellendiğini doğrula.


def test_kart_atamasi_sonrasi_bildirim_olusur(
    istemci, yetkili_kullanici, ikinci_kullanici, pano_olustur
):
    # 13 - Kart ataması sonrası bildirimin oluştuğunu doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"], ad="Bildirim Panosu")
    istemci.post(
        f"/panolar/{pano['id']}/uyeler",
        json={"kullaniciAdi": ikinci_kullanici["kullanici_adi"]},
        headers=yetkili_kullanici["headers"],
    )
    sutun_id = pano["sutunlar"][0]["id"]
    kart = istemci.post(
        f"/sutunlar/{sutun_id}/kartlar",
        json={"baslik": "Atama Görevi"},
        headers=yetkili_kullanici["headers"],
    ).json()

    # Önceki bildirimleri temizle ve kart ataması yap
    istemci.patch("/bildirimler/tumunu-oku", headers=ikinci_kullanici["headers"])

    atama = istemci.patch(
        f"/kartlar/{kart['id']}",
        json={"atananId": ikinci_kullanici["id"]},
        headers=yetkili_kullanici["headers"],
    )
    assert atama.status_code == 200

    bildirimler = istemci.get("/bildirimler", headers=ikinci_kullanici["headers"])
    assert bildirimler.status_code == 200
    veri = bildirimler.json()
    assert veri["okunmamisSayisi"] == 1
    assert len(veri["items"]) == 1
    assert veri["items"][0]["kartId"] == kart["id"]
    assert veri["items"][0]["okundu"] is False


def test_bildirim_okundu_isaretlendiginde_durumu(
    istemci, yetkili_kullanici, ikinci_kullanici, pano_olustur
):
    # 14 - Bildirim okundu işaretlendiğinde durumunu doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"])
    istemci.post(
        f"/panolar/{pano['id']}/uyeler",
        json={"kullaniciAdi": ikinci_kullanici["kullanici_adi"]},
        headers=yetkili_kullanici["headers"],
    )

    liste_once = istemci.get("/bildirimler", headers=ikinci_kullanici["headers"]).json()
    assert len(liste_once["items"]) == 1
    bildirim_id = liste_once["items"][0]["id"]

    oku = istemci.patch(
        f"/bildirimler/{bildirim_id}",
        headers=ikinci_kullanici["headers"],
    )
    assert oku.status_code == 204

    liste_sonra = istemci.get("/bildirimler", headers=ikinci_kullanici["headers"]).json()
    assert all(b["id"] != bildirim_id for b in liste_sonra["items"])
    assert liste_sonra["okunmamisSayisi"] == 0


def test_okunmamis_bildirim_sayisi_guncellenir(
    istemci, yetkili_kullanici, ikinci_kullanici, pano_olustur
):
    # 24 - Okunmamış bildirim sayısının güncellendiğini doğrula.
    baslangic = istemci.get("/bildirimler", headers=ikinci_kullanici["headers"]).json()
    assert baslangic["okunmamisSayisi"] == 0

    pano = pano_olustur(yetkili_kullanici["headers"])
    istemci.post(
        f"/panolar/{pano['id']}/uyeler",
        json={"kullaniciAdi": ikinci_kullanici["kullanici_adi"]},
        headers=yetkili_kullanici["headers"],
    )
    sutun_id = pano["sutunlar"][0]["id"]
    istemci.post(
        f"/sutunlar/{sutun_id}/kartlar",
        json={"baslik": "Yeni Bildirim Kartı"},
        headers=yetkili_kullanici["headers"],
    )

    iki_bildirim = istemci.get("/bildirimler", headers=ikinci_kullanici["headers"]).json()
    assert iki_bildirim["okunmamisSayisi"] == 2

    ilk_id = iki_bildirim["items"][0]["id"]
    istemci.patch(f"/bildirimler/{ilk_id}", headers=ikinci_kullanici["headers"])

    bir_kalan = istemci.get("/bildirimler", headers=ikinci_kullanici["headers"]).json()
    assert bir_kalan["okunmamisSayisi"] == 1
