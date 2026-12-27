import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

interface HsvRenk {
  h: number;
  s: number;
  v: number;
}

function sinirla(deger: number, alt: number, ust: number): number {
  return Math.min(ust, Math.max(alt, deger));
}

export function gecerliHexMi(deger: string): boolean {
  return /^#[\da-f]{6}$/i.test(deger.trim());
}

function hextenHsvye(hex: string): HsvRenk {
  const temiz = gecerliHexMi(hex) ? hex.trim().slice(1) : "64748b";
  const r = parseInt(temiz.slice(0, 2), 16) / 255;
  const g = parseInt(temiz.slice(2, 4), 16) / 255;
  const b = parseInt(temiz.slice(4, 6), 16) / 255;

  const maks = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const fark = maks - min;

  let h = 0;
  if (fark > 0) {
    if (maks === r) {
      h = ((g - b) / fark + (g < b ? 6 : 0)) * 60;
    } else if (maks === g) {
      h = ((b - r) / fark + 2) * 60;
    } else {
      h = ((r - g) / fark + 4) * 60;
    }
  }

  const s = maks === 0 ? 0 : fark / maks;
  const v = maks;
  return { h: Math.round(h) % 360, s, v };
}

function hsvdenHexe({ h, s, v }: HsvRenk): string {
  const ton = ((h % 360) + 360) % 360;
  const c = v * s;
  const x = c * (1 - Math.abs(((ton / 60) % 2) - 1));
  const m = v - c;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  const bolge = Math.floor(ton / 60);
  if (bolge === 0) [r1, g1, b1] = [c, x, 0];
  else if (bolge === 1) [r1, g1, b1] = [x, c, 0];
  else if (bolge === 2) [r1, g1, b1] = [0, c, x];
  else if (bolge === 3) [r1, g1, b1] = [0, x, c];
  else if (bolge === 4) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];

  const kanalaCevir = (kanal: number) =>
    Math.round(sinirla((kanal + m) * 255, 0, 255))
      .toString(16)
      .padStart(2, "0");

  return `#${kanalaCevir(r1)}${kanalaCevir(g1)}${kanalaCevir(b1)}`;
}

interface OzelRenkSeciciProps {
  value: string;
  onChange: (yeniRenk: string) => void;
}

export function OzelRenkSecici({ value, onChange }: OzelRenkSeciciProps) {
  const normalizeDeger = gecerliHexMi(value) ? value.toLowerCase() : "#64748b";
  const [hsv, setHsv] = useState<HsvRenk>(() => hextenHsvye(normalizeDeger));
  const [hexMetni, setHexMetni] = useState<string>(normalizeDeger.toUpperCase());
  const paletRef = useRef<HTMLDivElement>(null);
  const surukleniyorRef = useRef(false);

  useEffect(() => {
    setHexMetni(normalizeDeger.toUpperCase());
    setHsv((mevcut) => {
      if (hsvdenHexe(mevcut) === normalizeDeger) return mevcut;
      return hextenHsvye(normalizeDeger);
    });
  }, [normalizeDeger]);

  function hsvUygula(yeni: HsvRenk) {
    setHsv(yeni);
    const hex = hsvdenHexe(yeni);
    setHexMetni(hex.toUpperCase());
    onChange(hex);
  }

  function konumdanSec(clientX: number, clientY: number) {
    const kutu = paletRef.current?.getBoundingClientRect();
    if (!kutu || kutu.width <= 0 || kutu.height <= 0) return;
    const s = sinirla((clientX - kutu.left) / kutu.width, 0, 1);
    const v = sinirla(1 - (clientY - kutu.top) / kutu.height, 0, 1);
    hsvUygula({ h: hsv.h, s, v });
  }

  function isaretciBasladi(event: ReactPointerEvent<HTMLDivElement>) {
    event.preventDefault();
    surukleniyorRef.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    konumdanSec(event.clientX, event.clientY);
  }

  function isaretciHareket(event: ReactPointerEvent<HTMLDivElement>) {
    if (!surukleniyorRef.current) return;
    konumdanSec(event.clientX, event.clientY);
  }

  function isaretciBitti(event: ReactPointerEvent<HTMLDivElement>) {
    if (!surukleniyorRef.current) return;
    surukleniyorRef.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  return (
    <div className="ozel-renk-paneli" aria-label="Özel renk seçici">
      <div
        ref={paletRef}
        className="ozel-renk-tuvali"
        role="slider"
        tabIndex={0}
        aria-label="Renk doygunluğu ve parlaklığı"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(hsv.v * 100)}
        style={{ backgroundColor: `hsl(${hsv.h}, 100%, 50%)` }}
        onPointerDown={isaretciBasladi}
        onPointerMove={isaretciHareket}
        onPointerUp={isaretciBitti}
        onPointerCancel={isaretciBitti}
        onKeyDown={(event) => {
          const adim = event.shiftKey ? 0.1 : 0.03;
          if (event.key === "ArrowRight") {
            event.preventDefault();
            hsvUygula({ ...hsv, s: sinirla(hsv.s + adim, 0, 1) });
          } else if (event.key === "ArrowLeft") {
            event.preventDefault();
            hsvUygula({ ...hsv, s: sinirla(hsv.s - adim, 0, 1) });
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            hsvUygula({ ...hsv, v: sinirla(hsv.v + adim, 0, 1) });
          } else if (event.key === "ArrowDown") {
            event.preventDefault();
            hsvUygula({ ...hsv, v: sinirla(hsv.v - adim, 0, 1) });
          }
        }}
      >
        <span
          className="ozel-renk-imleci"
          style={{
            left: `${hsv.s * 100}%`,
            top: `${(1 - hsv.v) * 100}%`,
            backgroundColor: normalizeDeger,
          }}
          aria-hidden="true"
        />
      </div>

      <div className="ozel-renk-kontroller">
        <span
          className="ozel-renk-onizleme"
          style={{ backgroundColor: normalizeDeger }}
          aria-hidden="true"
        />
        <input
          type="range"
          className="renk-ton-cubugu"
          aria-label="Renk tonu"
          min={0}
          max={359}
          value={hsv.h}
          onChange={(event) => hsvUygula({ ...hsv, h: Number(event.target.value) })}
        />
      </div>

      <div className="ozel-renk-hex-satiri">
        <span className="ozel-renk-hex-etiket">Renk kodu</span>
        <input
          type="text"
          className="ozel-renk-hex-girdi"
          aria-label="HEX renk kodu"
          value={hexMetni}
          maxLength={7}
          spellCheck={false}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.preventDefault();
          }}
          onChange={(event) => {
            const ham = event.target.value.replace(/[^#0-9a-fA-F]/g, "");
            const bicimli = ham.startsWith("#") ? ham.slice(0, 7) : `#${ham.slice(0, 6)}`;
            setHexMetni(bicimli.toUpperCase());
            if (gecerliHexMi(bicimli)) {
              const kucuk = bicimli.toLowerCase();
              setHsv(hextenHsvye(kucuk));
              onChange(kucuk);
            }
          }}
          onBlur={() => {
            setHexMetni(normalizeDeger.toUpperCase());
          }}
        />
      </div>
    </div>
  );
}
