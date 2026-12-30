import { useState } from "react";
import type { Kart as KartVerisi, Sutun as SutunVerisi, PanoUyesi } from "../types";
import { Kart, suruklenenKartIdCoz, suruklenenKartTemizle, type BirakmaBolgesi } from "./Kart";
import { kisiAdi } from "../kisiAdi";

export interface KomsuSutunBilgisi {
  id: number;
  ad: string;
  kartSayisi: number;
}

type Props = {
  sutun: SutunVerisi;
  gorunenKartlar?: KartVerisi[];
  suzgecAktif?: boolean;
  oncekiSutun?: KomsuSutunBilgisi | null;
  sonrakiSutun?: KomsuSutunBilgisi | null;
  renk?: string;
  uyeler: PanoUyesi[];
  onKartEkle: (sutunId: number) => void;
  onKartTasi: (kartId: number, hedefSutunId: number, yeniSira: number) => void;
  onKartAtaAc?: (kart: KartVerisi) => void;
  onSutunDuzenle: (sutun: SutunVerisi) => void;
  onSutunSil: (sutunId: number) => void;
};

export function Sutun({
  sutun,
  gorunenKartlar,
  suzgecAktif = false,
  oncekiSutun = null,
  sonrakiSutun = null,
  renk,
  uyeler,
  onKartEkle,
  onKartTasi,
  onKartAtaAc,
  onSutunDuzenle,
  onSutunSil,
}: Props) {
  const [suruklemeHedefi, setSuruklemeHedefi] = useState(false);
  const tumKartlar = [...sutun.kartlar].sort((a, b) => a.sira - b.sira);
  const kartlar = gorunenKartlar ?? tumKartlar;
  const uyeAdlari = new Map(uyeler.map((uye) => [uye.kullaniciId, kisiAdi(uye)]));

  function kartaBirak(suruklenenId: number, hedefKartId: number, bolge: BirakmaBolgesi) {
    setSuruklemeHedefi(false);
    const hedefTamIndex = tumKartlar.findIndex((k) => k.id === hedefKartId);
    if (hedefTamIndex < 0) return;
    const kaynakTamIndex = tumKartlar.findIndex((k) => k.id === suruklenenId);

    let yeniSira = hedefTamIndex;
    if (kaynakTamIndex >= 0) {
      if (kaynakTamIndex < hedefTamIndex) {
        yeniSira = bolge === "ust" ? hedefTamIndex - 1 : hedefTamIndex;
      } else if (kaynakTamIndex > hedefTamIndex) {
        yeniSira = bolge === "alt" ? hedefTamIndex + 1 : hedefTamIndex;
      }
    } else {
      yeniSira = bolge === "alt" ? hedefTamIndex + 1 : hedefTamIndex;
    }

    onKartTasi(suruklenenId, sutun.id, Math.max(0, yeniSira));
  }

  function sutunaBirak(suruklenenId: number) {
    setSuruklemeHedefi(false);
    const kaynakTamIndex = tumKartlar.findIndex((k) => k.id === suruklenenId);
    const yeniSira = kaynakTamIndex >= 0 ? Math.max(0, tumKartlar.length - 1) : tumKartlar.length;
    onKartTasi(suruklenenId, sutun.id, yeniSira);
  }

  return (
    <section
      id={`sutun-${sutun.id}`}
      className={suruklemeHedefi ? "sutun sutun-surukleme-hedefi" : "sutun"}
      style={renk ? { borderTopColor: renk } : undefined}
      onDragOver={(event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        if (!suruklemeHedefi) setSuruklemeHedefi(true);
      }}
      onDragLeave={(event) => {
        if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) {
          setSuruklemeHedefi(false);
        }
      }}
      onDrop={(event) => {
        event.preventDefault();
        setSuruklemeHedefi(false);
        const id = suruklenenKartIdCoz(event);
        suruklenenKartTemizle();
        if (Number.isInteger(id) && id > 0) sutunaBirak(id);
      }}
    >
      <header>
        <h2>{sutun.ad}</h2>
        <span className="sutun-kart-sayisi" aria-label="Kart sayısı">
          {suzgecAktif ? `${kartlar.length}/${tumKartlar.length}` : tumKartlar.length}
        </span>
        <div className="sutun-islemleri">
          <button type="button" aria-label="Sütunu düzenle" title="Sütunu düzenle" onClick={() => onSutunDuzenle(sutun)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m15 5 4 4M4 20l4.5-1 12-12-4-4-12 12L4 20z" />
            </svg>
          </button>
          <button type="button" aria-label="Sütunu sil" title="Sütunu sil" onClick={() => onSutunSil(sutun.id)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5" />
            </svg>
          </button>
        </div>
      </header>
      <div className="sutun-kart-listesi">
        {kartlar.map((kart, gorunenIndex) => {
          const oncekiGorunen = gorunenIndex > 0 ? kartlar[gorunenIndex - 1] : undefined;
          const sonrakiGorunen = gorunenIndex < kartlar.length - 1 ? kartlar[gorunenIndex + 1] : undefined;

          return (
            <Kart
              key={kart.id}
              kart={kart}
              panoId={sutun.panoId}
              atananAdi={kart.atananId == null ? undefined : uyeAdlari.get(kart.atananId)}
              oncekiSutunAdi={oncekiSutun?.ad}
              sonrakiSutunAdi={sonrakiSutun?.ad}
              yukariTasinabilir={oncekiGorunen !== undefined}
              asagiTasinabilir={sonrakiGorunen !== undefined}
              onSolTasi={
                oncekiSutun
                  ? () => onKartTasi(kart.id, oncekiSutun.id, oncekiSutun.kartSayisi)
                  : undefined
              }
              onSagTasi={
                sonrakiSutun
                  ? () => onKartTasi(kart.id, sonrakiSutun.id, sonrakiSutun.kartSayisi)
                  : undefined
              }
              onYukariTasi={
                oncekiGorunen
                  ? () => {
                      const hedefSira = tumKartlar.findIndex((k) => k.id === oncekiGorunen.id);
                      if (hedefSira >= 0) onKartTasi(kart.id, sutun.id, hedefSira);
                    }
                  : undefined
              }
              onAsagiTasi={
                sonrakiGorunen
                  ? () => {
                      const hedefSira = tumKartlar.findIndex((k) => k.id === sonrakiGorunen.id);
                      if (hedefSira >= 0) onKartTasi(kart.id, sutun.id, hedefSira);
                    }
                  : undefined
              }
              onAtamaAc={onKartAtaAc ? () => onKartAtaAc(kart) : undefined}
              onBirak={(suruklenenId, bolge) => kartaBirak(suruklenenId, kart.id, bolge)}
            />
          );
        })}
        {suzgecAktif && kartlar.length === 0 && tumKartlar.length > 0 && (
          <p className="sutun-suzgec-bos">Süzgece uyan kart yok.</p>
        )}
      </div>
      <button type="button" onClick={() => onKartEkle(sutun.id)}>Kart ekle</button>
    </section>
  );
}
