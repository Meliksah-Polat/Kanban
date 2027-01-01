def test_kayit_basarili_201(istemci):
    cevap = istemci.post(
        "/auth/kayit",
        json={
            "kullaniciAdi": "ayse",
            "eposta": "ayse@ktu.edu.tr",
            "sifre": "Ayse1234!",
        },
    )
    assert cevap.status_code == 201
    kullanici = cevap.json()
    assert kullanici["kullaniciAdi"] == "ayse"
    assert kullanici["rol"] == "kullanici"
    # dikkat: cevapta ASLA şifre/özet alanı YER ALMAZ.
    assert "sifre" not in kullanici
    assert "sifreOzeti" not in kullanici
# END test_kayit_basarili


# BEGIN test_kayit_cakisma
def test_kayit_tekrar_kullanici_adi_409(istemci):
    veri = {
        "kullaniciAdi": "ayse",
        "eposta": "ayse@ktu.edu.tr",
        "sifre": "Ayse1234!",
    }
    ilk = istemci.post("/auth/kayit", json=veri)
    assert ilk.status_code == 201

    ikinci = istemci.post("/auth/kayit", json=veri)
    assert ikinci.status_code == 409
# END test_kayit_cakisma


# BEGIN test_giris_basarili
def test_giris_basarili_token_doner(istemci):
    istemci.post(
        "/auth/kayit",
        json={
            "kullaniciAdi": "ayse",
            "eposta": "ayse@ktu.edu.tr",
            "sifre": "Ayse1234!",
        },
    )

    cevap = istemci.post(
        "/auth/token",
        data={"username": "ayse", "password": "Ayse1234!"},
    )
    assert cevap.status_code == 200
    govde = cevap.json()
    assert govde["token_type"] == "bearer"
    assert isinstance(govde["access_token"], str) and govde["access_token"] != ""
# END test_giris_basarili


# BEGIN test_giris_hatali_sifre
def test_giris_yanlis_sifre_401(istemci):
    istemci.post(
        "/auth/kayit",
        json={
            "kullaniciAdi": "ayse",
            "eposta": "ayse@ktu.edu.tr",
            "sifre": "Ayse1234!",
        },
    )

    cevap = istemci.post(
        "/auth/token",
        data={"username": "ayse", "password": "Yanlis1234!"},
    )
    assert cevap.status_code == 401
# END test_giris_hatali_sifre


# BEGIN test_token_yok_401
def test_korumali_rota_token_olmadan_401(istemci):
    cevap = istemci.get("/auth/me")
    assert cevap.status_code == 401
# END test_token_yok_401


# BEGIN test_token_gecersiz_401
def test_korumali_rota_gecersiz_token_401(istemci):
    cevap = istemci.get(
        "/auth/me", headers={"Authorization": "Bearer gecersiz-bir-token"}
    )
    assert cevap.status_code == 401


def test_korumali_rota_token_olmadan_panolari_listeleme_401(istemci):
    cevap = istemci.get("/panolar")
    assert cevap.status_code == 401


def test_kendi_profili_guncellenir(istemci, yetkili_kullanici):
    cevap = istemci.patch(
        "/auth/me",
        json={
            "gorunenAd": "Ayşe Güncel",
            "eposta": "ayse.guncel@ktu.edu.tr",
            "sirket": "KTU",
            "gorev": "Ürün Sahibi",
        },
        headers=yetkili_kullanici["headers"],
    )
    assert cevap.status_code == 200
    assert cevap.json()["gorunenAd"] == "Ayşe Güncel"
    assert cevap.json()["eposta"] == "ayse.guncel@ktu.edu.tr"