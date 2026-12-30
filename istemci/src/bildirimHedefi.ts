export function hedefeKaydirVeVurgula(hedefId: string, yedekId?: string): boolean {
  if (!hedefId) return false;
  const eleman =
    document.getElementById(hedefId) ?? (yedekId ? document.getElementById(yedekId) : null);
  if (!eleman) return false;
  eleman.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
  eleman.classList.remove("bildirim-hedef-vurgu");
  void eleman.offsetWidth;
  eleman.classList.add("bildirim-hedef-vurgu");
  window.setTimeout(() => {
    eleman.classList.remove("bildirim-hedef-vurgu");
  }, 2400);
  return true;
}
