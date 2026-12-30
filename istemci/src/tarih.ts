const tarihBicimi = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
});

const tarihSaatBicimi = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
});

export function tarihYaz(tarih: string): string {
  const gun = tarih.slice(0, 10);
  const tarihNesnesi = new Date(`${gun}T00:00:00Z`);
  return Number.isNaN(tarihNesnesi.getTime()) ? "Tarih bilinmiyor" : tarihBicimi.format(tarihNesnesi);
}

export function tarihSaatYaz(zaman: string): string {
  const tarihNesnesi = new Date(zaman);
  return Number.isNaN(tarihNesnesi.getTime()) ? "Zaman bilinmiyor" : tarihSaatBicimi.format(tarihNesnesi);
}

export function gecikmisMi(sonTarih?: string | null): boolean {
  if (!sonTarih) return false;
  const gun = sonTarih.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(gun)) return false;
  const simdi = new Date();
  const yil = simdi.getFullYear();
  const ay = String(simdi.getMonth() + 1).padStart(2, "0");
  const bugunGun = String(simdi.getDate()).padStart(2, "0");
  const bugun = `${yil}-${ay}-${bugunGun}`;
  return gun < bugun;
}
