from __future__ import annotations

from datetime import date, datetime, timezone

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    LargeBinary,
    String,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


class Kullanici(Base):
    __tablename__ = "kullanicilar"
    __table_args__ = (
        CheckConstraint("rol IN ('kullanici', 'yonetici')", name="ck_kullanici_rol"),
        {"sqlite_autoincrement": True},
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    kullanici_adi: Mapped[str] = mapped_column(String(40), unique=True, index=True)
    gorunen_ad: Mapped[str | None] = mapped_column(String(40), nullable=True)
    eposta: Mapped[str | None] = mapped_column(String(254), nullable=True)
    sirket: Mapped[str | None] = mapped_column(String(120), nullable=True)
    gorev: Mapped[str | None] = mapped_column(String(120), nullable=True)
    sifre_ozeti: Mapped[str] = mapped_column(String(255))
    rol: Mapped[str] = mapped_column(String(20), default="kullanici", server_default="kullanici")

    @property
    def gosterim_adi(self) -> str:
        return self.gorunen_ad or self.kullanici_adi

    sahip_oldugu_panolar: Mapped[list[Pano]] = relationship(back_populates="sahip")
    pano_uyelikleri: Mapped[list[PanoUye]] = relationship(
        back_populates="kullanici", cascade="all, delete-orphan", passive_deletes=True
    )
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
    sahip_id: Mapped[int] = mapped_column(ForeignKey("kullanicilar.id", ondelete="RESTRICT"), index=True)
    olusturma_zamani: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    sahip: Mapped[Kullanici] = relationship(back_populates="sahip_oldugu_panolar")
    uyeler: Mapped[list[PanoUye]] = relationship(
        back_populates="pano", cascade="all, delete-orphan", passive_deletes=True
    )
    sutunlar: Mapped[list[Sutun]] = relationship(
        back_populates="pano",
        cascade="all, delete-orphan",
        order_by="Sutun.sira, Sutun.id",
        passive_deletes=True,
    )
    denetim_izleri: Mapped[list[DenetimIzi]] = relationship(
        back_populates="pano",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


class PanoUye(Base):
    __tablename__ = "pano_uyeleri"
    __table_args__ = (UniqueConstraint("pano_id", "kullanici_id", name="uq_pano_uye"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    pano_id: Mapped[int] = mapped_column(ForeignKey("panolar.id", ondelete="CASCADE"), index=True)
    kullanici_id: Mapped[int] = mapped_column(ForeignKey("kullanicilar.id", ondelete="CASCADE"), index=True)

    pano: Mapped[Pano] = relationship(back_populates="uyeler")
    kullanici: Mapped[Kullanici] = relationship(back_populates="pano_uyelikleri")


class Sutun(Base):
    __tablename__ = "sutunlar"

    id: Mapped[int] = mapped_column(primary_key=True)
    pano_id: Mapped[int] = mapped_column(ForeignKey("panolar.id", ondelete="CASCADE"), index=True)
    ad: Mapped[str] = mapped_column(String(80))
    sira: Mapped[int] = mapped_column(Integer, default=0)

    pano: Mapped[Pano] = relationship(back_populates="sutunlar")
    kartlar: Mapped[list[Kart]] = relationship(
        back_populates="sutun",
        cascade="all, delete-orphan",
        order_by="Kart.sira, Kart.id",
        passive_deletes=True,
    )


class Kart(Base):
    __tablename__ = "kartlar"
    __table_args__ = (
        CheckConstraint("NOT (herkese_atandi = 1 AND atanan_id IS NOT NULL)", name="ck_kart_tekil_atama"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    sutun_id: Mapped[int] = mapped_column(ForeignKey("sutunlar.id", ondelete="CASCADE"), index=True)
    baslik: Mapped[str] = mapped_column(String(200))
    aciklama: Mapped[str | None] = mapped_column(String, nullable=True)
    sira: Mapped[int] = mapped_column(Integer, default=0)
    atanan_id: Mapped[int | None] = mapped_column(
        ForeignKey("kullanicilar.id", ondelete="SET NULL"), nullable=True, index=True
    )
    herkese_atandi: Mapped[bool] = mapped_column(Boolean, default=False, server_default="0", nullable=False)
    son_tarih: Mapped[date | None] = mapped_column(Date, nullable=True)
    olusturan_id: Mapped[int] = mapped_column(ForeignKey("kullanicilar.id", ondelete="RESTRICT"), index=True)

    sutun: Mapped[Sutun] = relationship(back_populates="kartlar")
    atanan: Mapped[Kullanici | None] = relationship(
        back_populates="atandigi_kartlar", foreign_keys=[atanan_id]
    )
    olusturan: Mapped[Kullanici] = relationship(
        back_populates="olusturdugu_kartlar", foreign_keys=[olusturan_id]
    )
    yorumlar: Mapped[list[KartYorumu]] = relationship(
        back_populates="kart", cascade="all, delete-orphan", passive_deletes=True
    )
    ekler: Mapped[list[KartEki]] = relationship(
        back_populates="kart", cascade="all, delete-orphan", passive_deletes=True
    )


class KartYorumu(Base):
    __tablename__ = "kart_yorumlari"

    id: Mapped[int] = mapped_column(primary_key=True)
    kart_id: Mapped[int] = mapped_column(ForeignKey("kartlar.id", ondelete="CASCADE"), index=True)
    kullanici_id: Mapped[int | None] = mapped_column(
        ForeignKey("kullanicilar.id", ondelete="SET NULL"), nullable=True, index=True
    )
    yazar_adi: Mapped[str] = mapped_column(String(40))
    mesaj: Mapped[str] = mapped_column(String(2000))
    olusturma_zamani: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), server_default=func.now()
    )
    kart: Mapped[Kart] = relationship(back_populates="yorumlar")


class KartEki(Base):
    __tablename__ = "kart_ekleri"

    id: Mapped[int] = mapped_column(primary_key=True)
    kart_id: Mapped[int] = mapped_column(ForeignKey("kartlar.id", ondelete="CASCADE"), index=True)
    kullanici_id: Mapped[int | None] = mapped_column(
        ForeignKey("kullanicilar.id", ondelete="SET NULL"), nullable=True, index=True
    )
    dosya_adi: Mapped[str] = mapped_column(String(200))
    icerik_turu: Mapped[str] = mapped_column(String(80))
    boyut: Mapped[int] = mapped_column(Integer)
    depolama_anahtari: Mapped[str | None] = mapped_column(String(128), nullable=True, unique=True)
    veri: Mapped[bytes | None] = mapped_column(LargeBinary, deferred=True, nullable=True, default=b"")
    yazar_adi: Mapped[str] = mapped_column(String(40))
    olusturma_zamani: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), server_default=func.now()
    )
    kart: Mapped[Kart] = relationship(back_populates="ekler")


class Bildirim(Base):
    __tablename__ = "bildirimler"

    id: Mapped[int] = mapped_column(primary_key=True)
    kullanici_id: Mapped[int] = mapped_column(ForeignKey("kullanicilar.id", ondelete="CASCADE"), index=True)
    pano_id: Mapped[int | None] = mapped_column(
        ForeignKey("panolar.id", ondelete="SET NULL"), nullable=True, index=True
    )
    sutun_id: Mapped[int | None] = mapped_column(
        ForeignKey("sutunlar.id", ondelete="SET NULL"), nullable=True, index=True
    )
    kart_id: Mapped[int | None] = mapped_column(
        ForeignKey("kartlar.id", ondelete="SET NULL"), nullable=True, index=True
    )
    hedef_bolum: Mapped[str | None] = mapped_column(String(64), nullable=True)
    mesaj: Mapped[str] = mapped_column(String(500))
    okundu: Mapped[bool] = mapped_column(Boolean, default=False, server_default="0")
    olusturma_zamani: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), server_default=func.now()
    )


class DenetimIzi(Base):
    __tablename__ = "denetim_izleri"

    id: Mapped[int] = mapped_column(primary_key=True)
    pano_id: Mapped[int] = mapped_column(ForeignKey("panolar.id", ondelete="CASCADE"), index=True)
    kullanici_id: Mapped[int | None] = mapped_column(
        ForeignKey("kullanicilar.id", ondelete="SET NULL"), nullable=True, index=True
    )
    kullanici_adi: Mapped[str] = mapped_column(String(40))
    eylem: Mapped[str] = mapped_column(String(40), index=True)
    aciklama: Mapped[str] = mapped_column(String(500))
    olusturma_zamani: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), server_default=func.now()
    )

    pano: Mapped[Pano] = relationship(back_populates="denetim_izleri")
