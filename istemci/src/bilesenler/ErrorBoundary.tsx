import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryDurum {
  hata: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryDurum> {
  state: ErrorBoundaryDurum = { hata: null };

  static getDerivedStateFromError(hata: Error): ErrorBoundaryDurum {
    return { hata };
  }

  componentDidCatch(hata: Error, bilgi: ErrorInfo) {
    console.error("Beklenmeyen arayüz hatası:", hata, bilgi);
  }

  render() {
    if (this.state.hata) {
      return (
        <main className="sayfa-form" role="alert">
          <h1>Bir şeyler ters gitti</h1>
          <p>Beklenmeyen bir hata oluştu. Sayfayı yenileyerek tekrar deneyebilirsin.</p>
          <div className="islemler">
            <button type="button" onClick={() => window.location.reload()}>
              Sayfayı yenile
            </button>
            <button type="button" onClick={() => this.setState({ hata: null })}>
              Tekrar dene
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
