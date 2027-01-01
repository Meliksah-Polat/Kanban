import os
import sys
from collections.abc import Callable, Generator
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

os.environ.setdefault("SECRET_KEY", "test-ortami-icin-en-az-32-karakterli-gizli-anahtar")
os.environ.setdefault("TESTING", "1")

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from sunucu.app import canli_pano as canli_pano_modulu
from sunucu.app import sema_guncelle as sema_guncelle_modulu
from sunucu.app.config import settings
from sunucu.app.database import Base, get_db
from sunucu.app.main import app


@pytest.fixture()
def istemci(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Generator[TestClient, None, None]:
    db_yolu = tmp_path / "test_kanban.db"
    yukleme_dizini = tmp_path / "yuklemeler"
    yukleme_dizini.mkdir(parents=True, exist_ok=True)

    test_engine = create_engine(
        f"sqlite:///{db_yolu.as_posix()}",
        connect_args={"check_same_thread": False},
    )

    @event.listens_for(test_engine, "connect")
    def _sqlite_pragma(dbapi_connection, _connection_record) -> None:
        cursor = dbapi_connection.cursor()
        try:
            cursor.execute("PRAGMA foreign_keys=ON")
        finally:
            cursor.close()

    Base.metadata.create_all(bind=test_engine)
    TestSessionLocal = sessionmaker(bind=test_engine, autoflush=False, expire_on_commit=False)

    monkeypatch.setattr(settings, "upload_dir", yukleme_dizini)
    monkeypatch.setattr(sema_guncelle_modulu, "engine", test_engine)
    monkeypatch.setattr(canli_pano_modulu, "SessionLocal", TestSessionLocal)

    def _test_get_db() -> Generator[Session, None, None]:
        db = TestSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _test_get_db
    try:
        with TestClient(app) as client:
            yield client
    finally:
        app.dependency_overrides.clear()
        test_engine.dispose()


@pytest.fixture()
def kullanici_olustur(istemci: TestClient) -> Callable[..., dict]:
    def _olustur(
        kullanici_adi: str = "ayse",
        sifre: str = "Ayse1234!",
        gorunen_ad: str | None = None,
        eposta: str | None = None,
    ) -> dict:
        kayit_yaniti = istemci.post(
            "/auth/kayit",
            json={
                "kullaniciAdi": kullanici_adi,
                "sifre": sifre,
                "gorunenAd": gorunen_ad,
                "eposta": eposta,
            },
        )
        assert kayit_yaniti.status_code == 201, kayit_yaniti.text
        kullanici = kayit_yaniti.json()

        token_yaniti = istemci.post(
            "/auth/token",
            data={"username": kullanici_adi, "password": sifre},
        )
        assert token_yaniti.status_code == 200, token_yaniti.text
        token = token_yaniti.json()["access_token"]

        return {
            "id": kullanici["id"],
            "kullanici_adi": kullanici["kullaniciAdi"],
            "gorunen_ad": kullanici["gorunenAd"],
            "token": token,
            "headers": {"Authorization": f"Bearer {token}"},
        }

    return _olustur


@pytest.fixture()
def yetkili_kullanici(kullanici_olustur: Callable[..., dict]) -> dict:
    return kullanici_olustur("ayse", "Ayse1234!", gorunen_ad="Ayşe")


@pytest.fixture()
def ikinci_kullanici(kullanici_olustur: Callable[..., dict]) -> dict:
    return kullanici_olustur("mehmet", "Mehmet1234!", gorunen_ad="Mehmet")


@pytest.fixture()
def pano_olustur(istemci: TestClient) -> Callable[..., dict]:
    def _olustur(headers: dict[str, str], ad: str = "Test Panosu") -> dict:
        olustur_yaniti = istemci.post("/panolar", json={"ad": ad}, headers=headers)
        assert olustur_yaniti.status_code == 201, olustur_yaniti.text
        pano_id = olustur_yaniti.json()["id"]

        detay_yaniti = istemci.get(f"/panolar/{pano_id}", headers=headers)
        assert detay_yaniti.status_code == 200, detay_yaniti.text
        return detay_yaniti.json()

    return _olustur
