import { useCallback, useState } from "react";

function renkleriOku(anahtar: string): Record<number, string> {
  try {
    const kayit: unknown = JSON.parse(localStorage.getItem(anahtar) ?? "{}");
    if (!kayit || typeof kayit !== "object") return {};
    return Object.fromEntries(
      Object.entries(kayit).filter(
        ([id, renk]) => /^\d+$/.test(id) && typeof renk === "string" && /^#[\da-f]{6}$/i.test(renk),
      ),
    );
  } catch {
    return {};
  }
}

export function useSutunRenkleri(panoId: string | undefined) {
  const renkAnahtari = `makit-sutun-renkleri-${panoId}`;
  const [sutunRenkleri, setSutunRenkleri] = useState<Record<number, string>>(() => renkleriOku(renkAnahtari));

  const kaydet = useCallback((yeniRenkler: Record<number, string>) => {
    try {
      localStorage.setItem(renkAnahtari, JSON.stringify(yeniRenkler));
    } catch { /* Depolama kapalıysa bu oturumda uygulanır. */ }
  }, [renkAnahtari]);

  const renkAyarla = useCallback((sutunId: number, renk: string) => {
    setSutunRenkleri((eski) => {
      const yeniRenkler = { ...eski, [sutunId]: renk };
      kaydet(yeniRenkler);
      return yeniRenkler;
    });
  }, [kaydet]);

  const renkSil = useCallback((sutunId: number) => {
    setSutunRenkleri((eski) => {
      if (!(sutunId in eski)) return eski;
      const yeniRenkler = { ...eski };
      delete yeniRenkler[sutunId];
      kaydet(yeniRenkler);
      return yeniRenkler;
    });
  }, [kaydet]);

  return { sutunRenkleri, renkAyarla, renkSil };
}
