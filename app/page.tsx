import { redirect } from "next/navigation";

/**
 * La raiz del sitio lleva al marketplace, Altamira Mercado.
 * Estudiar Mejor sigue disponible en /estudiar-mejor.
 */
export default function Home() {
  redirect("/mercado-live");
}
