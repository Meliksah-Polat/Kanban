import json
import math
import os
import re
import threading
import time
from collections import deque
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Form, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from . import canli_pano
from .config import settings
from .database import get_db
from .models import Kullanici
from .routers import bildirimler, kartlar, kart_ekleri, kart_yorumlari, panolar, yonetim
from .schemas import KayitIstek, KullaniciCevap, KullaniciGuncelleIstek, TokenCevap
from .security import aktif_kullanici_getir, erisim_tokeni_uret, sifre_dogrula, sifre_ozeti_uret
from .sema_guncelle import semayi_guncelle

EK_YUKLEME_YOLU = re.compile(r"^/kartlar/\d+/ekler/?$")
MAKS_EK_ISTEK_BOYUTU = kart_ekleri.EN_BUYUK_DOSYA + 1024 * 1024


class _GovdeCokBuyuk(Exception):
    pass


class EkBoyutSiniriMiddleware:
    """Multipart ayrıştırmadan önce aşırı büyük ek yükleme gövdelerini keser."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if (
            scope.get("type") != "http"
            or scope.get("method") != "POST"
            or not EK_YUKLEME_YOLU.fullmatch(scope.get("path", ""))
        ):
            await self.app(scope, receive, send)
            return

        uzunluk_degerleri: list[int] = []
        for ad, deger in scope.get("headers", []):
            if ad.lower() == b"content-length":
                try:
                    uzunluk = int(deger.decode("ascii"))
                except (UnicodeDecodeError, ValueError):
                    await self._json_hata(send, 400, "Geçersiz Content-Length başlığı.")
                    return
                if uzunluk < 0:
                    await self._json_hata(send, 400, "Geçersiz Content-Length başlığı.")
                    return
                uzunluk_degerleri.append(uzunluk)
        if len(set(uzunluk_degerleri)) > 1:
            await self._json_hata(send, 400, "Çelişkili Content-Length başlıkları.")
            return
        if uzunluk_degerleri and uzunluk_degerleri[0] > MAKS_EK_ISTEK_BOYUTU:
            await self._json_hata(send, 413, "Dosya 10 MB sınırını aşamaz.")
            return

        okunan = 0
        boyut_asildi = False
        yanit_basladi = False

        async def sinirli_receive():
            nonlocal okunan, boyut_asildi
            mesaj = await receive()
            if mesaj.get("type") == "http.request":
                okunan += len(mesaj.get("body", b""))
                if okunan > MAKS_EK_ISTEK_BOYUTU:
                    boyut_asildi = True
                    raise _GovdeCokBuyuk()
            return mesaj

        async def izlenen_send(mesaj):
            nonlocal yanit_basladi
            if boyut_asildi:
                return
            if mesaj.get("type") == "http.response.start":
                yanit_basladi = True
            await send(mesaj)

        try:
            await self.app(scope, sinirli_receive, izlenen_send)
        except _GovdeCokBuyuk:
            pass
        if boyut_asildi and not yanit_basladi:
            await self._json_hata(send, 413, "Dosya 10 MB sınırını aşamaz.")

    @staticmethod
    async def _json_hata(send, durum: int, mesaj: str) -> None:
        govde = json.dumps({"detail": mesaj}, ensure_ascii=False).encode("utf-8")
        await send(
            {
                "type": "http.response.start",
                "status": durum,
                "headers": [
                    (b"content-type", b"application/json; charset=utf-8"),
                    (b"content-length", str(len(govde)).encode("ascii")),
                ],
            }
        )
        await send({"type": "http.response.body", "body": govde})


class GuvenlikBasliklariMiddleware:
    """Tüm HTTP yanıtlarına temel güvenlik başlıklarını ekler (/docs uyumlu)."""

    VARSAYILAN_BASLIKLAR: tuple[tuple[bytes, bytes], ...] = (
        (b"x-content-type-options", b"nosniff"),
        (b"x-frame-options", b"DENY"),
        (b"referrer-policy", b"strict-origin-when-cross-origin"),
    )

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope.get("type") != "http":
            await self.app(scope, receive, send)
            return

        async def baslikli_send(mesaj):
            if mesaj.get("type") == "http.response.start":
                mevcut = list(mesaj.get("headers", []))
                anahtarlar = {ad.lower() for ad, _ in mevcut}
                for ad, deger in self.VARSAYILAN_BASLIKLAR:
                    if ad not in anahtarlar:
                        mevcut.append((ad, deger))
                mesaj = {**mesaj, "headers": mevcut}
            await send(mesaj)

        await self.app(scope, receive, baslikli_send)


class AuthHizSinirlayici:
    """Kimlik doğrulama uçları için bellek sınırı korumalı, IP bazlı kayan pencere hız sınırlayıcı."""

    def __init__(self, maks_istek: int = 15, pencere_saniye: float = 60.0, maks_anahtar: int = 4096):
        self.maks_istek = maks_istek
        self.pencere_saniye = pencere_saniye
        self.maks_anahtar = maks_anahtar
        self._kayitlar: dict[str, deque[float]] = {}
        self._kilit = threading.Lock()

    def sifirla(self) -> None:
        with self._kilit:
            self._kayitlar.clear()

    @staticmethod
    def _devre_disi_mi(istek: Request) -> bool:
        if os.getenv("AUTH_RATE_LIMIT_FORCE", "").strip() == "1":
            return False
        if os.getenv("TESTING", "").strip().lower() in ("1", "true", "evet"):
            return True
        if "PYTEST_CURRENT_TEST" in os.environ:
            return True
        istemci_host = istek.client.host if istek.client else ""
        return istemci_host == "testclient"

    @staticmethod
    def _istemci_anahtari(istek: Request) -> str:
        istemci_host = istek.client.host if istek.client else "bilinmeyen"
        gercek_ip = istek.headers.get("x-real-ip", "").strip()
        if gercek_ip and (
            istemci_host in ("127.0.0.1", "::1") or istemci_host.startswith(("172.", "10.", "192.168."))
        ):
            return gercek_ip[:64]
        return istemci_host[:64]

    def __call__(self, istek: Request) -> None:
        if self._devre_disi_mi(istek):
            return
        anahtar = self._istemci_anahtari(istek)
        simdi = time.monotonic()
        sinir = simdi - self.pencere_saniye

        with self._kilit:
            zamanlar = self._kayitlar.get(anahtar)
            if zamanlar is not None:
                while zamanlar and zamanlar[0] <= sinir:
                    zamanlar.popleft()
                if not zamanlar:
                    self._kayitlar.pop(anahtar, None)
                    zamanlar = None

            if zamanlar is not None and len(zamanlar) >= self.maks_istek:
                bekleme = max(1, math.ceil(self.pencere_saniye - (simdi - zamanlar[0])))
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Çok fazla giriş veya kayıt denemesi yapıldı. Lütfen biraz bekleyip tekrar deneyin.",
                    headers={"Retry-After": str(bekleme)},
                )

            if zamanlar is None:
                if len(self._kayitlar) >= self.maks_anahtar:
                    suresi_dolanlar = [
                        k for k, q in self._kayitlar.items() if not q or q[-1] <= sinir
                    ]
                    for k in suresi_dolanlar:
                        self._kayitlar.pop(k, None)
                    if len(self._kayitlar) >= self.maks_anahtar:
                        self._kayitlar.pop(next(iter(self._kayitlar)), None)
                zamanlar = deque()
                self._kayitlar[anahtar] = zamanlar

            zamanlar.append(simdi)


auth_hiz_sinirlayici = AuthHizSinirlayici()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    semayi_guncelle()
    yield


app = FastAPI(title="Kanban API", version="0.1.0", lifespan=lifespan)
# İç katmanlar olarak eklenir; böylece CORSMiddleware 413/429 yanıtlarına da CORS başlığı ekler.
app.add_middleware(EkBoyutSiniriMiddleware)
app.add_middleware(GuvenlikBasliklariMiddleware)
izinli_kaynaklar = [
    kaynak.strip() for kaynak in settings.client_origin.split(",") if kaynak.strip()
] or [settings.client_origin]
app.add_middleware(
    CORSMiddleware,
    allow_origins=izinli_kaynaklar,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Retry-After"],
)
app.include_router(panolar.router)
app.include_router(kartlar.router)
app.include_router(kart_yorumlari.router)
app.include_router(kart_ekleri.router)
app.include_router(yonetim.router)
app.include_router(bildirimler.router)
app.include_router(canli_pano.router)


@app.get("/saglik")
def saglik():
    return {"durum": "iyi"}


@app.post(
    "/auth/kayit",
    response_model=KullaniciCevap,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(auth_hiz_sinirlayici)],
)
def kayit_ol(
    payload: KayitIstek,
    db: Session = Depends(get_db),
) -> Kullanici:
    mevcut = db.execute(
        select(Kullanici).where(Kullanici.kullanici_adi == payload.kullanici_adi)
    ).scalar_one_or_none()
    if mevcut is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Kullanıcı adı kullanımda")

    kullanici = Kullanici(
        kullanici_adi=payload.kullanici_adi,
        gorunen_ad=payload.gorunen_ad,
        eposta=payload.eposta,
        sirket=payload.sirket,
        gorev=payload.gorev,
        sifre_ozeti=sifre_ozeti_uret(payload.sifre),
        rol="kullanici",
    )
    db.add(kullanici)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Kullanıcı adı kullanımda"
        ) from exc
    db.refresh(kullanici)
    return kullanici


@app.post(
    "/auth/token",
    response_model=TokenCevap,
    dependencies=[Depends(auth_hiz_sinirlayici)],
)
def token_al(
    username: str = Form(min_length=1, max_length=128),
    password: str = Form(min_length=1, max_length=256),
    db: Session = Depends(get_db),
) -> TokenCevap:
    kullanici = db.execute(
        select(Kullanici).where(Kullanici.kullanici_adi == username)
    ).scalar_one_or_none()
    if kullanici is None or not sifre_dogrula(password, kullanici.sifre_ozeti):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Kullanıcı adı veya şifre hatalı",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return TokenCevap(access_token=erisim_tokeni_uret(kullanici))


@app.get("/auth/me", response_model=KullaniciCevap)
def oturum_kullanicisi(kullanici: Kullanici = Depends(aktif_kullanici_getir)) -> Kullanici:
    return kullanici


@app.patch("/auth/me", response_model=KullaniciCevap)
def kendi_hesabini_guncelle(
    payload: KullaniciGuncelleIstek,
    db: Session = Depends(get_db),
    kullanici: Kullanici = Depends(aktif_kullanici_getir),
) -> Kullanici:
    for alan in ("eposta", "gorunen_ad", "sirket", "gorev"):
        if alan in payload.model_fields_set:
            setattr(kullanici, alan, getattr(payload, alan))
    db.commit()
    db.refresh(kullanici)
    return kullanici
