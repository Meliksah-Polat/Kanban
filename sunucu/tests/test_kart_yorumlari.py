# Kart yorumu testleri
# 10 - Kart yorumu eklendiğinde içeriğini doğrula.
# 11 - Yorum silindiğinde listeden kaldırıldığını doğrula.


def test_kart_yorumu_eklendiginde_icerigi(istemci, yetkili_kullanici, pano_olustur):
    # 10 - Kart yorumu eklendiğinde içeriğini doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"])
    sutun_id = pano["sutunlar"][0]["id"]
    kart = istemci.post(
        f"/sutunlar/{sutun_id}/kartlar",
        json={"baslik": "Yorumlu Kart"},
        headers=yetkili_kullanici["headers"],
    ).json()

    ekle = istemci.post(
        f"/kartlar/{kart['id']}/yorumlar",
        json={"mesaj": "Bu kart için ilk yorum."},
        headers=yetkili_kullanici["headers"],
    )
    assert ekle.status_code == 201
    assert ekle.json()["mesaj"] == "Bu kart için ilk yorum."

    liste = istemci.get(f"/kartlar/{kart['id']}/yorumlar", headers=yetkili_kullanici["headers"])
    assert liste.status_code == 200
    yorumlar = liste.json()["items"]
    assert len(yorumlar) == 1
    assert yorumlar[0]["mesaj"] == "Bu kart için ilk yorum."


def test_yorum_silindiginde_listeden_kaldirilir(istemci, yetkili_kullanici, pano_olustur):
    # 11 - Yorum silindiğinde listeden kaldırıldığını doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"])
    sutun_id = pano["sutunlar"][0]["id"]
    kart = istemci.post(
        f"/sutunlar/{sutun_id}/kartlar",
        json={"baslik": "Yorumu Silinecek Kart"},
        headers=yetkili_kullanici["headers"],
    ).json()
    yorum = istemci.post(
        f"/kartlar/{kart['id']}/yorumlar",
        json={"mesaj": "Silinecek yorum"},
        headers=yetkili_kullanici["headers"],
    ).json()

    sil = istemci.delete(
        f"/kartlar/{kart['id']}/yorumlar/{yorum['id']}",
        headers=yetkili_kullanici["headers"],
    )
    assert sil.status_code == 204

    liste = istemci.get(f"/kartlar/{kart['id']}/yorumlar", headers=yetkili_kullanici["headers"])
    assert liste.status_code == 200
    assert liste.json()["items"] == []
