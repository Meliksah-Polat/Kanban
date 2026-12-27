from pathlib import Path

from pydantic import AliasChoices, Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

PROJECT_ROOT = Path(__file__).resolve().parents[2]
SUNUCU_DIR = PROJECT_ROOT / "sunucu"


class Settings(BaseSettings):
    secret_key: str = Field(min_length=32, validation_alias="SECRET_KEY")
    database_url: str = "sqlite:///./kanban.db"
    upload_dir: Path = Field(
        default=PROJECT_ROOT / "yuklemeler",
        validation_alias=AliasChoices("UPLOAD_DIR", "YUKLEME_DIZINI"),
    )
    client_origin: str = "http://localhost:5173"
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 60

    model_config = SettingsConfigDict(
        env_file=PROJECT_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @model_validator(mode="after")
    def sqlite_goreli_yolu_duzelt(self) -> "Settings":
        if (
            self.database_url in ("sqlite:///./kanban.db", "sqlite:///kanban.db")
            and Path.cwd().resolve() == SUNUCU_DIR.resolve()
        ):
            self.database_url = f"sqlite:///{(PROJECT_ROOT / 'kanban.db').as_posix()}"
        return self


settings = Settings()
