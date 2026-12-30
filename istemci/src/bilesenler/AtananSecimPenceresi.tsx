import { useState } from "react";
import { createPortal } from "react-dom";
import { kisiAdi } from "../kisiAdi";
import type { PanoUyesi } from "../types";
import { HataMesaji } from "./HataMesaji";
import { IslemPenceresi } from "./IslemPenceresi";

export interface AtamaSecimi {
  atananId: number | null;
  herkeseAtandi: boolean;
}

interface AtananSecimPenceresiProps {
  baslik?: string;
  altBaslik?: string;
  uyeler: PanoUyesi[];
  sahipId?: number;
  atananId: number | null;
  herkeseAtandi: boolean;
  onSec: (secim: AtamaSecimi) => void | Promise<unknown>;
  onKapat: () => void;
}

function aramaKucult(metin: string): string {
  return metin.trim().toLocaleLowerCase("tr-TR");
}

export function AtananSecimPenceresi({
  baslik = "Kişi ata",
  altBaslik,
  uyeler,
  sahipId,
  atananId,
  herkeseAtandi,
  onSec,
  onKapat,
}: AtananSecimPenceresiProps) {
  const [arama, setArama] = useState("");
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [hata, setHata] = useState("");

  const aranan = aramaKucult(arama);
  const atanmamisSecili = !herkeseAtandi && atananId == null;
  const herkesSecili = herkeseAtandi;

  const atanmamisGoster = !aranan || "atanmamış kimseye atanmamis".includes(aranan);
  const herkesGoster = !aranan || "herkes tüm üyeler tum uyeler".includes(aranan);

  const filtreliUyeler = uyeler.filter((uye) => {
    if (!aranan) return true;
    const gorunen = aramaKucult(kisiAdi(uye));
    const kullanici = aramaKucult(uye.kullaniciAdi);
    return gorunen.includes(aranan) || kullanici.includes(aranan);
  });

  function ayniSecimMi(hedef: AtamaSecimi): boolean {
    if (hedef.herkeseAtandi) return herkeseAtandi;
    if (hedef.atananId == null) return !herkeseAtandi && atananId == null;
    return !herkeseAtandi && atananId === hedef.atananId;
  }

  async function secimUygula(hedef: AtamaSecimi) {
    if (kaydediliyor) return;
    if (ayniSecimMi(hedef)) {
      onKapat();
      return;
    }
    setHata("");
    setKaydediliyor(true);
    try {
      await onSec(hedef);
      onKapat();
    } catch (error) {
      setHata(error instanceof Error ? error.message : "Atama güncellenemedi.");
    } finally {
      setKaydediliyor(false);
    }
  }

  const hicSonucYok = !atanmamisGoster && !herkesGoster && filtreliUyeler.length === 0;

  const icerik = (
    <IslemPenceresi
      baslik={baslik}
      altBaslik={altBaslik}
      sinifAdi="atanan-secim-penceresi"
      onKapat={() => {
        if (!kaydediliyor) onKapat();
      }}
    >
      <div className="atanan-secim-govde">
        {uyeler.length > 0 && (
          <input
            type="search"
            className="atanan-arama-girdisi"
            placeholder="Kişi ara (ad veya @kullanıcı)…"
            aria-label="Atanacak kişiyi ara"
            value={arama}
            autoFocus
            onChange={(e) => setArama(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.preventDefault();
            }}
          />
        )}

        <HataMesaji mesaj={hata} />

        {hicSonucYok ? (
          <p className="denetim-izi-bos">Aramaya uygun kişi bulunamadı.</p>
        ) : (
          <ul
            className={kaydediliyor ? "atanan-secim-listesi tablo-guncelleniyor" : "atanan-secim-listesi"}
            role="listbox"
            aria-label="Atama seçenekleri"
          >
            {atanmamisGoster && (
              <li>
                <button
                  type="button"
                  role="option"
                  aria-selected={atanmamisSecili}
                  className={atanmamisSecili ? "atanan-secim-oge secili" : "atanan-secim-oge"}
                  disabled={kaydediliyor}
                  onClick={() => void secimUygula({ atananId: null, herkeseAtandi: false })}
                >
                  <span className="profil-avatar atanan-secim-avatar atanan-avatar-bos" aria-hidden="true">
                    —
                  </span>
                  <span className="atanan-secim-bilgi">
                    <strong>Atanmamış</strong>
                    <small>Atamayı kaldır</small>
                  </span>
                  {atanmamisSecili && <span className="atanan-secili-rozet">Seçili</span>}
                </button>
              </li>
            )}

            {herkesGoster && (
              <li>
                <button
                  type="button"
                  role="option"
                  aria-selected={herkesSecili}
                  className={herkesSecili ? "atanan-secim-oge secili" : "atanan-secim-oge"}
                  disabled={kaydediliyor}
                  onClick={() => void secimUygula({ atananId: null, herkeseAtandi: true })}
                >
                  <span className="profil-avatar atanan-secim-avatar atanan-avatar-herkes" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                      <circle cx="9" cy="7" r="4" />
                      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                    </svg>
                  </span>
                  <span className="atanan-secim-bilgi">
                    <strong>Herkes</strong>
                    <small>Panodaki tüm üyelere ata</small>
                  </span>
                  {herkesSecili && <span className="atanan-secili-rozet">Seçili</span>}
                </button>
              </li>
            )}

            {filtreliUyeler.map((uye) => {
              const uyeSecili = !herkeseAtandi && atananId === uye.kullaniciId;
              const ad = kisiAdi(uye);
              const sahipMi = sahipId === uye.kullaniciId;

              return (
                <li key={uye.kullaniciId}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={uyeSecili}
                    className={uyeSecili ? "atanan-secim-oge secili" : "atanan-secim-oge"}
                    disabled={kaydediliyor}
                    onClick={() => void secimUygula({ atananId: uye.kullaniciId, herkeseAtandi: false })}
                  >
                    <span className="profil-avatar atanan-secim-avatar" aria-hidden="true">
                      {ad.slice(0, 1).toLocaleUpperCase("tr-TR")}
                    </span>
                    <span className="atanan-secim-bilgi">
                      <strong>{ad}</strong>
                      <small>
                        @{uye.kullaniciAdi}
                        {sahipMi ? " · sahip" : ""}
                      </small>
                    </span>
                    {uyeSecili && <span className="atanan-secili-rozet">Seçili</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </IslemPenceresi>
  );

  return createPortal(icerik, document.body);
}
