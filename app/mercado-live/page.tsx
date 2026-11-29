import type { Metadata } from "next";
import { MarketplaceApp } from "../components/MarketplaceApp";

export const metadata: Metadata = {
  title: "Altamira Mercado | Inicio",
  description:
    "Replica web funcional de marketplace con categorias, recomendaciones, publicaciones, chat y envios simulados.",
  // El layout trae los iconos de Estudiar Mejor; el marketplace usa el de AMRP.
  icons: {
    icon: [
      { url: "/amrp-icono-48.png", sizes: "48x48", type: "image/png" },
      { url: "/amrp-icono-192.png", sizes: "192x192", type: "image/png" },
    ],
    shortcut: "/amrp-icono-48.png",
    apple: [{ url: "/amrp-icono-180.png", sizes: "180x180", type: "image/png" }],
  },
};

export default function MercadoLive() {
  return <MarketplaceApp />;
}
