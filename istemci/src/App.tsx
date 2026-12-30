import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { AuthProvider } from "./context/AuthContext";
import { Duzen } from "./bilesenler/Duzen";
import { ErrorBoundary } from "./bilesenler/ErrorBoundary";
import { KorumaliRota } from "./bilesenler/KorumaliRota";
import { GirisSayfasi } from "./sayfalar/GirisSayfasi";
import { KayitSayfasi } from "./sayfalar/KayitSayfasi";
import { PanolarimSayfasi } from "./sayfalar/panolarimSayfasi";
import { BanaAtananlarSayfasi } from "./sayfalar/BanaAtananlarSayfasi";
import { PanoDetaySayfasi } from "./sayfalar/PanoDetaySayfasi";
import { KartDetaySayfasi } from "./sayfalar/KartDetaySayfasi";
import { YoneticiPaneli } from "./sayfalar/YoneticiPaneli";
import { YoneticiPanoSayfasi } from "./sayfalar/YoneticiPanoSayfasi";
import { ProfilSayfasi } from "./sayfalar/ProfilSayfasi";
import { BulunamadiSayfasi } from "./sayfalar/BulunamadiSayfasi";
import { useOturum } from "./hooks/useoturum";

function AnaSayfaYonlendirme() {
  const { kullanici, yukleniyor } = useOturum();
  if (yukleniyor) return <p>Yükleniyor…</p>;
  return <Navigate to={!kullanici ? "/giris" : kullanici.rol === "yonetici" ? "/yonetici" : "/panolarim"} replace />;
}

export function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route element={<Duzen />}>
              <Route index element={<AnaSayfaYonlendirme />} />
              <Route path="giris" element={<GirisSayfasi />} />
              <Route path="kayit" element={<KayitSayfasi />} />
              <Route path="profil" element={<KorumaliRota><ProfilSayfasi /></KorumaliRota>} />
              <Route path="panolarim" element={<KorumaliRota><PanolarimSayfasi /></KorumaliRota>} />
              <Route path="atananlar" element={<KorumaliRota><BanaAtananlarSayfasi /></KorumaliRota>} />
              <Route path="bana-atananlar" element={<KorumaliRota><BanaAtananlarSayfasi /></KorumaliRota>} />
              <Route path="panolar/:panoId" element={<KorumaliRota><PanoDetaySayfasi /></KorumaliRota>} />
              <Route path="panolar/:panoId/ayarlar" element={<KorumaliRota><PanoDetaySayfasi ayarlarGorunumu /></KorumaliRota>} />
              <Route path="panolar/:panoId/sutunlar/:sutunId" element={<KorumaliRota><PanoDetaySayfasi /></KorumaliRota>} />
              <Route path="panolar/:panoId/kartlar/:kartId" element={<KorumaliRota><KartDetaySayfasi /></KorumaliRota>} />
              <Route path="yonetim" element={<Navigate to="/yonetici" replace />} />
              <Route path="yonetici" element={<KorumaliRota rolGerekli="yonetici"><YoneticiPaneli /></KorumaliRota>} />
              <Route path="yonetici/panolar/:panoId" element={<KorumaliRota rolGerekli="yonetici"><YoneticiPanoSayfasi /></KorumaliRota>} />
              <Route path="*" element={<BulunamadiSayfasi />} />
            </Route>
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
