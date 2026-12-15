from __future__ import annotations

from datetime import date, datetime

from sqlalchemy import Date, DateTime, ForeignKey, Integer, String, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


class Kullanici(Base):
    __tablename__ = "kullanicilar"

    id: Mapped[int] = mapped_column(primary_key=True)
    kullanici_adi: Mapped[str] = mapped_column(String(40), unique=True, index=True)
    sifre_ozeti: Mapped[str] = mapped_column(String(255))
    rol: Mapped[str] = mapped_column(String(20), default="kullanici", server_default="kullanici")

    sahip_oldugu_panolar: Mapped[list[Pano]] = relationship(back_populates="sahip")
    pano_uyelikleri: Mapped[list[PanoUye]] = relationship(back_populates="kullanici", cascade="all, delete-orphan")
    atandigi_kartlar: Mapped[list[Kart]] = relationship(
        back_populates="atanan", foreign_keys="Kart.atanan_id"
    )
    olusturdugu_kartlar: Mapped[list[Kart]] = relationship(
        back_populates="olusturan", foreign_keys="Kart.olusturan_id"
    )


class Pano(Base):
    __tablename__ = "panolar"

    id: Mapped[int] = mapped_column(primary_key=True)
    ad: Mapped[str] = mapped_column(String(120))
    sahip_id: Mapped[int] = mapped_column(ForeignKey("kullanicilar.id"))
    olusturma_zamani: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    sahip: Mapped[Kullanici] = relationship(back_populates="sahip_oldugu_panolar")
    uyeler: Mapped[list[PanoUye]] = relationship(
        back_populates="pano", cascade="all, delete-orphan"
    )
    sutunlar: Mapped[list[Sutun]] = relationship(
        back_populates="pano", cascade="all, delete-orphan", order_by="Sutun.sira"
    )


class PanoUye(Base):
    __tablename__ = "pano_uyeleri"
    __table_args__ = (UniqueConstraint("pano_id", "kullanici_id", name="uq_pano_uye"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    pano_id: Mapped[int] = mapped_column(ForeignKey("panolar.id", ondelete="CASCADE"))
    kullanici_id: Mapped[int] = mapped_column(ForeignKey("kullanicilar.id", ondelete="CASCADE"))

    pano: Mapped[Pano] = relationship(back_populates="uyeler")
    kullanici: Mapped[Kullanici] = relationship(back_populates="pano_uyelikleri")


class Sutun(Base):
    __tablename__ = "sutunlar"

    id: Mapped[int] = mapped_column(primary_key=True)
    pano_id: Mapped[int] = mapped_column(ForeignKey("panolar.id", ondelete="CASCADE"))
    ad: Mapped[str] = mapped_column(String(80))
    sira: Mapped[int] = mapped_column(Integer, default=0)

    pano: Mapped[Pano] = relationship(back_populates="sutunlar")
    kartlar: Mapped[list[Kart]] = relationship(
        back_populates="sutun", cascade="all, delete-orphan", order_by="Kart.sira"
    )


class Kart(Base):
    __tablename__ = "kartlar"

    id: Mapped[int] = mapped_column(primary_key=True)
    sutun_id: Mapped[int] = mapped_column(ForeignKey("sutunlar.id", ondelete="CASCADE"))
    baslik: Mapped[str] = mapped_column(String(200))
    aciklama: Mapped[str | None] = mapped_column(String, nullable=True)
    sira: Mapped[int] = mapped_column(Integer, default=0)
    atanan_id: Mapped[int | None] = mapped_column(ForeignKey("kullanicilar.id"), nullable=True)
    son_tarih: Mapped[date | None] = mapped_column(Date, nullable=True)
    olusturan_id: Mapped[int] = mapped_column(ForeignKey("kullanicilar.id"))

    sutun: Mapped[Sutun] = relationship(back_populates="kartlar")
    atanan: Mapped[Kullanici | None] = relationship(
        back_populates="atandigi_kartlar", foreign_keys=[atanan_id]
    )
    olusturan: Mapped[Kullanici] = relationship(
        back_populates="olusturdugu_kartlar", foreign_keys=[olusturan_id]
    )
