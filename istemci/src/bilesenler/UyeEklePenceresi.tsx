import { useEffect, useState, type FormEvent } from "react";
import { uyeAdaylariniGetir } from "../api/panolar";
import { kisiAdi } from "../kisiAdi";
import type { UyeAdayi } from "../types";
import { HataMesaji } from "./HataMesaji";
import { IslemPenceresi } from "./IslemPenceresi";

function filtreAnahtari(deger?: string | null) {
  return (deger ?? "").trim().toLocaleLowerCase("tr-TR").replace(/\s+/g, " ");
}

interface UyeEklePenceresiProps {
  panoId: number;
  uyeSayisi: number;
  token: string | null;
  kullaniciSirket?: string | null;
  isleniyor: boolean;
  islemHatasi: string;
  onEkle: (kullaniciAdi: string) => Promise<boolean>;
  onKapat: () => void;
}

export function UyeEklePenceresi({
  panoId,
  uyeSayisi,
  token,
  kullaniciSirket,
  isleniyor,
  islemHatasi,
  onEkle,
  onKapat,
}: UyeEklePenceresiProps) {
  const [seciliUye, setSeciliUye] = useState("");
  const [adaylar, setAdaylar] = useState<UyeAdayi[]>([]);
  const [sirketFiltresi, setSirketFiltresi] = useState(() => filtreAnahtari(kullaniciSirket));
  const [gorevFiltresi, setGorevFiltresi] = useState("");
  const [adayHatasi, setAdayHatasi] = useState("");
  const [adaylarYukleniyor, setAdaylarYukleniyor] = useState(false);

  useEffect(() => {
    const kontrol = new AbortController();
    setAdaylarYukleniyor(true);
    setAdayHatasi("");
    setAdaylar([]);
    setSeciliUye("");
    uyeAdaylariniGetir(panoId, { token, signal: kontrol.signal })
      .then((veri) => {
        if (kontrol.signal.aborted) return;
        setAdaylar(veri);
        const baslangicSirket = filtreAnahtari(kullaniciSirket);
        if (baslangicSirket && !veri.some((aday) => filtreAnahtari(aday.sirket) === baslangicSirket)) {
          setSirketFiltresi("");
        }
      })
      .catch((error: unknown) => {
        if (!kontrol.signal.aborted) {
          setAdayHatasi(error instanceof Error ? error.message : "Kullanıcılar yüklenemedi.");
        }
      })
      .finally(() => {
        if (!kontrol.signal.aborted) setAdaylarYukleniyor(false);
      });
    return () => kontrol.abort();
  }, [panoId, uyeSayisi, token, kullaniciSirket]);

  const sirketler = new Map<string, string>();
  const gorevler = new Map<string, string>();
  for (const aday of adaylar) {
    if (aday.sirket) sirketler.set(filtreAnahtari(aday.sirket), aday.sirket);
    if (aday.gorev && (!sirketFiltresi || filtreAnahtari(aday.sirket) === sirketFiltresi)) {
      gorevler.set(filtreAnahtari(aday.gorev), aday.gorev);
    }
  }
  const filtreliAdaylar = adaylar.filter(
    (aday) =>
      (!sirketFiltresi || filtreAnahtari(aday.sirket) === sirketFiltresi) &&
      (!gorevFiltresi || filtreAnahtari(aday.gorev) === gorevFiltresi),
  );

  async function gonder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!seciliUye) return;
    const basarili = await onEkle(seciliUye);
    if (basarili) {
      setSeciliUye("");
      onKapat();
    }
  }

  return (
    <IslemPenceresi baslik="Üye ekle" onKapat={onKapat}>
      <form onSubmit={gonder}>
        <HataMesaji mesaj={adayHatasi} />
        <HataMesaji mesaj={islemHatasi} />
        <label>
          Şirket
          <select
            value={sirketFiltresi}
            onChange={(e) => {
              setSirketFiltresi(e.target.value);
              setGorevFiltresi("");
              setSeciliUye("");
            }}
          >
            <option value="">Tüm şirketler</option>
            {[...sirketler]
              .sort((a, b) => a[1].localeCompare(b[1], "tr"))
              .map(([deger, ad]) => (
                <option key={deger} value={deger}>
                  {ad}
                </option>
              ))}
          </select>
        </label>
        <label>
          Şirketteki görev
          <select
            value={gorevFiltresi}
            onChange={(e) => {
              setGorevFiltresi(e.target.value);
              setSeciliUye("");
            }}
          >
            <option value="">Tüm görevler</option>
            {[...gorevler]
              .sort((a, b) => a[1].localeCompare(b[1], "tr"))
              .map(([deger, ad]) => (
                <option key={deger} value={deger}>
                  {ad}
                </option>
              ))}
          </select>
        </label>
        <label>
          Kayıtlı kullanıcılar
          <select
            value={seciliUye}
            onChange={(e) => setSeciliUye(e.target.value)}
            disabled={adaylarYukleniyor || !filtreliAdaylar.length}
            required
          >
            <option value="">{adaylarYukleniyor ? "Yükleniyor..." : "Kullanıcı seçin"}</option>
            {filtreliAdaylar.map((aday) => (
              <option key={aday.kullaniciId} value={aday.kullaniciAdi}>
                {kisiAdi(aday)} · {aday.sirket ?? "Şirket belirtilmedi"} · {aday.gorev ?? "Görev belirtilmedi"}
              </option>
            ))}
          </select>
        </label>
        {!adaylarYukleniyor && !adayHatasi && !filtreliAdaylar.length && (
          <p>Filtrelere uygun kullanıcı bulunamadı.</p>
        )}
        <button disabled={isleniyor || !seciliUye}>Üye ekle</button>
      </form>
    </IslemPenceresi>
  );
}
