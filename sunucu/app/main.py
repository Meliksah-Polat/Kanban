from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Form, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .config import settings
from .database import Base, engine, get_db
from .models import Kullanici
from .routers import kartlar, panolar, yonetim
from .schemas import KayitIstek, KullaniciCevap, TokenCevap
from .security import aktif_kullanici_getir, erisim_tokeni_uret, sifre_dogrula, sifre_ozeti_uret


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title="Kanban API", version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.client_origin],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(panolar.router)
app.include_router(kartlar.router)
app.include_router(yonetim.router)


@app.get("/saglik")
def saglik():
    return {"durum": "iyi"}


@app.post("/auth/kayit", response_model=KullaniciCevap, status_code=status.HTTP_201_CREATED)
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


@app.post("/auth/token", response_model=TokenCevap)
def token_al(
    username: str = Form(),
    password: str = Form(),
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
