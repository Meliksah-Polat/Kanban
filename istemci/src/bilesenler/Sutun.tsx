import type { Sutun as SutunVerisi, PanoUyesi } from "../types";
import type { Kart as KartVerisi } from "../types";
import { Kart } from "./Kart";

type Props = {
  sutun: SutunVerisi;
  renk?: string;
  uyeler: PanoUyesi[];
  onKartEkle: (sutunId: number) => void;
  onKartDuzenle: (kart: KartVerisi) => void;
  onKartSil: (kartId: number) => void;
  onKartTasi: (kartId: number, hedefSutunId: number, yeniSira: number) => void;
  onSutunDuzenle: (sutun: SutunVerisi) => void;
  onSutunSil: (sutunId: number) => void;
};

export function Sutun({
  sutun, renk, uyeler, onKartEkle, onKartDuzenle, onKartSil, onKartTasi,
  onSutunDuzenle, onSutunSil,
}: Props) {
  const kartlar = [...sutun.kartlar].sort((a, b) => a.sira - b.sira);

  function tasi(kartId: number, hedefSira: number) {
    const kaynakSira = kartlar.findIndex((kart) => kart.id === kartId);
    const yeniSira = kaynakSira >= 0 && kaynakSira < hedefSira ? hedefSira - 1 : hedefSira;
    onKartTasi(kartId, sutun.id, yeniSira);
  }

  return (
    <section
      className="sutun"
      style={renk ? { borderTopColor: renk } : undefined}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        const id = Number(event.dataTransfer.getData("text/plain"));
        if (Number.isInteger(id) && id > 0) tasi(id, kartlar.length);
      }}
    >
      <header>
        <h2>{sutun.ad}</h2>
        <button type="button" onClick={() => onSutunDuzenle(sutun)}>Düzenle</button>
        <button type="button" onClick={() => onSutunSil(sutun.id)}>Sil</button>
      </header>
      {kartlar.map((kart, index) => (
        <Kart
          key={kart.id}
          kart={kart}
          panoId={sutun.panoId}
          atananAdi={uyeler.find((uye) => uye.kullaniciId === kart.atananId)?.kullaniciAdi}
          onDuzenle={onKartDuzenle}
          onSil={onKartSil}
          onTasi={(id) => tasi(id, index)}
        />
      ))}
      <button type="button" onClick={() => onKartEkle(sutun.id)}>Kart ekle</button>
    </section>
  );
}
