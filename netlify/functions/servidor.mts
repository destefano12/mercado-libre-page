/**
 * Toda la aplicacion corre en esta funcion de Netlify.
 *
 * `npm run build:netlify` deja en dist/server el servidor de vinext, que ya
 * habla Request -> Response igual que una funcion de Netlify; aca solo se lo
 * conecta. Los archivos estaticos (dist/client) los sirve Netlify antes de
 * llegar aca gracias a `preferStatic`.
 *
 * Las cuentas, el chat, las opiniones y los grupos viven en la base de datos
 * del sitio de Cloudflare, que ya funciona. Mientras Netlify no tenga una base
 * propia (TURSO_DATABASE_URL), todo /api/* se reenvia ahi: el acceso anda sin
 * configurar nada y las cuentas son las mismas en los dos sitios.
 */
// @ts-expect-error: lo genera la compilacion, no existe antes de compilar.
import servidor from "../../dist/server/index.js";

const API_CLOUDFLARE = "https://mercado-libre-page.benjaminag-administracion.workers.dev";

type Manejador = (pedido: Request, ...resto: unknown[]) => Promise<Response>;

const manejar: Manejador =
  typeof servidor === "function" ? servidor : servidor.fetch.bind(servidor);

const contexto = { waitUntil() {}, passThroughOnException() {} };

async function reenviarApi(pedido: Request, url: URL) {
  const destino = new URL(url.pathname + url.search, process.env.API_REMOTA || API_CLOUDFLARE);
  const cabeceras = new Headers(pedido.headers);
  cabeceras.delete("host");
  const tieneCuerpo = pedido.method !== "GET" && pedido.method !== "HEAD";

  const respuesta = await fetch(destino, {
    method: pedido.method,
    headers: cabeceras,
    body: tieneCuerpo ? await pedido.arrayBuffer() : undefined,
    redirect: "manual",
  });

  // fetch ya descomprimio el cuerpo: esas cabeceras dejarian de ser ciertas.
  const salida = new Headers(respuesta.headers);
  salida.delete("content-encoding");
  salida.delete("content-length");
  return new Response(respuesta.body, { status: respuesta.status, headers: salida });
}

export default function servirPedido(pedido: Request) {
  const url = new URL(pedido.url);
  if (url.pathname.startsWith("/api/") && !process.env.TURSO_DATABASE_URL) {
    return reenviarApi(pedido, url);
  }
  return manejar(pedido, {}, contexto);
}

export const config = {
  path: "/*",
  preferStatic: true,
};
