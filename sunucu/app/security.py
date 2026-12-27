from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import settings
from .database import get_db
from .models import Kullanici

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/token")


def sifre_ozeti_uret(sifre: str) -> str:
    return bcrypt.hashpw(sifre.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def sifre_dogrula(sifre: str, ozet: str) -> bool:
    try:
        return bcrypt.checkpw(sifre.encode("utf-8"), ozet.encode("utf-8"))
    except (ValueError, TypeError):
        return False


def erisim_tokeni_uret(kullanici: Kullanici) -> str:
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=settings.access_token_minutes)
    payload = {"sub": str(kullanici.id), "exp": expires_at}
    return jwt.encode(payload, settings.secret_key, algorithm=settings.jwt_algorithm)


def token_coz_kullanici_getir(token: str | None, db: Session) -> Kullanici | None:
    if not token:
        return None
    try:
        payload = jwt.decode(token, settings.secret_key, algorithms=[settings.jwt_algorithm])
        user_id = int(payload["sub"])
    except (jwt.InvalidTokenError, KeyError, TypeError, ValueError):
        return None
    return db.get(Kullanici, user_id)


def aktif_kullanici_getir(
    token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)
) -> Kullanici:
    kullanici = token_coz_kullanici_getir(token, db)
    if kullanici is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Geçersiz veya süresi dolmuş oturum",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return kullanici
