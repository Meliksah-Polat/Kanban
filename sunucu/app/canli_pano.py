import asyncio
import json
import logging

import anyio
from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect, status
from sqlalchemy import select

from .database import SessionLocal
from .models import Pano, PanoUye
from .security import token_coz_kullanici_getir

logger = logging.getLogger(__name__)
router = APIRouter(tags=["canli pano"])


class PanoBaglantiYoneticisi:
    """Pano bazlı WebSocket odalarını yönetir."""

    def __init__(self) -> None:
        self._odalar: dict[int, set[WebSocket]] = {}
        self._kullanicilar: dict[WebSocket, int] = {}

    def bagli_istemci_var_mi(self, pano_id: int) -> bool:
        return bool(self._odalar.get(pano_id))

    def ekle(self, pano_id: int, websocket: WebSocket, kullanici_id: int) -> None:
        self._odalar.setdefault(pano_id, set()).add(websocket)
        self._kullanicilar[websocket] = kullanici_id

    def ayril(self, pano_id: int, websocket: WebSocket) -> None:
        self._kullanicilar.pop(websocket, None)
        oda = self._odalar.get(pano_id)
        if not oda:
            return
        oda.discard(websocket)
        if not oda:
            self._odalar.pop(pano_id, None)

    async def yayinla(self, pano_id: int, mesaj: dict) -> None:
        baglantilar = list(self._odalar.get(pano_id, ()))
        if not baglantilar:
            return
        for ws in baglantilar:
            try:
                await ws.send_json(mesaj)
            except Exception:
                self.ayril(pano_id, ws)

    async def kullanici_baglantilarini_kapat(
        self, pano_id: int, kullanici_id: int, kod: int = status.WS_1008_POLICY_VIOLATION
    ) -> None:
        baglantilar = [
            ws
            for ws in list(self._odalar.get(pano_id, ()))
            if self._kullanicilar.get(ws) == kullanici_id
        ]
        for ws in baglantilar:
            self.ayril(pano_id, ws)
            try:
                await ws.close(code=kod)
            except Exception:
                pass

    async def odayi_kapat(self, pano_id: int, son_mesaj: dict | None = None) -> None:
        baglantilar = list(self._odalar.pop(pano_id, ()))
        for ws in baglantilar:
            self._kullanicilar.pop(ws, None)
            try:
                if son_mesaj is not None:
                    await ws.send_json(son_mesaj)
                await ws.close(code=status.WS_1001_GOING_AWAY)
            except Exception:
                pass


pano_baglanti_yoneticisi = PanoBaglantiYoneticisi()


def _guvenli_asenkron_calistir(coro_fn, *args) -> None:
    """Senkron endpoint thread'inden veya aktif event loop içinden hatasız çalıştırır."""
    try:
        anyio.from_thread.run(coro_fn, *args)
        return
    except RuntimeError:
        pass
    except Exception:
        logger.debug("Canlı pano yayını sırasında beklenmeyen hata", exc_info=True)
        return

    try:
        loop = asyncio.get_running_loop()
        loop.create_task(coro_fn(*args))
    except RuntimeError:
        pass
    except Exception:
        logger.debug("Canlı pano görevi zamanlanamadı", exc_info=True)


def pano_olayi_yayinla(
    pano_id: int,
    eylem: str,
    yapan_id: int,
    *,
    yapan_adi: str | None = None,
    ek: dict | None = None,
) -> None:
    """Commit sonrası o panodaki bağlı WebSocket istemcilerine değişiklik olayı gönderir."""
    if not pano_baglanti_yoneticisi.bagli_istemci_var_mi(pano_id):
        return
    mesaj: dict = {
        "tur": "pano_guncellendi",
        "panoId": pano_id,
        "eylem": eylem,
        "yapanId": yapan_id,
    }
    if yapan_adi is not None:
        mesaj["yapanAdi"] = yapan_adi
    if ek:
        mesaj.update(ek)
    _guvenli_asenkron_calistir(pano_baglanti_yoneticisi.yayinla, pano_id, mesaj)


def uye_cikarildi_yayinla(
    pano_id: int,
    yapan_id: int,
    *,
    cikarilan_id: int,
    yapan_adi: str | None = None,
) -> None:
    """Çıkarılan üyenin aktif soketlerini kapatır ve kalan üyelere güncelleme yayınlar."""
    if not pano_baglanti_yoneticisi.bagli_istemci_var_mi(pano_id):
        return
    _guvenli_asenkron_calistir(
        pano_baglanti_yoneticisi.kullanici_baglantilarini_kapat,
        pano_id,
        cikarilan_id,
    )
    pano_olayi_yayinla(
        pano_id,
        "uye_cikarildi",
        yapan_id,
        yapan_adi=yapan_adi,
        ek={"cikarilanKullaniciId": cikarilan_id},
    )


def pano_silindi_yayinla(
    pano_id: int,
    yapan_id: int,
    *,
    yapan_adi: str | None = None,
) -> None:
    """Silinen panodaki tüm bağlı istemcilere bildirim gönderip bağlantıları kapatır."""
    if not pano_baglanti_yoneticisi.bagli_istemci_var_mi(pano_id):
        return
    mesaj: dict = {
        "tur": "pano_guncellendi",
        "panoId": pano_id,
        "eylem": "pano_silindi",
        "yapanId": yapan_id,
    }
    if yapan_adi is not None:
        mesaj["yapanAdi"] = yapan_adi
    _guvenli_asenkron_calistir(pano_baglanti_yoneticisi.odayi_kapat, pano_id, mesaj)


def _pano_uyeligi_dogrula(pano_id: int, token: str | None) -> int | None:
    """Token geçerliyse ve kullanıcı bu panonun üyesiyse kullanıcı kimliğini döndürür."""
    with SessionLocal() as db:
        kullanici = token_coz_kullanici_getir(token, db)
        if kullanici is None:
            return None
        pano_var = db.scalar(select(Pano.id).where(Pano.id == pano_id))
        if pano_var is None:
            return None
        uye_id = db.scalar(
            select(PanoUye.id).where(
                PanoUye.pano_id == pano_id,
                PanoUye.kullanici_id == kullanici.id,
            )
        )
        if uye_id is None:
            return None
        return kullanici.id


@router.websocket("/ws/panolar/{pano_id}")
async def canli_pano_ws(
    websocket: WebSocket,
    pano_id: int,
    token: str | None = Query(default=None),
) -> None:
    kullanici_id = _pano_uyeligi_dogrula(pano_id, token)
    await websocket.accept()
    if kullanici_id is None:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    pano_baglanti_yoneticisi.ekle(pano_id, websocket, kullanici_id)
    try:
        while True:
            ham = await websocket.receive_text()
            metin = ham.strip()
            if not metin:
                continue
            if metin.lower() == "ping":
                await websocket.send_json({"tur": "pong"})
                continue
            try:
                veri = json.loads(metin)
            except ValueError:
                continue
            if isinstance(veri, dict) and veri.get("tur") == "ping":
                await websocket.send_json({"tur": "pong"})
    except WebSocketDisconnect:
        pass
    except Exception:
        logger.debug("WebSocket bağlantısı kapandı", exc_info=True)
    finally:
        pano_baglanti_yoneticisi.ayril(pano_id, websocket)
