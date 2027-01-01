# Atanan kart listesi testleri
# 39 - Birden fazla panodaki atanmış kartların listelendiğini doğrula.
# 40 - Son tarihi olmayan kartların listenin sonunda yer aldığını doğrula.
# 41 - Atanmış kart cevabında pano ve sütun adlarını doğrula.


def test_birden_fazla_panodaki_atanmis_kartlar_listelenir(istemci, yetkili_kullanici, pano_olustur):
    # 39 - Birden fazla panodaki atanmış kartların listelendiğini doğrula.
    pano_1 = pano_olustur(yetkili_kullanici["headers"], ad="Birinci Pano")
    pano_2 = pano_olustur(yetkili_kullanici["headers"], ad="İkinci Pano")

    kart_1 = istemci.post(
        f"/sutunlar/{pano_1['sutunlar'][0]['id']}/kartlar",
        json={"baslik": "Birinci Pano Görevi", "atananId": yetkili_kullanici["id"]},
        headers=yetkili_kullanici["headers"],
    ).json()
    kart_2 = istemci.post(
        f"/sutunlar/{pano_2['sutunlar'][1]['id']}/kartlar",
        json={"baslik": "İkinci Pano Görevi", "atananId": yetkili_kullanici["id"]},
        headers=yetkili_kullanici["headers"],
    ).json()

    yanit = istemci.get("/kartlar/bana-atananlar", headers=yetkili_kullanici["headers"])
    assert yanit.status_code == 200
    atananlar = yanit.json()
    kart_idleri = {k["id"] for k in atananlar}
    pano_idleri = {k["panoId"] for k in atananlar}
    assert {kart_1["id"], kart_2["id"]} == kart_idleri
    assert {pano_1["id"], pano_2["id"]} == pano_idleri


def test_son_tarihi_olmayan_kartlar_listenin_sonunda(istemci, yetkili_kullanici, pano_olustur):
    # 40 - Son tarihi olmayan kartların listenin sonunda yer aldığını doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"])
    sutun_id = pano["sutunlar"][0]["id"]

    istemci.post(
        f"/sutunlar/{sutun_id}/kartlar",
        json={"baslik": "Tarihsiz Görev", "atananId": yetkili_kullanici["id"]},
        headers=yetkili_kullanici["headers"],
    )
    istemci.post(
        f"/sutunlar/{sutun_id}/kartlar",
        json={
            "baslik": "Geç Tarihli Görev",
            "atananId": yetkili_kullanici["id"],
            "sonTarih": "2027-04-20",
        },
        headers=yetkili_kullanici["headers"],
    )
    istemci.post(
        f"/sutunlar/{sutun_id}/kartlar",
        json={
            "baslik": "Erken Tarihli Görev",
            "atananId": yetkili_kullanici["id"],
            "sonTarih": "2027-01-10",
        },
        headers=yetkili_kullanici["headers"],
    )

    yanit = istemci.get("/kartlar/bana-atananlar", headers=yetkili_kullanici["headers"])
    assert yanit.status_code == 200
    atananlar = yanit.json()
    assert [k["baslik"] for k in atananlar] == [
        "Erken Tarihli Görev",
        "Geç Tarihli Görev",
        "Tarihsiz Görev",
    ]
    assert atananlar[-1]["sonTarih"] is None


def test_atanmis_kart_cevabinda_pano_ve_sutun_adlari(istemci, yetkili_kullanici, pano_olustur):
    # 41 - Atanmış kart cevabında pano ve sütun adlarını doğrula.
    pano = pano_olustur(yetkili_kullanici["headers"], ad="Ürün Geliştirme")
    yapiliyor_sutun = pano["sutunlar"][1]  # "Yapılıyor"

    istemci.post(
        f"/sutunlar/{yapiliyor_sutun['id']}/kartlar",
        json={"baslik": "Test Senaryoları", "atananId": yetkili_kullanici["id"]},
        headers=yetkili_kullanici["headers"],
    )

    yanit = istemci.get("/kartlar/bana-atananlar", headers=yetkili_kullanici["headers"])
    assert yanit.status_code == 200
    atananlar = yanit.json()
    assert len(atananlar) == 1
    assert atananlar[0]["panoAdi"] == "Ürün Geliştirme"
    assert atananlar[0]["sutunAdi"] == "Yapılıyor"
