import type { Metadata } from "next";
import { MarketplaceApp } from "../components/MarketplaceApp";

export const metadata: Metadata = {
  title: "Altamira Mercado | Inicio",
  description:
    "Replica web funcional de marketplace con categorias, recomendaciones, publicaciones, chat y envios simulados.",
};

export default function MercadoLive() {
  return <MarketplaceApp />;
}
