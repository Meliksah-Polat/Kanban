# Pano işlem geçmişi testleri
# 15 - Pano oluşturulduğunda işlem geçmişine kayıt eklendiğini doğrula.


def test_pano_olusturuldugunda_islem_gecmisine_kayit_eklenir(istemci, yetkili_kullanici):
    # 15 - Pano oluşturulduğunda işlem geçmişine kayıt eklendiğini doğrula.
    olustur = istemci.post(
        "/panolar",
        json={"ad": "Denetim Panosu"},
        headers=yetkili_kullanici["headers"],
    )
    assert olustur.status_code == 201
    pano_id = olustur.json()["id"]

    gecmis = istemci.get(
        f"/panolar/{pano_id}/denetim-izi",
        headers=yetkili_kullanici["headers"],
    )
    assert gecmis.status_code == 200
    veri = gecmis.json()
    assert veri["toplam"] == 1
    assert len(veri["items"]) == 1
    assert veri["items"][0]["eylem"] == "pano_olusturuldu"
    assert "Denetim Panosu" in veri["items"][0]["aciklama"]
