# Kart atama testleri
# 26 - Kart bir üyeye atandığında atanan kişinin kaydedildiğini doğrula.
# 27 - Kart herkese atandığında ilgili alanın güncellendiğini doğrula.
# 28 - Kartın ataması kaldırıldığında atanan alanının temizlendiğini doğrula.


def test_kart_bir_uyeye_atandiginda_atanan_kaydedilir(
    istemci, yetkili_kullanici, ikinci_kullanici, pano_olustur
):
    # 26 - Kart bir üyeye atandığında atanan kişinin kaydedildiğini doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"])
    istemci.post(
        f"/panolar/{pano['id']}/uyeler",
        json={"kullaniciAdi": ikinci_kullanici["kullanici_adi"]},
        headers=yetkili_kullanici["headers"],
    )
    sutun_id = pano["sutunlar"][0]["id"]
    kart = istemci.post(
        f"/sutunlar/{sutun_id}/kartlar",
        json={"baslik": "Üyeye Atanacak Kart"},
        headers=yetkili_kullanici["headers"],
    ).json()

    guncelle = istemci.patch(
        f"/kartlar/{kart['id']}",
        json={"atananId": ikinci_kullanici["id"]},
        headers=yetkili_kullanici["headers"],
    )
    assert guncelle.status_code == 200
    veri = guncelle.json()
    assert veri["atananId"] == ikinci_kullanici["id"]
    assert veri["herkeseAtandi"] is False


def test_kart_herkese_atandiginda_ilgili_alan_guncellenir(istemci, yetkili_kullanici, pano_olustur):
    # 27 - Kart herkese atandığında ilgili alanın güncellendiğini doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"])
    sutun_id = pano["sutunlar"][0]["id"]
    kart = istemci.post(
        f"/sutunlar/{sutun_id}/kartlar",
        json={"baslik": "Ortak Görev", "atananId": yetkili_kullanici["id"]},
        headers=yetkili_kullanici["headers"],
    ).json()

    guncelle = istemci.patch(
        f"/kartlar/{kart['id']}",
        json={"herkeseAtandi": True},
        headers=yetkili_kullanici["headers"],
    )
    assert guncelle.status_code == 200
    veri = guncelle.json()
    assert veri["herkeseAtandi"] is True
    assert veri["atananId"] is None


def test_kartin_atamasi_kaldirildiginda_atanan_temizlenir(istemci, yetkili_kullanici, pano_olustur):
    # 28 - Kartın ataması kaldırıldığında atanan alanının temizlendiğini doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"])
    sutun_id = pano["sutunlar"][0]["id"]
    kart = istemci.post(
        f"/sutunlar/{sutun_id}/kartlar",
        json={"baslik": "Ataması Kaldırılacak Kart", "atananId": yetkili_kullanici["id"]},
        headers=yetkili_kullanici["headers"],
    ).json()
    assert kart["atananId"] == yetkili_kullanici["id"]

    guncelle = istemci.patch(
        f"/kartlar/{kart['id']}",
        json={"atananId": None},
        headers=yetkili_kullanici["headers"],
    )
    assert guncelle.status_code == 200
    veri = guncelle.json()
    assert veri["atananId"] is None
    assert veri["herkeseAtandi"] is False
