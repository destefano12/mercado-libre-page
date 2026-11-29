"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import altamiraLogo from "@/IMG/marca/altamira-mercado-logo.svg";
import homeHero from "@/IMG/marca/home-hero-altamira.svg";
import headerOffer from "@/IMG/marca/header-offer-altamira.svg";
import newBuyerIcon from "@/IMG/official/new-buyer.svg";
import registrationIcon from "@/IMG/official/registration.svg";
import paymentMethodsIcon from "@/IMG/official/payment-methods.svg";
import categoryVehicles from "@/IMG/official/category-vehicles.webp";
import categoryProperties from "@/IMG/official/category-properties.webp";
import categoryTechnology from "@/IMG/official/category-technology.webp";
import categoryFashion from "@/IMG/official/category-fashion.webp";
import categoryHome from "@/IMG/official/category-home.webp";
import categoryTools from "@/IMG/official/category-tools.webp";
import categoryStreaming from "@/IMG/official/category-streaming.webp";
import categorySupermarket from "@/IMG/official/category-supermarket.webp";
import disneyWidget from "@/IMG/official/disney-widget.jpg";
import hboWidget from "@/IMG/official/hbo-widget.jpg";
import fashionCampaign from "@/IMG/official/fashion-campaign-original.png";
import disneyHero from "@/IMG/streaming/disney-hero.webp";
import primeHero from "@/IMG/streaming/prime-video-hero.avif";
import {
  playMedia,
  supermarketAisleImages,
  supermarketBrandImages,
} from "../data/marketplaceVisuals";
import {
  categories,
  type CategoryId,
  type ChatThread,
  type Listing,
} from "../data/marketplace";
import {
  getRecommendationShelves,
  inferCategoryFromText,
  matchesCategoryFilter,
  matchesListingQuery,
  sortListingsForCategory,
} from "../lib/recommendations";
import {
  useMarketplaceStore,
  type PublishListingInput,
} from "../lib/useMarketplaceStore";
import { AuthModal } from "./AuthModal";
import { ChatDock } from "./ChatDock";
import { MessagesView } from "./MessagesView";
import { formatPrice, ListingVisual, ProductCard } from "./ProductCard";
import { PublishModal } from "./PublishModal";
import { ReviewSection } from "./ReviewSection";
import { ShippingMap, type LiveCourierLocation } from "./ShippingMap";
import { EstantesPersonales } from "./nuevo/EstantesPersonales";
import { PortadaCategoria } from "./nuevo/PortadaCategoria";
import { RegistroActividad } from "./nuevo/RegistroActividad";

type ViewName =
  | "home"
  | "results"
  | "detail"
  | "purchases"
  | "coupons"
  | "offers"
  | "favorites"
  | "messages"
  | "play"
  | "help"
  | "cart"
  | "jobs"
  | "work"
  | "work-admin";

interface WorkApplication {
  id: string;
  userId: string;
  userName: string;
  robloxUsername: string;
  robloxUserId: string;
  discordUsername: string;
  discordId: string;
  email: string;
  age: number;
  characterName: string;
  rpExperience: string;
  workExperience: string;
  availability: string;
  desiredWork: string;
  additionalInfo: string;
  status: "pending" | "accepted" | "rejected";
  reviewNote: string;
  createdAt: string;
}

interface WorkerProfile {
  available: boolean;
  completedCount: number;
  totalRewards: number;
  totalKm: number;
  totalMinutes: number;
  level: number;
  xp: number;
}

interface WorkOrder {
  id: string;
  kind: string;
  product: string;
  quantity: number;
  clientName: string;
  address: string;
  house: string;
  distanceKm: number;
  reward: number;
  etaMinutes: number;
  difficulty: string;
  status: "offered" | "preparing" | "pickup" | "active" | "delivered" | "cancelled";
  coordinationNote: string;
  createdAt: string;
}

interface WorkSnapshot {
  application: WorkApplication | null;
  worker: WorkerProfile | null;
  orders: WorkOrder[];
  isAdmin: boolean;
  applications: WorkApplication[];
}

interface ErlcPlayerLocation {
  LocationX?: number;
  LocationZ?: number;
  PostalCode?: string;
  StreetName?: string;
  BuildingNumber?: string;
}

interface ErlcPlayer {
  Player: string;
  Permission?: string;
  Team?: string;
  Location?: ErlcPlayerLocation;
  WantedStars?: number;
}

interface ErlcServerResponse {
  ok?: boolean;
  server?: {
    Players?: ErlcPlayer[];
  };
}

interface MarketplaceCoupon {
  code: string;
  title: string;
  detail: string;
  categoryId: CategoryId | "all";
  kind: "percent" | "fixed" | "shipping";
  value: number;
  minimum: number;
  cap?: number;
  expires: string;
  icon: string;
  tag: "terminan-hoy" | "mas-usados" | "nuevos";
}

const emptyWorkForm = {
  robloxUsername: "",
  robloxUserId: "",
  discordUsername: "",
  discordId: "",
  email: "",
  age: "",
  characterName: "",
  rpExperience: "",
  workExperience: "",
  availability: "",
  desiredWork: "Repartidor",
  additionalInfo: "",
  termsAccepted: false,
};

function workOrderActionLabel(status: WorkOrder["status"]) {
  if (status === "offered") return "Aceptar: se esta preparando";
  if (status === "preparing") return "Aceptar: producto retirado";
  if (status === "pickup") return "Aceptar: salir en camino";
  if (status === "active") return "Aceptar: entregado";
  return "Aceptar";
}

function workOrderStatusLabel(status: WorkOrder["status"]) {
  if (status === "offered") return "Pedido recibido";
  if (status === "preparing") return "Producto en preparacion";
  if (status === "pickup") return "Producto retirado";
  if (status === "active") return "Repartidor en camino";
  if (status === "delivered") return "Entregado";
  return "Cancelado";
}

function parseErlcPlayer(player: ErlcPlayer): LiveCourierLocation | null {
  const [name, robloxUserId] = player.Player.split(":");
  if (!name || !robloxUserId) {
    return null;
  }
  return {
    player: name,
    robloxUserId,
    team: player.Team ?? "Sin equipo",
    worldX: player.Location?.LocationX,
    worldZ: player.Location?.LocationZ,
    postalCode: player.Location?.PostalCode,
    streetName: player.Location?.StreetName,
    buildingNumber: player.Location?.BuildingNumber,
  };
}

function assetSource(asset: string | { src: string }) {
  return typeof asset === "string" ? asset : asset.src;
}

const officialAssets = {
  logo: assetSource(altamiraLogo),
  hero: assetSource(homeHero),
  headerOffer: assetSource(headerOffer),
  newBuyer: assetSource(newBuyerIcon),
  registration: assetSource(registrationIcon),
  paymentMethods: assetSource(paymentMethodsIcon),
  playDisney: assetSource(disneyWidget),
  playHbo: assetSource(hboWidget),
  fashionCampaign: assetSource(fashionCampaign),
  playDisneyHero: assetSource(disneyHero),
  playPrimeHero: assetSource(primeHero),
};

const categoryImages: Partial<Record<CategoryId, string>> = {
  vehiculos: assetSource(categoryVehicles),
  inmuebles: assetSource(categoryProperties),
  streaming: assetSource(categoryStreaming),
  tecnologia: assetSource(categoryTechnology),
  moda: assetSource(categoryFashion),
  hogar: assetSource(categoryHome),
  herramientas: assetSource(categoryTools),
  supermercado: assetSource(categorySupermarket),
};

const fallbackCategoryImage = assetSource(categoryHome);

const categoryMenuOrder: CategoryId[] = [
  "vehiculos",
  "inmuebles",
  "supermercado",
  "tecnologia",
  "internacional",
  "hogar",
  "electrodomesticos",
  "herramientas",
  "construccion",
  "deportes",
  "accesorios-vehiculos",
  "negocio",
  "mascotas",
  "moda",
  "juegos",
  "bebes",
  "belleza",
  "salud",
  "industrias",
  "agro",
  "sustentables",
  "servicios",
  "mas-vendidos",
  "tiendas-oficiales",
];

const marketplaceCoupons: MarketplaceCoupon[] = [
  {
    code: "TECNO50000",
    title: "$ 50.000 OFF Cupón en tecnología",
    detail: "En productos seleccionados de tecnología",
    categoryId: "tecnologia",
    kind: "fixed",
    value: 50000,
    minimum: 505000,
    cap: 50000,
    expires: "Vence el viernes",
    icon: "🏪",
    tag: "mas-usados",
  },
  {
    code: "TECNO15",
    title: "15% OFF ELECTROBEAUTY",
    detail: "Celulares, electrónica y accesorios",
    categoryId: "tecnologia",
    kind: "percent",
    value: 15,
    minimum: 70000,
    cap: 11500,
    expires: "Vence el domingo",
    icon: "🧴",
    tag: "nuevos",
  },
  {
    code: "PLAY15",
    title: "15% OFF Mercado Play",
    detail: "HBO Max, Disney+, Prime Video y digitales",
    categoryId: "streaming",
    kind: "percent",
    value: 15,
    minimum: 5000,
    cap: 3000,
    expires: "Termina hoy",
    icon: "🎬",
    tag: "terminan-hoy",
  },
  {
    code: "SUPER8000",
    title: "$ 8.000 OFF Supermercado",
    detail: "Bebidas, almacén, limpieza y packs",
    categoryId: "supermercado",
    kind: "fixed",
    value: 8000,
    minimum: 45000,
    cap: 8000,
    expires: "Vence el sábado",
    icon: "🛒",
    tag: "mas-usados",
  },
  {
    code: "HOGAR10",
    title: "10% OFF Hogar y muebles",
    detail: "Muebles, decoración y productos del hogar",
    categoryId: "hogar",
    kind: "percent",
    value: 10,
    minimum: 39000,
    cap: 12000,
    expires: "Vence el sábado",
    icon: "🏠",
    tag: "nuevos",
  },
  {
    code: "MODA20",
    title: "20% OFF Moda",
    detail: "Ropa, calzado y accesorios",
    categoryId: "moda",
    kind: "percent",
    value: 20,
    minimum: 30000,
    cap: 9000,
    expires: "Termina hoy",
    icon: "👕",
    tag: "terminan-hoy",
  },
  {
    code: "AUTO30000",
    title: "$ 30.000 OFF Vehículos",
    detail: "Vehículos y accesorios seleccionados",
    categoryId: "vehiculos",
    kind: "fixed",
    value: 30000,
    minimum: 250000,
    cap: 30000,
    expires: "Vence el lunes",
    icon: "🚗",
    tag: "mas-usados",
  },
  {
    code: "TODO5",
    title: "5% OFF en publicaciones online",
    detail: "Para cualquier categoría con compra mínima",
    categoryId: "all",
    kind: "percent",
    value: 5,
    minimum: 15000,
    cap: 6000,
    expires: "Vence el viernes",
    icon: "🎟️",
    tag: "nuevos",
  },
];

const supermarketAisles = [
  { id: "offers", label: "Ofertas", query: "oferta supermercado", image: supermarketAisleImages.offers },
  { id: "pantry", label: "Despensa", query: "despensa", image: supermarketAisleImages.pantry },
  { id: "drinks", label: "Bebidas alcohólicas", query: "bebidas alcohólicas", image: supermarketAisleImages.drinks },
  { id: "care", label: "Higiene personal y belleza", query: "higiene personal", image: supermarketAisleImages.care },
  { id: "cleaning", label: "Limpieza del hogar", query: "limpieza del hogar", image: supermarketAisleImages.cleaning },
  { id: "soft-drinks", label: "Agua, jugos y gaseosas", query: "agua jugos gaseosas", image: supermarketAisleImages["soft-drinks"] },
  { id: "dairy", label: "Lácteos", query: "lácteos", image: supermarketAisleImages.dairy },
  { id: "babies", label: "Bebés", query: "bebés", image: supermarketAisleImages.babies },
  { id: "pharmacy", label: "Farmacia", query: "farmacia", image: supermarketAisleImages.pharmacy },
] as const;

const fashionDeals = [
  ["Calzado", "40% OFF"],
  ["Camperas y abrigos", "50% OFF"],
  ["Zapatillas", "40% OFF"],
  ["Sweaters y buzos", "45% OFF"],
  ["Remeras", "50% OFF"],
  ["Jeans y pantalones", "40% OFF"],
  ["Ropa interior", "35% OFF"],
];

const fashionBrands = ["briganti", "47 STREET", "PORTSAID", "SWEET", "PARKA", "CHEEKY", "JUANITA JO"];

type OfferTabId = "all" | "flash" | "best" | "phones" | "notebooks" | "clearance";

const offerTabs: Array<{ id: OfferTabId; label: string }> = [
  { id: "all", label: "Todas las ofertas" },
  { id: "flash", label: "Ofertas relámpago" },
  { id: "best", label: "Precios imbatibles" },
  { id: "phones", label: "Celulares" },
  { id: "notebooks", label: "Notebooks" },
  { id: "clearance", label: "Liquidación" },
];

const offerCategories = [
  "Accesorios para Vehículos",
  "Agro",
  "Alimentos y Bebidas",
  "Arte, Librería y Mercería",
  "Bebés",
  "Belleza y Cuidado Personal",
  "Celulares y Teléfonos",
  "Computación",
  "Consolas y Videojuegos",
  "Construcción",
  "Deportes y Fitness",
  "Electrodomésticos",
];

const offerCategoryIds: Record<string, CategoryId> = {
  "Accesorios para Vehículos": "accesorios-vehiculos",
  Agro: "agro",
  "Alimentos y Bebidas": "supermercado",
  "Arte, Librería y Mercería": "hogar",
  Bebés: "bebes",
  "Belleza y Cuidado Personal": "belleza",
  "Celulares y Teléfonos": "tecnologia",
  Computación: "tecnologia",
  "Consolas y Videojuegos": "juegos",
  Construcción: "construccion",
  "Deportes y Fitness": "deportes",
  Electrodomésticos: "electrodomesticos",
};

const helpTopics = {
  protected: {
    label: "Qué es Compra Protegida",
    body: "Tu pago queda protegido durante la compra. Si el producto no llega o no coincide con la publicación, podés iniciar un reclamo desde Mis compras.",
    action: "Ver mis compras",
    view: "purchases" as ViewName,
  },
  payments: {
    label: "Cómo puedo pagar una compra",
    body: "Antes de confirmar vas a ver el precio final, el descuento del cupón y el total. En esta demo las compras se confirman desde el carrito.",
    action: "Ir al carrito",
    view: "cart" as ViewName,
  },
  coupons: {
    label: "Ayuda con cupones",
    body: "Cada cupón indica categoría, compra mínima y tope. El descuento se calcula antes de confirmar y queda registrado en la compra.",
    action: "Ver cupones",
    view: "coupons" as ViewName,
  },
  faq: {
    label: "Explorá las preguntas frecuentes",
    body: "Encontrá respuestas sobre compras, ventas, publicaciones, entregas, seguridad de la cuenta y conversaciones entre usuarios.",
    action: "Contactarnos",
    view: "messages" as ViewName,
  },
};

type HelpTopicId = keyof typeof helpTopics;

type PlayTab = "inicio" | "gratis" | "peliculas" | "series" | "max" | "disney" | "vix" | "universal" | "alquileres";

interface PlayContentItem {
  id: string;
  title: string;
  kind: "Película" | "Serie" | "Suscripción";
  tab: PlayTab;
  tabs?: PlayTab[];
  provider: string;
  image: string;
  badge: string;
  meta: string;
  description: string;
  listingMatch?: string;
}

const playTabs: Array<{ id: PlayTab; label: string }> = [
  { id: "inicio", label: "Inicio" },
  { id: "gratis", label: "Gratis" },
  { id: "peliculas", label: "Películas" },
  { id: "series", label: "Series" },
  { id: "max", label: "HBO Max" },
  { id: "disney", label: "Disney+" },
  { id: "vix", label: "ViX" },
  { id: "universal", label: "Universal+" },
  { id: "alquileres", label: "Alquileres" },
];

const playHeroSlides: PlayContentItem[] = [
  {
    id: "paramount-benefit",
    title: "Suscribite a Paramount+ con 15% OFF",
    kind: "Suscripción",
    tab: "inicio",
    provider: "Paramount+",
    image: playMedia.heroParamount,
    badge: "15% OFF",
    meta: "Pagás $ 5.738/mes",
    description: "Con Paramount+ disfrutá mucho más contenido desde Mercado Play.",
    listingMatch: "prime video",
  },
  {
    id: "disney-benefit",
    title: "Disney+ y ESPN en tus pantallas",
    kind: "Suscripción",
    tab: "disney",
    provider: "Disney+",
    image: officialAssets.playDisneyHero,
    badge: "Contenido familiar",
    meta: "Series, películas y deportes",
    description: "Accedé a entretenimiento digital y activá beneficios desde tu cuenta.",
    listingMatch: "disney",
  },
  {
    id: "hbo-benefit",
    title: "Suscribite a HBO Max con 15% OFF",
    kind: "Suscripción",
    tab: "max",
    provider: "HBO Max",
    image: playMedia.heroHbo,
    badge: "15% OFF",
    meta: "Series premium y películas",
    description: "Aprovechá el beneficio disponible para entretenimiento digital.",
    listingMatch: "hbo",
  },
  {
    id: "spiderman-hero",
    title: "El Hombre Araña 2",
    kind: "Película",
    tab: "gratis",
    provider: "Mercado Play",
    image: playMedia.heroSpiderman,
    badge: "Ver gratis",
    meta: "+14 | Ciencia ficción y acción | 2 h 7 min",
    description: "Peter Parker enfrenta un nuevo desafío mientras intenta ordenar su vida.",
  },
  {
    id: "harry-potter-hero",
    title: "Harry Potter y la Piedra Filosofal",
    kind: "Película",
    tab: "alquileres",
    provider: "Mercado Play",
    image: playMedia.heroHarryPotter,
    badge: "30% OFF",
    meta: "+12 | Fantasía y aventura | 2 h 32 min",
    description: "El comienzo de la saga mágica está disponible para alquilar.",
  },
  {
    id: "illusionists-hero",
    title: "Los ilusionistas: Nada es lo que parece",
    kind: "Película",
    tab: "gratis",
    provider: "Mercado Play",
    image: playMedia.heroIllusionists,
    badge: "Ver gratis",
    meta: "+14 | Thriller y misterio | 1 h 55 min",
    description: "Un grupo de ilusionistas queda en el centro de una investigación.",
  },
  {
    id: "affair-hero",
    title: "The Affair",
    kind: "Serie",
    tab: "series",
    provider: "Mercado Play",
    image: playMedia.heroTheAffair,
    badge: "Ver gratis",
    meta: "+16 | Drama | 5 temporadas",
    description: "Un drama contado desde distintas perspectivas y con temporadas completas.",
  },
];

const playContent: PlayContentItem[] = [
  {
    id: "spiderman-2",
    title: "El Hombre Araña 2",
    kind: "Película",
    tab: "gratis",
    tabs: ["peliculas"],
    provider: "Mercado Play",
    image: playMedia.heroSpiderman,
    badge: "Ver gratis",
    meta: "+14 | Acción | 2 h 7 min | 2004",
    description: "Acción y ciencia ficción en una de las aventuras más recordadas del héroe.",
  },
  {
    id: "illusionists",
    title: "Los ilusionistas: Nada es lo que parece",
    kind: "Película",
    tab: "gratis",
    tabs: ["peliculas"],
    provider: "Mercado Play",
    image: playMedia.heroIllusionists,
    badge: "Ver gratis",
    meta: "+14 | Thriller | 1 h 55 min | 2013",
    description: "Misterio, espectáculo y una investigación que sigue cada truco.",
  },
  {
    id: "the-affair",
    title: "The Affair",
    kind: "Serie",
    tab: "gratis",
    tabs: ["series"],
    provider: "Mercado Play",
    image: playMedia.heroTheAffair,
    badge: "Ver gratis",
    meta: "+16 | Drama | 5 temporadas | 2014",
    description: "Una historia dramática narrada desde puntos de vista diferentes.",
  },
  {
    id: "ice-age",
    title: "La era de hielo",
    kind: "Película",
    tab: "gratis",
    tabs: ["peliculas"],
    provider: "Mercado Play",
    image: playMedia.iceAge,
    badge: "Ver gratis",
    meta: "ATP | Animación y aventura | 1 h 21 min",
    description: "Una aventura familiar para disfrutar en cualquier momento.",
  },
  {
    id: "rio",
    title: "Río",
    kind: "Película",
    tab: "gratis",
    tabs: ["peliculas"],
    provider: "Mercado Play",
    image: playMedia.rio,
    badge: "Ver gratis",
    meta: "ATP | Animación y comedia | 1 h 36 min",
    description: "Música, color y una aventura familiar ambientada en Río de Janeiro.",
  },
  {
    id: "top-gun-maverick",
    title: "Top Gun: Maverick",
    kind: "Película",
    tab: "gratis",
    tabs: ["peliculas"],
    provider: "Paramount+",
    image: playMedia.topGunMaverick,
    badge: "Destacada",
    meta: "+13 | Acción y drama | 2 h 10 min",
    description: "Aviación, velocidad y una nueva misión para pilotos de élite.",
  },
  {
    id: "deja-vu",
    title: "Déjà Vu",
    kind: "Película",
    tab: "gratis",
    tabs: ["peliculas"],
    provider: "Mercado Play",
    image: playMedia.dejaVu,
    badge: "Ver gratis",
    meta: "+13 | Acción y suspenso | 2 h 6 min",
    description: "Una investigación extraordinaria pone a prueba el tiempo y la memoria.",
  },
  {
    id: "historias-cruzadas",
    title: "Historias cruzadas",
    kind: "Película",
    tab: "gratis",
    tabs: ["peliculas"],
    provider: "Mercado Play",
    image: playMedia.historiasCruzadas,
    badge: "Recomendada",
    meta: "+13 | Drama | 2 h 26 min",
    description: "Una historia humana sobre vínculos, coraje y cambios sociales.",
  },
  {
    id: "scary-movie",
    title: "Scary Movie",
    kind: "Película",
    tab: "gratis",
    tabs: ["peliculas", "universal"],
    provider: "Universal+",
    image: playMedia.scaryMovie,
    badge: "Ver gratis",
    meta: "+16 | Comedia | 1 h 28 min",
    description: "Una comedia que parodia los grandes clásicos del terror.",
  },
  {
    id: "como-perder-hombre",
    title: "Cómo perder a un hombre en 10 días",
    kind: "Película",
    tab: "gratis",
    tabs: ["peliculas"],
    provider: "Mercado Play",
    image: playMedia.comoPerderHombre,
    badge: "Ver gratis",
    meta: "+13 | Comedia romántica | 1 h 56 min",
    description: "Dos planes opuestos se cruzan en una comedia romántica.",
  },
  {
    id: "dungeons-dragons",
    title: "Dungeons & Dragons: Honor entre ladrones",
    kind: "Película",
    tab: "peliculas",
    provider: "Paramount+",
    image: playMedia.dungeonsDragons,
    badge: "Nuevo",
    meta: "+13 | Fantasía y aventura | 2 h 14 min",
    description: "Un equipo improbable se embarca en una misión llena de humor y fantasía.",
  },
  {
    id: "mickey-17",
    title: "Mickey 17",
    kind: "Película",
    tab: "max",
    tabs: ["peliculas"],
    provider: "HBO Max",
    image: playMedia.mickey17,
    badge: "Estreno",
    meta: "+16 | Ciencia ficción | 2 h 17 min",
    description: "Ciencia ficción con una misión espacial que cambia todas las reglas.",
    listingMatch: "hbo",
  },
  {
    id: "man-of-steel",
    title: "El hombre de acero",
    kind: "Película",
    tab: "max",
    tabs: ["peliculas"],
    provider: "HBO Max",
    image: playMedia.manOfSteel,
    badge: "Acción",
    meta: "+13 | Acción y aventura | 2 h 23 min",
    description: "El origen de un héroe que debe decidir qué representa para el mundo.",
    listingMatch: "hbo",
  },
  {
    id: "i-am-legend",
    title: "Soy leyenda",
    kind: "Película",
    tab: "max",
    tabs: ["peliculas"],
    provider: "HBO Max",
    image: playMedia.iAmLegend,
    badge: "Top 10",
    meta: "+16 | Ciencia ficción | 1 h 41 min",
    description: "Supervivencia y ciencia ficción en una ciudad completamente transformada.",
    listingMatch: "hbo",
  },
  {
    id: "dune",
    title: "Duna",
    kind: "Película",
    tab: "max",
    tabs: ["peliculas"],
    provider: "HBO Max",
    image: playMedia.dune,
    badge: "Imperdible",
    meta: "+13 | Ciencia ficción | 2 h 35 min",
    description: "Una épica de ciencia ficción situada en el planeta más importante del universo.",
    listingMatch: "hbo",
  },
  {
    id: "inception",
    title: "El origen",
    kind: "Película",
    tab: "max",
    tabs: ["peliculas"],
    provider: "HBO Max",
    image: playMedia.inception,
    badge: "Clásico",
    meta: "+13 | Ciencia ficción | 2 h 28 min",
    description: "Un equipo se adentra en los sueños para completar una misión imposible.",
    listingMatch: "hbo",
  },
  {
    id: "godzilla",
    title: "Godzilla",
    kind: "Película",
    tab: "max",
    tabs: ["peliculas"],
    provider: "HBO Max",
    image: playMedia.godzilla,
    badge: "Acción",
    meta: "+13 | Acción | 2 h 3 min",
    description: "Una amenaza gigantesca cambia el equilibrio del planeta.",
    listingMatch: "hbo",
  },
  {
    id: "dune-part-two",
    title: "Duna: Parte Dos",
    kind: "Película",
    tab: "max",
    tabs: ["peliculas"],
    provider: "HBO Max",
    image: playMedia.dunePartTwo,
    badge: "Top 10",
    meta: "+13 | Ciencia ficción | 2 h 46 min",
    description: "La lucha por Arrakis continúa con nuevas alianzas y grandes decisiones.",
    listingMatch: "hbo",
  },
  {
    id: "the-conjuring",
    title: "El Conjuro",
    kind: "Película",
    tab: "max",
    tabs: ["peliculas"],
    provider: "HBO Max",
    image: playMedia.theConjuring,
    badge: "Terror",
    meta: "+16 | Terror | 1 h 52 min",
    description: "Una investigación paranormal enfrenta un caso especialmente inquietante.",
    listingMatch: "hbo",
  },
  {
    id: "friends",
    title: "Friends",
    kind: "Serie",
    tab: "series",
    tabs: ["max"],
    provider: "HBO Max",
    image: playMedia.friends,
    badge: "Serie completa",
    meta: "+13 | Comedia | 10 temporadas",
    description: "Seis amigos atraviesan juntos la vida cotidiana en Nueva York.",
    listingMatch: "hbo",
  },
  {
    id: "under-the-dome",
    title: "Under the Dome",
    kind: "Serie",
    tab: "series",
    provider: "Mercado Play",
    image: playMedia.underTheDome,
    badge: "Ver gratis",
    meta: "+16 | Drama y misterio | 3 temporadas",
    description: "Una comunidad queda aislada por una barrera que nadie logra explicar.",
  },
  {
    id: "csi-miami",
    title: "CSI: Miami",
    kind: "Serie",
    tab: "series",
    provider: "Mercado Play",
    image: playMedia.csiMiami,
    badge: "Ver gratis",
    meta: "+16 | Policial | 10 temporadas",
    description: "Casos criminales investigados con ciencia forense y trabajo en equipo.",
  },
  {
    id: "the-nanny",
    title: "La niñera",
    kind: "Serie",
    tab: "series",
    provider: "Mercado Play",
    image: playMedia.theNanny,
    badge: "Comedia",
    meta: "ATP | Comedia | 6 temporadas",
    description: "Una comedia familiar con una protagonista de personalidad inolvidable.",
  },
  {
    id: "the-rookie",
    title: "The Rookie",
    kind: "Serie",
    tab: "series",
    provider: "Mercado Play",
    image: playMedia.theRookie,
    badge: "Top 10",
    meta: "+13 | Policial | 7 temporadas",
    description: "Un nuevo comienzo dentro de la policía exige aprender desde cero.",
  },
  {
    id: "the-good-wife",
    title: "The Good Wife",
    kind: "Serie",
    tab: "series",
    provider: "Mercado Play",
    image: playMedia.theGoodWife,
    badge: "Drama",
    meta: "+13 | Drama legal | 7 temporadas",
    description: "Una abogada reconstruye su carrera mientras enfrenta casos complejos.",
  },
  {
    id: "fbi",
    title: "FBI",
    kind: "Serie",
    tab: "series",
    provider: "Mercado Play",
    image: playMedia.fbi,
    badge: "Nuevos episodios",
    meta: "+13 | Acción y policial | 8 temporadas",
    description: "Investigaciones de alto riesgo a cargo de agentes federales.",
  },
  {
    id: "harry-potter-1",
    title: "Harry Potter y la Piedra Filosofal",
    kind: "Película",
    tab: "alquileres",
    provider: "Mercado Play",
    image: playMedia.harryPotter1,
    badge: "30% OFF",
    meta: "+12 | Fantasía | 2 h 32 min",
    description: "El inicio de la historia en Hogwarts.",
  },
  {
    id: "harry-potter-2",
    title: "Harry Potter y la Cámara Secreta",
    kind: "Película",
    tab: "alquileres",
    provider: "Mercado Play",
    image: playMedia.harryPotter2,
    badge: "30% OFF",
    meta: "+12 | Fantasía | 2 h 41 min",
    description: "Un nuevo misterio aparece dentro de Hogwarts.",
  },
  {
    id: "harry-potter-3",
    title: "Harry Potter y el Prisionero de Azkaban",
    kind: "Película",
    tab: "alquileres",
    provider: "Mercado Play",
    image: playMedia.harryPotter3,
    badge: "30% OFF",
    meta: "+12 | Fantasía | 2 h 22 min",
    description: "Secretos del pasado cambian la historia de Harry.",
  },
  {
    id: "harry-potter-4",
    title: "Harry Potter y el Cáliz de Fuego",
    kind: "Película",
    tab: "alquileres",
    provider: "Mercado Play",
    image: playMedia.harryPotter4,
    badge: "30% OFF",
    meta: "+12 | Fantasía | 2 h 37 min",
    description: "El Torneo de los Tres Magos llega a Hogwarts.",
  },
  {
    id: "harry-potter-5",
    title: "Harry Potter y la Orden del Fénix",
    kind: "Película",
    tab: "alquileres",
    provider: "Mercado Play",
    image: playMedia.harryPotter5,
    badge: "30% OFF",
    meta: "+12 | Fantasía | 2 h 18 min",
    description: "Los estudiantes se preparan para defenderse de una amenaza creciente.",
  },
  {
    id: "harry-potter-6",
    title: "Harry Potter y el Misterio del Príncipe",
    kind: "Película",
    tab: "alquileres",
    provider: "Mercado Play",
    image: playMedia.harryPotter6,
    badge: "30% OFF",
    meta: "+12 | Fantasía | 2 h 33 min",
    description: "Una investigación revela información decisiva sobre el enemigo.",
  },
  {
    id: "harry-potter-7",
    title: "Harry Potter y las Reliquias de la Muerte - Parte 1",
    kind: "Película",
    tab: "alquileres",
    provider: "Mercado Play",
    image: playMedia.harryPotter7,
    badge: "30% OFF",
    meta: "+12 | Fantasía | 2 h 26 min",
    description: "La búsqueda final comienza lejos de Hogwarts.",
  },
  {
    id: "harry-potter-8",
    title: "Harry Potter y las Reliquias de la Muerte - Parte 2",
    kind: "Película",
    tab: "alquileres",
    provider: "Mercado Play",
    image: playMedia.harryPotter8,
    badge: "30% OFF",
    meta: "+12 | Fantasía | 2 h 10 min",
    description: "La saga concluye con la batalla decisiva.",
  },
  {
    id: "vix-pass",
    title: "Probá ViX Premium",
    kind: "Suscripción",
    tab: "vix",
    provider: "ViX Premium",
    image: officialAssets.playDisneyHero,
    badge: "7 días gratis",
    meta: "Películas, series y deportes",
    description: "Activá el período de prueba desde la sección de beneficios.",
  },
  {
    id: "universal-pass",
    title: "Probá Universal+",
    kind: "Suscripción",
    tab: "universal",
    provider: "Universal+",
    image: officialAssets.playPrimeHero,
    badge: "7 días gratis",
    meta: "Películas y canales",
    description: "Accedé al beneficio disponible para tu cuenta.",
  },
];

const playHomeShelves: Array<{
  title: string;
  tab: PlayTab;
  ids: string[];
}> = [
  {
    title: "Películas gratis para ver ahora",
    tab: "gratis",
    ids: [
      "spiderman-2",
      "illusionists",
      "ice-age",
      "rio",
      "top-gun-maverick",
      "deja-vu",
      "historias-cruzadas",
      "scary-movie",
      "como-perder-hombre",
    ],
  },
  {
    title: "Series para maratonear",
    tab: "series",
    ids: [
      "the-affair",
      "friends",
      "under-the-dome",
      "csi-miami",
      "the-nanny",
      "the-rookie",
      "the-good-wife",
      "fbi",
    ],
  },
  {
    title: "Grandes historias en HBO Max",
    tab: "max",
    ids: [
      "mickey-17",
      "man-of-steel",
      "i-am-legend",
      "dune",
      "inception",
      "godzilla",
      "dune-part-two",
      "the-conjuring",
    ],
  },
  {
    title: "Saga Harry Potter: 30% OFF",
    tab: "alquileres",
    ids: [
      "harry-potter-1",
      "harry-potter-2",
      "harry-potter-3",
      "harry-potter-4",
      "harry-potter-5",
      "harry-potter-6",
      "harry-potter-7",
      "harry-potter-8",
    ],
  },
];

function useSelectedThread(
  state: ReturnType<typeof useMarketplaceStore>["state"],
  activeUserId: string | undefined,
  listing?: Listing,
  selectedThreadId?: string | null,
) {
  return useMemo(() => {
    if (!listing) {
      return undefined;
    }

    if (selectedThreadId) {
      return state.chats.find(
        (thread) =>
          thread.id === selectedThreadId &&
          thread.listingId === listing.id &&
          (thread.buyerId === activeUserId || thread.sellerId === activeUserId),
      );
    }

    if (listing.sellerId === activeUserId) {
      return undefined;
    }

    return state.chats.find(
      (thread) =>
        thread.listingId === listing.id &&
        thread.buyerId === activeUserId,
    );
  }, [activeUserId, listing, selectedThreadId, state.chats]);
}

function listingCategory(listing?: Listing) {
  return categories.find((category) => category.id === listing?.categoryId);
}

function couponCategoryLabel(coupon: MarketplaceCoupon) {
  if (coupon.categoryId === "all") {
    return "Todas las categorías";
  }
  return categories.find((category) => category.id === coupon.categoryId)?.label ?? "Categoría";
}

function couponEligibleListings(coupon: MarketplaceCoupon, listings: Listing[]) {
  return listings.filter((listing) =>
    coupon.categoryId === "all" || listing.categoryId === coupon.categoryId,
  );
}

function calculateCouponDiscount(coupon: MarketplaceCoupon | null, listings: Listing[]) {
  if (!coupon || listings.length === 0) {
    return { discount: 0, eligibleSubtotal: 0, eligibleListings: [] as Listing[], reason: "Elegí un cupón" };
  }

  const eligibleListings = couponEligibleListings(coupon, listings);
  const eligibleSubtotal = eligibleListings.reduce((total, listing) => total + listing.price, 0);
  if (eligibleListings.length === 0) {
    return {
      discount: 0,
      eligibleSubtotal,
      eligibleListings,
      reason: `Solo aplica en ${couponCategoryLabel(coupon)}`,
    };
  }

  if (eligibleSubtotal < coupon.minimum) {
    return {
      discount: 0,
      eligibleSubtotal,
      eligibleListings,
      reason: `Faltan ${formatPrice(coupon.minimum - eligibleSubtotal)} para usarlo`,
    };
  }

  const rawDiscount =
    coupon.kind === "fixed"
      ? coupon.value
      : coupon.kind === "shipping"
        ? 0
        : Math.floor((eligibleSubtotal * coupon.value) / 100);
  const cappedDiscount = Math.min(rawDiscount, coupon.cap ?? rawDiscount, eligibleSubtotal);
  return {
    discount: Math.max(0, cappedDiscount),
    eligibleSubtotal,
    eligibleListings,
    reason: "Cupón listo para descontar",
  };
}

function couponAmountLabel(coupon: MarketplaceCoupon) {
  if (coupon.kind === "fixed") {
    return `${formatPrice(coupon.value)} OFF`;
  }
  if (coupon.kind === "shipping") {
    return "ENVÍO GRATIS";
  }
  return `${coupon.value}% OFF`;
}

function CategoryGlyph({ categoryId }: { categoryId: CategoryId }) {
  return (
    <span className={`category-glyph category-glyph--${categoryId}`}>
      <img src={categoryImages[categoryId] ?? fallbackCategoryImage} alt="" />
    </span>
  );
}

function LocationIcon() {
  return (
    <svg className="ml-nav-icon ml-nav-icon--location" viewBox="0 0 18 22" aria-hidden="true">
      <path d="M9 21S2 12.9 2 7.9C2 4 5.1 1 9 1s7 3 7 6.9C16 12.9 9 21 9 21Z" />
      <path d="M9 10.6a2.7 2.7 0 1 0 0-5.4 2.7 2.7 0 0 0 0 5.4Z" />
    </svg>
  );
}

function BellIcon() {
  return (
    <svg className="ml-nav-icon ml-nav-icon--bell" viewBox="0 0 20 22" aria-hidden="true">
      <path d="M16.8 14.7c-1.2-1.4-1.8-2.9-1.8-5V8a5 5 0 0 0-10 0v1.7c0 2.1-.6 3.6-1.8 5L2 16h16l-1.2-1.3Z" />
      <path d="M7.4 18.2a2.7 2.7 0 0 0 5.2 0" />
      <path d="M10 1v2" />
    </svg>
  );
}

function CartIcon() {
  return (
    <svg className="ml-nav-icon ml-nav-icon--cart" viewBox="0 0 24 22" aria-hidden="true">
      <path d="M1.7 2.2h3l2.4 11.2a2.1 2.1 0 0 0 2.1 1.7h8.4a2.1 2.1 0 0 0 2-1.5l1.8-6.7H6" />
      <path d="M9.3 20.1a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z" />
      <path d="M18 20.1a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z" />
    </svg>
  );
}

function OfferTabIcon({ id }: { id: OfferTabId }) {
  if (id === "all") {
    return (
      <svg className="offer-tab-icon" viewBox="0 0 48 48" aria-hidden="true">
        <path d="M24 4 39 12.5 36.5 35 24 44 11.5 35 9 12.5 24 4Z" />
        <path d="m17 31 14-14M18.5 17.5h.1M29.5 30.5h.1" />
      </svg>
    );
  }
  if (id === "flash") {
    return (
      <svg className="offer-tab-icon" viewBox="0 0 48 48" aria-hidden="true">
        <path d="M27 3 12 27h11l-2 18 15-25H25l2-17Z" />
      </svg>
    );
  }
  if (id === "best") {
    return (
      <svg className="offer-tab-icon" viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="20" r="13" />
        <path d="M18 31 14 44l10-5 10 5-4-13M27.5 15.5c-1-1-2.2-1.5-3.8-1.5-2.1 0-3.7 1.1-3.7 2.8 0 4.3 8 1.8 8 6.2 0 1.8-1.7 3-4 3-1.7 0-3.2-.6-4.2-1.7M24 11v18" />
      </svg>
    );
  }
  if (id === "phones") {
    return (
      <svg className="offer-tab-icon" viewBox="0 0 48 48" aria-hidden="true">
        <rect x="15" y="4" width="18" height="40" rx="3" />
        <path d="M20 9h8M22 39h4" />
      </svg>
    );
  }
  if (id === "notebooks") {
    return (
      <svg className="offer-tab-icon" viewBox="0 0 48 48" aria-hidden="true">
        <rect x="8" y="7" width="32" height="26" rx="2" />
        <path d="M4 38h40l-3 5H7l-3-5Z" />
      </svg>
    );
  }
  return (
    <svg className="offer-tab-icon offer-tab-icon--sale" viewBox="0 0 48 48" aria-hidden="true">
      <path d="M12 16h24l3 28H9l3-28ZM18 17v-5a6 6 0 0 1 12 0v5" />
      <text x="24" y="34" textAnchor="middle">SALE</text>
    </svg>
  );
}

function SupermarketBenefitIcon({
  kind,
}: {
  kind: "basket" | "minimum" | "truck" | "warehouse";
}) {
  if (kind === "basket") {
    return (
      <svg className="supermarket-symbol" viewBox="0 0 48 48" aria-hidden="true">
        <path d="M9 19h30l-3 22H12L9 19ZM16 19l5-11M32 19 27 8M16 25v10M24 25v10M32 25v10" />
      </svg>
    );
  }
  if (kind === "minimum") {
    return (
      <svg className="supermarket-symbol" viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="15" r="10" />
        <path d="M24 9v12M28 11.5c-1.1-1-2.4-1.5-4-1.5-2 0-3.5 1-3.5 2.5 0 3.8 7 1.8 7 5.5 0 1.5-1.5 2.5-3.5 2.5-1.7 0-3.1-.5-4.1-1.5M10 30h28v13H10zM16 34v5M22 34v5M28 34v5M34 34v5" />
      </svg>
    );
  }
  if (kind === "truck") {
    return (
      <svg className="supermarket-symbol" viewBox="0 0 48 48" aria-hidden="true">
        <path d="M5 10h25v25H5zM30 20h7l6 7v8H30V20ZM10 16h14v12H10z" />
        <circle cx="14" cy="38" r="4" />
        <circle cx="36" cy="38" r="4" />
      </svg>
    );
  }
  return (
    <svg className="supermarket-symbol" viewBox="0 0 48 48" aria-hidden="true">
      <path d="M5 17 24 6l19 11v25H5V17ZM11 23h26M11 29h26M11 35h26" />
      <path d="M19 22v20M29 22v20" />
    </svg>
  );
}

function PurchasesEmptyIcon() {
  return (
    <svg className="purchases-empty__icon" viewBox="0 0 260 160" aria-hidden="true">
      <path d="M38 136h184" />
      <path d="M83 32h94a10 10 0 0 1 10 10v86H73V42a10 10 0 0 1 10-10Z" />
      <path d="M95 48h80v72H85V48h10Z" />
      <path d="M57 128h146l-8 16H65l-8-16Z" />
      <path d="M101 128h58v8h-58v-8Z" />
      <circle cx="130" cy="85" r="38" />
      <path d="M116 76c1.8-10.8 10.6-16.8 21.2-14.4 10 2.2 16 11.2 12.2 21-2 5.4-6.2 8.8-11.2 12.4-4.6 3.2-6.6 6.2-6.6 11.8" />
      <path d="M131.5 119h.2" />
      <path className="purchases-empty__pen" d="M173 18l-36 42 10 8 36-42-10-8Z" />
    </svg>
  );
}

function WalletIcon() {
  return (
    <svg className="service-icon" viewBox="0 0 28 28" aria-hidden="true">
      <path d="M5 8.5h17a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-9a3 3 0 0 1 3-3Z" />
      <path d="M7 8.5V5h12v3.5" />
      <path d="M20 15.5h5" />
      <path d="M20 18h.1" />
    </svg>
  );
}

function TruckIcon() {
  return (
    <svg className="service-icon" viewBox="0 0 30 28" aria-hidden="true">
      <path d="M3 8h16v12H3V8Z" />
      <path d="M19 12h4l4 4v4h-8v-8Z" />
      <path d="M8 23a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />
      <path d="M22 23a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />
    </svg>
  );
}

function WorkIcon() {
  return (
    <svg className="ml-nav-icon ml-nav-icon--work" viewBox="0 0 24 22" aria-hidden="true">
      <path d="M3 7.5h12v9H3v-9Z" />
      <path d="M15 10h3.2l2.8 3v3.5h-6V10Z" />
      <path d="M7 19a1.8 1.8 0 1 0 0-3.6A1.8 1.8 0 0 0 7 19Z" />
      <path d="M18 19a1.8 1.8 0 1 0 0-3.6A1.8 1.8 0 0 0 18 19Z" />
      <path d="M5 5h7" />
    </svg>
  );
}

function CreditIcon() {
  return (
    <svg className="service-icon" viewBox="0 0 28 28" aria-hidden="true">
      <path d="M4 7h20a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z" />
      <path d="M2 12h24" />
      <path d="M7 18h5" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg className="service-icon" viewBox="0 0 28 28" aria-hidden="true">
      <path d="M14 3 24 7v7c0 6-4 9.5-10 11-6-1.5-10-5-10-11V7l10-4Z" />
      <path d="m9.5 14 3 3 6-7" />
    </svg>
  );
}

export function MarketplaceApp() {
  const { state, activeUser, ratingSummaries, actions } = useMarketplaceStore();
  const [view, setView] = useState<ViewName>("home");
  const [query, setQuery] = useState("");
  const [searchSuggestionsOpen, setSearchSuggestionsOpen] = useState(false);
  const [resultQuery, setResultQuery] = useState("");
  const [resultCategoryId, setResultCategoryId] = useState<CategoryId | undefined>();
  const [sortMode, setSortMode] = useState("Más relevantes");
  const [activeFilters, setActiveFilters] = useState<Record<string, string>>({});
  const [selectedListingId, setSelectedListingId] = useState<string | null>(null);
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [favoritesMenuOpen, setFavoritesMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationTab, setNotificationTab] = useState<"general" | "stores">("general");
  const [chatOpen, setChatOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [cartIds, setCartIds] = useState<string[]>([]);
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [couponError, setCouponError] = useState("");
  const [playTab, setPlayTab] = useState<PlayTab>("inicio");
  const [playSearch, setPlaySearch] = useState("");
  const [playSplashOpen, setPlaySplashOpen] = useState(false);
  const [playHeroIndex, setPlayHeroIndex] = useState(0);
  const [selectedPlayItem, setSelectedPlayItem] = useState<PlayContentItem | null>(null);
  const [supermarketTab, setSupermarketTab] = useState<"inicio" | "gondolas">("inicio");
  const [fashionBrand, setFashionBrand] = useState<string | null>(null);
  const [offerTab, setOfferTab] = useState<OfferTabId>("all");
  const [offerCategory, setOfferCategory] = useState<CategoryId | null>(null);
  const [offerFullOnly, setOfferFullOnly] = useState(false);
  const [helpTopic, setHelpTopic] = useState<HelpTopicId | null>(null);
  const [helpQuery, setHelpQuery] = useState("");
  const [preferencesReady, setPreferencesReady] = useState(false);
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [locationDraft, setLocationDraft] = useState("");
  const [locationError, setLocationError] = useState("");
  const [locationSaving, setLocationSaving] = useState(false);
  const [workState, setWorkState] = useState<WorkSnapshot | null>(null);
  const [workLoading, setWorkLoading] = useState(false);
  const [workError, setWorkError] = useState("");
  const [workSubmitting, setWorkSubmitting] = useState(false);
  const [workForm, setWorkForm] = useState(emptyWorkForm);
  const [courierLocations, setCourierLocations] = useState<Record<string, LiveCourierLocation>>({});

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!activeUser) {
        setPreferencesReady(false);
        return;
      }

      try {
        const saved = window.localStorage.getItem(`mercado-live:preferences:${activeUser.id}`);
        const parsed = saved ? JSON.parse(saved) as { favorites?: string[]; cart?: string[] } : {};
        setFavoriteIds(Array.isArray(parsed.favorites) ? parsed.favorites : []);
        setCartIds(Array.isArray(parsed.cart) ? parsed.cart : []);
      } catch {
        setFavoriteIds([]);
        setCartIds([]);
      }
      setPreferencesReady(true);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [activeUser]);

  useEffect(() => {
    if (!activeUser || !preferencesReady) {
      return;
    }

    window.localStorage.setItem(
      `mercado-live:preferences:${activeUser.id}`,
      JSON.stringify({ favorites: favoriteIds, cart: cartIds }),
    );
  }, [activeUser, cartIds, favoriteIds, preferencesReady]);

  const loadWorkSnapshot = useCallback(async () => {
    if (!activeUser) {
      setWorkState(null);
      return null;
    }
    setWorkLoading(true);
    setWorkError("");
    try {
      const response = await fetch("/api/work", { cache: "no-store" });
      const result = await response.json() as WorkSnapshot | { error?: string };
      if (!response.ok) {
        setWorkError("error" in result && result.error ? result.error : "No se pudo cargar el sistema laboral");
        return null;
      }
      setWorkState(result as WorkSnapshot);
      return result as WorkSnapshot;
    } catch {
      setWorkError("No se pudo conectar con el sistema laboral");
      return null;
    } finally {
      setWorkLoading(false);
    }
  }, [activeUser]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadWorkSnapshot();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadWorkSnapshot]);

  const selectedListing = useMemo(
    () => state.listings.find((listing) => listing.id === selectedListingId),
    [selectedListingId, state.listings],
  );
  const selectedThread = useSelectedThread(
    state,
    activeUser?.id,
    selectedListing,
    selectedThreadId,
  );
  const selectedSeller = state.users.find((user) => user.id === selectedListing?.sellerId);
  const selectedProductRating = selectedListing
    ? ratingSummaries.listings[selectedListing.id] ?? { average: 0, count: 0 }
    : { average: 0, count: 0 };
  const selectedSellerRating = selectedListing
    ? ratingSummaries.sellers[selectedListing.sellerId] ?? { average: 0, count: 0 }
    : { average: 0, count: 0 };
  const selectedCategory = listingCategory(selectedListing);
  const shelves = useMemo(
    () => (activeUser ? getRecommendationShelves(state, activeUser.id) : null),
    [activeUser, state],
  );
  const streamingCatalog = useMemo(
    () =>
      sortListingsForCategory(state.listings, "streaming", "Entrega más rápida").filter(
        (listing) => listing.source === "catalog",
      ),
    [state.listings],
  );
  const userListings = useMemo(
    () =>
      state.listings
        .filter((listing) => listing.source === "user")
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [state.listings],
  );
  const liveResults = useMemo(
    () =>
      query.trim()
        ? state.listings
            .filter((listing) => matchesListingQuery(listing, query))
            .sort((a, b) => b.views + b.rating * 10 - (a.views + a.rating * 10))
            .slice(0, 6)
        : [],
    [query, state.listings],
  );
  const resultCategory = categories.find((category) => category.id === resultCategoryId);
  const categoryMenuItems = useMemo(
    () =>
      categoryMenuOrder
        .map((categoryId) => categories.find((category) => category.id === categoryId))
        .filter((category): category is (typeof categories)[number] => Boolean(category)),
    [],
  );
  const resultListings = useMemo(() => {
    let listings = resultCategoryId
      ? sortListingsForCategory(state.listings, resultCategoryId, sortMode)
      : [...state.listings].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );

    if (resultQuery) {
      listings = listings.filter((listing) => matchesListingQuery(listing, resultQuery));
    }

    return listings.filter((listing) =>
      Object.values(activeFilters).every((filter) => matchesCategoryFilter(listing, filter)),
    );
  }, [activeFilters, resultCategoryId, resultQuery, sortMode, state.listings]);
  const purchases = useMemo(
    () =>
      state.shipments.filter((shipment) =>
        shipment.buyerId === activeUser?.id &&
        shipment.progress < 100 &&
        !shipment.status.toLowerCase().includes("entregado") &&
        !shipment.status.toLowerCase().includes("confirmado"),
      ),
    [activeUser?.id, state.shipments],
  );
  const trackedCourierIds = useMemo(
    () =>
      Array.from(new Set(
        purchases
          .map((shipment) => shipment.courierRobloxUserId)
          .filter((id): id is string => Boolean(id)),
      )),
    [purchases],
  );

  useEffect(() => {
    if (trackedCourierIds.length === 0) {
      return;
    }

    let cancelled = false;
    async function loadCourierLocations() {
      try {
        const response = await fetch("/api/erlc?players=true", { cache: "no-store" });
        const result = await response.json() as ErlcServerResponse;
        if (!response.ok || !result.ok) {
          return;
        }
        const players = result.server?.Players ?? [];
        const locations = players.reduce<Record<string, LiveCourierLocation>>((accumulator, player) => {
          const parsed = parseErlcPlayer(player);
          if (parsed && trackedCourierIds.includes(parsed.robloxUserId)) {
            accumulator[parsed.robloxUserId] = parsed;
          }
          return accumulator;
        }, {});
        if (!cancelled) {
          setCourierLocations(locations);
        }
      } catch {
        // Si ER:LC no responde, el mapa conserva el ultimo punto conocido.
      }
    }

    void loadCourierLocations();
    const timer = window.setInterval(() => void loadCourierLocations(), 5000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [trackedCourierIds]);

  const favoriteListings = useMemo(
    () => state.listings.filter((listing) => favoriteIds.includes(listing.id)),
    [favoriteIds, state.listings],
  );
  const cartListings = useMemo(
    () => state.listings.filter((listing) => cartIds.includes(listing.id)),
    [cartIds, state.listings],
  );
  const baseOfferListings = useMemo(
    () => state.listings.filter((listing) => listing.oldPrice || listing.badge),
    [state.listings],
  );
  const offerListings = useMemo(() => {
    let listings = [...baseOfferListings];

    if (offerCategory) {
      listings = listings.filter((listing) => listing.categoryId === offerCategory);
    }

    if (offerTab === "flash") {
      listings = listings.filter((listing) => {
        const discount = listing.oldPrice
          ? Math.round((1 - listing.price / listing.oldPrice) * 100)
          : 0;
        return discount >= 20 || listing.badge?.toLowerCase().includes("oferta");
      });
    } else if (offerTab === "best") {
      listings = listings.filter((listing) => {
        const discount = listing.oldPrice
          ? Math.round((1 - listing.price / listing.oldPrice) * 100)
          : 0;
        return discount >= 30 || listing.price <= 100000;
      });
    } else if (offerTab === "phones") {
      listings = listings.filter((listing) =>
        matchesListingQuery(listing, "celular") ||
        ["iphone", "samsung", "xiaomi", "motorola"].some((term) =>
          matchesListingQuery(listing, term),
        ),
      );
    } else if (offerTab === "notebooks") {
      listings = listings.filter((listing) =>
        ["notebook", "laptop", "computadora"].some((term) =>
          matchesListingQuery(listing, term),
        ),
      );
    } else if (offerTab === "clearance") {
      listings = listings.filter((listing) => Boolean(listing.oldPrice));
    }

    if (offerFullOnly) {
      listings = listings.filter((listing) =>
        /full|gratis|hoy/i.test(listing.shipping),
      );
    }

    return listings;
  }, [baseOfferListings, offerCategory, offerFullOnly, offerTab]);
  const visiblePlayContent = useMemo(() => {
    const cleanSearch = playSearch.trim().toLowerCase();
    return playContent.filter((item) => {
      const matchesTab =
        playTab === "inicio" ||
        item.tab === playTab ||
        item.tabs?.includes(playTab) ||
        item.provider.toLowerCase().includes(playTab);
      const matchesSearch = !cleanSearch || [item.title, item.provider, item.kind, item.meta, item.description]
        .some((value) => value.toLowerCase().includes(cleanSearch));
      return matchesTab && matchesSearch;
    });
  }, [playSearch, playTab]);
  const primaryVisiblePlayContent =
    playTab === "inicio" && !playSearch.trim()
      ? visiblePlayContent.slice(0, 8)
      : visiblePlayContent;
  const resolvedPlayShelves = playHomeShelves.map((shelf) => ({
    ...shelf,
    items: shelf.ids
      .map((id) => playContent.find((item) => item.id === id))
      .filter((item): item is PlayContentItem => Boolean(item)),
  }));
  const playHeroOptions = useMemo(() => {
    const matches = playTab === "inicio"
      ? playHeroSlides
      : playHeroSlides.filter((slide) => slide.tab === playTab);
    return matches.length > 0 ? matches : playHeroSlides;
  }, [playTab]);
  const playHero = playHeroOptions[playHeroIndex % playHeroOptions.length];
  const playBenefitListings = useMemo(
    () =>
      streamingCatalog.filter((listing) =>
        ["hbo", "disney", "prime", "streaming"].some((term) =>
          listing.tags.join(" ").toLowerCase().includes(term),
        ),
      ),
    [streamingCatalog],
  );
  const visibleHelpTopics = useMemo(() => {
    const cleanQuery = helpQuery.trim().toLowerCase();
    return (Object.entries(helpTopics) as Array<[HelpTopicId, (typeof helpTopics)[HelpTopicId]]>)
      .filter(([, topic]) =>
        !cleanQuery ||
        `${topic.label} ${topic.body}`.toLowerCase().includes(cleanQuery),
      );
  }, [helpQuery]);

  useEffect(() => {
    if (view !== "play" || !playSplashOpen) {
      return;
    }
    const timer = window.setTimeout(() => setPlaySplashOpen(false), 1450);
    return () => window.clearTimeout(timer);
  }, [playSplashOpen, view]);

  useEffect(() => {
    if (
      view !== "play" ||
      playSplashOpen ||
      playSearch.trim() ||
      playHeroOptions.length < 2
    ) {
      return;
    }
    const timer = window.setInterval(
      () => setPlayHeroIndex((previous) => (previous + 1) % playHeroOptions.length),
      6500,
    );
    return () => window.clearInterval(timer);
  }, [playHeroOptions.length, playSearch, playSplashOpen, view]);

  const cartSubtotal = useMemo(
    () => cartListings.reduce((total, listing) => total + listing.price, 0),
    [cartListings],
  );
  const appliedCouponDetails = useMemo(
    () =>
      appliedCoupon
        ? marketplaceCoupons.find((coupon) => coupon.code === appliedCoupon)
        : null,
    [appliedCoupon],
  );
  const selectedCouponResult = useMemo(
    () =>
      selectedListing
        ? calculateCouponDiscount(appliedCouponDetails ?? null, [selectedListing])
        : calculateCouponDiscount(null, []),
    [appliedCouponDetails, selectedListing],
  );
  const cartCouponResult = useMemo(
    () => calculateCouponDiscount(appliedCouponDetails ?? null, cartListings),
    [appliedCouponDetails, cartListings],
  );
  const cartTotal = Math.max(0, cartSubtotal - cartCouponResult.discount);
  const accountThreads = useMemo(
    () =>
      state.chats
        .filter(
          (thread) =>
            thread.buyerId === activeUser?.id || thread.sellerId === activeUser?.id,
        )
        .sort(
          (a, b) =>
            new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime(),
        ),
    [activeUser?.id, state.chats],
  );
  const unreadMessageCount = useMemo(
    () =>
      accountThreads.reduce(
        (total, thread) =>
          total +
          thread.messages.filter(
            (message) => message.senderId !== activeUser?.id && !message.read,
          ).length,
        0,
      ),
    [accountThreads, activeUser?.id],
  );
  const relatedListings = useMemo(
    () =>
      selectedListing
        ? state.listings
            .filter(
              (listing) =>
                listing.id !== selectedListing.id &&
                listing.categoryId === selectedListing.categoryId,
            )
            .slice(0, 5)
        : [],
    [selectedListing, state.listings],
  );
  const offeredWorkOrder = workState?.orders.find((order) => order.status === "offered") ?? null;
  const activeWorkOrder = workState?.orders.find((order) =>
    ["preparing", "pickup", "active"].includes(order.status),
  ) ?? null;
  const deliveredWorkOrders = workState?.orders.filter((order) => order.status === "delivered") ?? [];

  function goHome() {
    setView("home");
    setSelectedListingId(null);
    setSelectedThreadId(null);
    setChatOpen(false);
    setCategoryMenuOpen(false);
    setSearchSuggestionsOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openCategory(categoryId: CategoryId) {
    if (categoryId === "streaming") {
      openPlay("inicio");
      return;
    }
    const category = categories.find((candidate) => candidate.id === categoryId);
    setResultCategoryId(categoryId);
    setResultQuery("");
    setQuery("");
    setSearchSuggestionsOpen(false);
    setSortMode(category?.sortModes[0] ?? "Más relevantes");
    setActiveFilters({});
    if (categoryId === "supermercado") {
      setSupermarketTab("inicio");
    }
    if (categoryId === "moda") {
      setFashionBrand(null);
    }
    setCategoryMenuOpen(false);
    setView("results");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openPlay(nextTab: PlayTab = "inicio") {
    if (view !== "play") {
      setPlaySplashOpen(true);
    }
    setPlayTab(nextTab);
    setPlayHeroIndex(0);
    setSelectedPlayItem(null);
    setPlaySearch("");
    setResultCategoryId("streaming");
    setResultQuery("");
    setQuery("");
    setCategoryMenuOpen(false);
    setAccountMenuOpen(false);
    setFavoritesMenuOpen(false);
    setNotificationsOpen(false);
    setSearchSuggestionsOpen(false);
    setView("play");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openCategorySearch(categoryId: CategoryId, searchTerm: string) {
    const cleanTerm = searchTerm.trim();
    const category = categories.find((candidate) => candidate.id === categoryId);
    actions.recordSearch(cleanTerm);
    setResultCategoryId(categoryId);
    setResultQuery(cleanTerm);
    setQuery(cleanTerm);
    setSortMode(category?.sortModes[0] ?? "Más relevantes");
    setActiveFilters({});
    setCategoryMenuOpen(false);
    setSearchSuggestionsOpen(false);
    setView("results");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openOffers(nextTab: OfferTabId = "all", categoryId: CategoryId | null = null) {
    setOfferTab(nextTab);
    setOfferCategory(categoryId);
    openPage("offers");
  }

  function openPlayItem(item: PlayContentItem) {
    const matchingListing = item.listingMatch
      ? streamingCatalog.find((listing) =>
          matchesListingQuery(listing, item.listingMatch ?? ""),
        )
      : null;
    if (matchingListing && item.kind === "Suscripción") {
      openListing(matchingListing);
      return;
    }
    setSelectedPlayItem(item);
  }

  function activatePlayBenefit(item: PlayContentItem) {
    applyCouponCode("PLAY15");
    const matchingListing = item.listingMatch
      ? streamingCatalog.find((listing) =>
          matchesListingQuery(listing, item.listingMatch ?? ""),
        )
      : playBenefitListings[0];
    if (matchingListing) {
      openListing(matchingListing);
      return;
    }
    openPage("coupons");
  }

  function submitSearch(value = query) {
    const cleanQuery = value.trim();
    if (!cleanQuery) {
      return;
    }

    const inferredCategory = inferCategoryFromText(cleanQuery);
    actions.recordSearch(cleanQuery);
    setResultQuery(cleanQuery);
    setResultCategoryId(inferredCategory);
    setSortMode(
      categories.find((category) => category.id === inferredCategory)?.sortModes[0] ??
        "Más relevantes",
    );
    setActiveFilters({});
    setView("results");
    setCategoryMenuOpen(false);
    setQuery(cleanQuery);
    setSearchSuggestionsOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openListing(listing: Listing) {
    actions.recordView(listing.id);
    setSelectedListingId(listing.id);
    setSelectedThreadId(null);
    setView("detail");
    setChatOpen(false);
    setQuery("");
    setSearchSuggestionsOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openReviews(listing: Listing) {
    openListing(listing);
    window.setTimeout(() => {
      document.getElementById("reviews")?.scrollIntoView({ behavior: "smooth" });
    }, 120);
  }

  function publishListing(input: PublishListingInput) {
    const id = actions.publishListing(input);
    setPublishOpen(false);
    if (id) {
      setSelectedListingId(id);
      setView("detail");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function openConversation(listing: Listing) {
    const seller = state.users.find((user) => user.id === listing.sellerId);
    if (seller?.isSystem) {
      return;
    }
    if (listing.sellerId === activeUser?.id) {
      openPage("messages");
      return;
    }

    const existingThread = state.chats.find(
      (thread) =>
        thread.listingId === listing.id &&
        thread.buyerId === activeUser?.id &&
        thread.sellerId === listing.sellerId,
    );
    setSelectedListingId(listing.id);
    setSelectedThreadId(existingThread?.id ?? null);
    setChatOpen(true);
    if (existingThread) {
      actions.markThreadRead(existingThread.id);
    }
  }

  function openThread(thread: ChatThread, listing: Listing) {
    setSelectedListingId(listing.id);
    setSelectedThreadId(thread.id);
    setChatOpen(true);
    actions.markThreadRead(thread.id);
  }

  function toggleFilter(label: string, value: string) {
    setActiveFilters((previous) => {
      if (previous[label] === value) {
        const next = { ...previous };
        delete next[label];
        return next;
      }
      return { ...previous, [label]: value };
    });
  }

  function openPage(nextView: ViewName) {
    setView(nextView);
    setCategoryMenuOpen(false);
    setAccountMenuOpen(false);
    setFavoritesMenuOpen(false);
    setNotificationsOpen(false);
    setSearchSuggestionsOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function addToCart(listingId: string) {
    setCartIds((previous) =>
      previous.includes(listingId) ? previous : [...previous, listingId],
    );
    openPage("cart");
  }

  function applyCouponCode(code: string) {
    const cleanCode = code.trim().toUpperCase();
    const coupon = marketplaceCoupons.find((candidate) => candidate.code === cleanCode);
    if (!coupon) {
      setAppliedCoupon(null);
      setCouponError("Ese código no existe o ya venció.");
      return;
    }
    setCouponCode(cleanCode);
    setAppliedCoupon(cleanCode);
    setCouponError("");
  }

  function couponPurchaseForListing(listing: Listing) {
    const result = calculateCouponDiscount(appliedCouponDetails ?? null, [listing]);
    if (!appliedCouponDetails || result.discount <= 0) {
      return undefined;
    }
    return {
      couponCode: appliedCouponDetails.code,
      couponDiscount: result.discount,
      paidPrice: Math.max(0, listing.price - result.discount),
    };
  }

  function checkoutCart() {
    let remainingDiscount = cartCouponResult.discount;
    const eligibleIds = new Set(cartCouponResult.eligibleListings.map((listing) => listing.id));
    cartListings.forEach((listing) => {
      const listingDiscount =
        appliedCouponDetails && eligibleIds.has(listing.id)
          ? Math.min(listing.price, remainingDiscount)
          : 0;
      remainingDiscount -= listingDiscount;
      actions.buyListing(
        listing,
        appliedCouponDetails && listingDiscount > 0
          ? {
              couponCode: appliedCouponDetails.code,
              couponDiscount: listingDiscount,
              paidPrice: Math.max(0, listing.price - listingDiscount),
            }
          : undefined,
      );
    });
    setCartIds([]);
    setAppliedCoupon(null);
    setCouponCode("");
    setCouponError("");
    openPage("purchases");
  }

  async function submitWorkApplication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setWorkSubmitting(true);
    setWorkError("");
    try {
      const response = await fetch("/api/work", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "apply", ...workForm, age: Number(workForm.age) }),
      });
      const result = await response.json() as WorkSnapshot | { error?: string };
      if (!response.ok) {
        setWorkError("error" in result && result.error ? result.error : "No se pudo enviar la solicitud");
        return;
      }
      setWorkState(result as WorkSnapshot);
    } catch {
      setWorkError("No se pudo conectar con el sistema laboral");
    } finally {
      setWorkSubmitting(false);
    }
  }

  async function runWorkAction(input: Record<string, unknown>) {
    setWorkSubmitting(true);
    setWorkError("");
    try {
      const response = await fetch("/api/work", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(input),
      });
      const result = await response.json() as WorkSnapshot | { error?: string };
      if (!response.ok) {
        setWorkError("error" in result && result.error ? result.error : "No se pudo procesar la accion");
        return;
      }
      setWorkState(result as WorkSnapshot);
    } catch {
      setWorkError("No se pudo conectar con el sistema laboral");
    } finally {
      setWorkSubmitting(false);
    }
  }

  function updateWorkForm(field: keyof typeof emptyWorkForm, value: string | boolean) {
    setWorkForm((previous) => ({ ...previous, [field]: value }));
  }

  if (!activeUser) {
    return (
      <main className="marketplace-shell marketplace-shell--auth">
        <header className="auth-header">
          <img className="ml-logo" src={officialAssets.logo} alt="Altamira Mercado" />
        </header>
        <section className="auth-stage">
          <AuthModal
            onLogin={actions.login}
            onRegister={actions.registerUser}
            blocking
          />
        </section>
      </main>
    );
  }

  return (
    <main className={`marketplace-shell${workState?.worker ? " marketplace-shell--worker" : ""}${view === "play" ? " marketplace-shell--play" : ""}`}>
      <RegistroActividad
        usuarioId={activeUser?.id ?? null}
        listingId={view === "detail" ? selectedListing?.id ?? null : null}
        consulta={view === "results" && !resultCategoryId ? resultQuery : ""}
        categoriaId={view === "results" ? resultCategoryId ?? null : null}
      />
      <header className="site-header">
        <div className="header-primary">
          <button className="logo-button" type="button" onClick={goHome} aria-label="Ir al inicio">
            <img className="ml-logo" src={officialAssets.logo} alt="" />
          </button>

          <div className="search-shell">
            <form
              className="search-box"
              onSubmit={(event) => {
                event.preventDefault();
                submitSearch();
              }}
            >
              <input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setSearchSuggestionsOpen(true);
                }}
                onFocus={() => setSearchSuggestionsOpen(true)}
                placeholder="Buscar productos, marcas y más..."
                aria-label="Buscar productos, marcas y más"
              />
              {query ? (
                <button
                  className="search-box__clear"
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setSearchSuggestionsOpen(false);
                  }}
                  aria-label="Borrar búsqueda"
                  title="Borrar búsqueda"
                >
                  ×
                </button>
              ) : null}
              <button className="search-box__submit" type="submit" aria-label="Buscar" title="Buscar">
                <span />
              </button>
            </form>

            {query.trim() && searchSuggestionsOpen ? (
              <div className="search-suggestions">
                <button className="search-suggestions__all" type="button" onClick={() => submitSearch()}>
                  <span className="search-mini-icon" />
                  <strong>Buscar “{query}”</strong>
                </button>
                {liveResults.map((listing) => (
                  <button key={listing.id} type="button" onClick={() => openListing(listing)}>
                    <CategoryGlyph categoryId={listing.categoryId} />
                    <span>
                      <strong>{listing.title}</strong>
                      <small>{formatPrice(listing.price)}</small>
                    </span>
                  </button>
                ))}
                {liveResults.length === 0 ? (
                  <p>No hay publicaciones que coincidan todavía.</p>
                ) : null}
              </div>
            ) : null}
          </div>

          <button className="header-offer" type="button" onClick={() => openOffers()}>
            <img src={officialAssets.headerOffer} alt="Envío gratis en tu primera compra" />
          </button>
        </div>

        <nav className="header-secondary" aria-label="Navegación principal">
          <button
            className="delivery-location"
            type="button"
            onClick={() => {
              setLocationDraft(activeUser.location);
              setLocationError("");
              setLocationModalOpen(true);
            }}
          >
            <LocationIcon />
            <span>
              Enviar a
              <strong>{activeUser.location}</strong>
            </span>
          </button>

          <div className="nav-links">
            <button type="button" onClick={() => setCategoryMenuOpen((open) => !open)}>
              Categorías <span className="nav-chevron">⌄</span>
            </button>
            <button type="button" onClick={() => openOffers()}>Ofertas</button>
            <button type="button" onClick={() => openPage("coupons")}>Cupones</button>
            <button type="button" onClick={() => openCategory("supermercado")}>Supermercado</button>
            <button type="button" onClick={() => openCategory("moda")}>Moda</button>
            <button className="nav-play-link" type="button" onClick={() => openCategory("streaming")}>
              <span>GRATIS</span>
              Mercado Play
            </button>
            <button type="button" onClick={() => setPublishOpen(true)}>Vender</button>
            <button type="button" onClick={() => openPage("help")}>Ayuda</button>
          </div>

          <div className="account-links">
            <button
              className="account-button"
              type="button"
              onClick={() => setAccountMenuOpen((open) => !open)}
            >
              <span>{activeUser.avatar}</span>
              {activeUser.name.split(" ")[0].toUpperCase()}
              <span className="nav-chevron">⌄</span>
            </button>
            <button type="button" onClick={() => openPage("purchases")}>Mis compras</button>
            {workState?.worker ? (
              <button
                className="worker-nav-button"
                type="button"
                title="Panel de trabajador"
                onClick={() => openPage("work")}
              >
                <WorkIcon />
                Trabajo
              </button>
            ) : null}
            <button
              className={favoritesMenuOpen ? "is-open" : ""}
              type="button"
              onClick={() => {
                setFavoritesMenuOpen((open) => !open);
                setAccountMenuOpen(false);
                setCategoryMenuOpen(false);
              }}
            >
              Favoritos <span className="nav-chevron">⌄</span>
            </button>
            <button
              className="notification-button"
              type="button"
              title="Mensajes"
              aria-label={`${unreadMessageCount} mensajes sin leer`}
              onClick={() => {
                setNotificationsOpen((open) => !open);
                setAccountMenuOpen(false);
                setFavoritesMenuOpen(false);
                setCategoryMenuOpen(false);
              }}
            >
              <BellIcon />
              {unreadMessageCount ? <b>{Math.min(unreadMessageCount, 99)}</b> : null}
            </button>
            <button className="cart-button" type="button" title="Carrito" aria-label={`${cartIds.length} productos en tu carrito`} onClick={() => openPage("cart")}>
              <CartIcon />
              <span>{cartIds.length || ""}</span>
            </button>
          </div>
        </nav>

        {notificationsOpen ? (
          <>
            <button
              className="menu-backdrop menu-backdrop--clear"
              type="button"
              aria-label="Cerrar notificaciones"
              onClick={() => setNotificationsOpen(false)}
            />
            <div className="notifications-popover">
              <div className="notifications-popover__heading">
                <strong>Notificaciones</strong>
                <button
                  type="button"
                  aria-label="Configurar notificaciones"
                  onClick={() => openPage("help")}
                >
                  <span aria-hidden="true">⚙</span>
                </button>
              </div>
              <div className="notifications-popover__tabs">
                <button
                  className={notificationTab === "general" ? "is-active" : ""}
                  type="button"
                  onClick={() => setNotificationTab("general")}
                >
                  Generales <span aria-hidden="true" />
                </button>
                <button
                  className={notificationTab === "stores" ? "is-active" : ""}
                  type="button"
                  onClick={() => setNotificationTab("stores")}
                >
                  Tiendas que sigo <span aria-hidden="true" />
                </button>
              </div>
              {notificationTab === "general" && state.notifications.length > 0 ? (
                <div className="notifications-popover__list">
                  {state.notifications.slice(0, 5).map((notification) => (
                    <article key={notification.id}>
                      <span aria-hidden="true" />
                      <div>
                        <strong>{notification.text}</strong>
                        <small>{new Date(notification.createdAt).toLocaleString("es-AR")}</small>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="notifications-popover__empty">
                  <strong>
                    {notificationTab === "general"
                      ? "No tenés notificaciones"
                      : "Todavía no seguís tiendas"}
                  </strong>
                  <p>
                    {notificationTab === "general"
                      ? "¡Aprovechá para descubrir productos increíbles!"
                      : "Cuando sigas una tienda, sus novedades aparecerán acá."}
                  </p>
                </div>
              )}
            </div>
          </>
        ) : null}

        {favoritesMenuOpen ? (
          <>
            <button
              className="menu-backdrop menu-backdrop--clear"
              type="button"
              aria-label="Cerrar favoritos"
              onClick={() => setFavoritesMenuOpen(false)}
            />
            <div className="favorites-popover">
              <div className="favorites-popover__title">Favoritos</div>
              <div className="favorites-popover__body">
                {favoriteListings.length > 0 ? (
                  <div className="favorites-popover__list">
                    {favoriteListings.slice(0, 3).map((listing) => (
                      <button
                        key={listing.id}
                        type="button"
                        onClick={() => {
                          setFavoritesMenuOpen(false);
                          openListing(listing);
                        }}
                      >
                        <ListingVisual visual={listing.visual} />
                        <span>{listing.title}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p>Agregá acá los productos que te gustaron para poder verlos más tarde.</p>
                )}
              </div>
              <button
                className="favorites-popover__link"
                type="button"
                onClick={() => {
                  setFavoritesMenuOpen(false);
                  openPage("favorites");
                }}
              >
                Ver todos los favoritos y listas
              </button>
            </div>
          </>
        ) : null}

        {accountMenuOpen ? (
          <div className="account-menu">
            <div className="account-menu__profile">
              <span>{activeUser.avatar}</span>
              <p>
                <strong>{activeUser.name.toUpperCase()}</strong>
                <small>{activeUser.email}</small>
              </p>
              <button type="button" aria-label="Cerrar cuenta" onClick={() => setAccountMenuOpen(false)}>
                <span>⌃</span>
              </button>
            </div>
            <button className="account-menu__add" type="button" onClick={() => openPage("help")}>
              <span aria-hidden="true" />
              Agregar cuenta
            </button>
            <button className="account-menu__meli" type="button" onClick={() => openPage("help")}>
              altamira+ Viví Altamira Mercado como un experto <span>›</span>
            </button>
            <div className="account-menu__section">
              <button type="button" onClick={() => openPage("purchases")}>Compras</button>
              <button type="button" onClick={() => submitSearch("historial")}>Historial</button>
              <button
                type="button"
                onClick={() => {
                  setHelpTopic("buy");
                  openPage("help");
                }}
              >
                Preguntas
              </button>
              <button type="button" onClick={() => openPage("purchases")}>Opiniones</button>
            </div>
            <div className="account-menu__section">
              <button type="button" onClick={() => openPage("coupons")}>Créditos</button>
              <button type="button" onClick={() => openCategory("streaming")}>Suscripciones</button>
              <button type="button" onClick={() => openCategory("streaming")}>
                Mercado Play <span className="account-menu__free">GRATIS</span>
              </button>
            </div>
            <div className="account-menu__section">
              <button type="button" onClick={() => setPublishOpen(true)}>Vender</button>
              <button type="button" onClick={() => openPage("messages")}>
                Resumen{unreadMessageCount ? ` (${Math.min(unreadMessageCount, 99)})` : ""}
              </button>
            </div>
            <button
              className="account-menu__logout"
              type="button"
              onClick={async () => {
                setAccountMenuOpen(false);
                setView("home");
                setSelectedListingId(null);
                setSelectedThreadId(null);
                setChatOpen(false);
                await actions.logout();
              }}
            >
              Salir
            </button>
          </div>
        ) : null}

        {categoryMenuOpen ? (
          <>
            <button
              className="menu-backdrop"
              type="button"
              aria-label="Cerrar categorías"
              onClick={() => setCategoryMenuOpen(false)}
            />
            <div className="category-menu">
              <div className="category-menu__list">
                {categoryMenuItems.map((category) => (
                  <button key={category.id} type="button" onClick={() => openCategory(category.id)}>
                    {category.label}
                    {category.id === "tecnologia" ? <span>›</span> : null}
                  </button>
                ))}
                <button type="button" onClick={() => openCategory("streaming")}>
                  Ver mas categorias
                </button>
              </div>
            </div>
          </>
        ) : null}
      </header>

      {view === "home" ? (
        <>
          <section className="home-hero" aria-label="Promociones destacadas">
            <img src={officialAssets.hero} alt="Semana Altamira: electro y hogar con hasta 30% off y hasta 18 cuotas sin interés" />
          </section>

          <div className="home-content">
            <section className="quick-access" aria-label="Accesos rápidos">
              <button type="button" onClick={() => openOffers()}>
                <span className="quick-icon"><img src={officialAssets.newBuyer} alt="" /></span>
                <strong>Envío gratis</strong>
                <p>Beneficio en tu primera compra</p>
                <small>Mostrar productos</small>
              </button>
              <button
                type="button"
                onClick={() =>
                  shelves?.recentlyViewed[0]
                    ? openListing(shelves.recentlyViewed[0])
                    : openCategory("streaming")
                }
              >
                <span className="quick-icon quick-icon--history" />
                <strong>Visto recientemente</strong>
                <p>{shelves?.recentlyViewed[0]?.title ?? "Tu actividad aparecerá acá"}</p>
                <small>{shelves?.recentlyViewed.length ? "Volver a ver" : "Explorar"}</small>
              </button>
              <button type="button" onClick={() => setAccountMenuOpen(true)}>
                <span className="quick-icon"><img src={officialAssets.registration} alt="" /></span>
                <strong>Ingresá a tu cuenta</strong>
                <p>Consultá compras y publicaciones</p>
                <small>Ver mi cuenta</small>
              </button>
              <button type="button" onClick={() => openCategory("streaming")}>
                <span className="quick-icon quick-icon--recommendation" />
                <strong>Porque te interesa</strong>
                <p>Contenido relacionado con tu actividad</p>
                <small>Ver recomendaciones</small>
              </button>
              <button type="button" onClick={() => openPage("favorites")}>
                <span className="quick-icon quick-icon--favorite">♡</span>
                <strong>Lo querés, lo tenés</strong>
                <p>Guardá publicaciones para después</p>
                <small>Ver favoritos</small>
              </button>
              <button type="button" onClick={() => openPage("help")}>
                <span className="quick-icon"><img src={officialAssets.paymentMethods} alt="" /></span>
                <strong>Medios de pago</strong>
                <p>Pagá tus compras de forma rápida y segura</p>
                <small>Conocer medios de pago</small>
              </button>
            </section>

            <section className="service-strip" aria-label="Servicios de Altamira Mercado">
              <button type="button" onClick={() => openPage("help")}>
                <WalletIcon />
                <span><strong>Mercado Pago</strong><small>Pagá rápido y seguro</small></span>
              </button>
              <button type="button" onClick={() => openOffers()}>
                <TruckIcon />
                <span><strong>Envíos gratis</strong><small>Desde $ 16.000 en productos elegibles</small></span>
              </button>
              <button type="button" onClick={() => openPage("coupons")}>
                <CreditIcon />
                <span><strong>Mercado Crédito</strong><small>Cuotas y beneficios simulados</small></span>
              </button>
              <button type="button" onClick={() => openCategory("streaming")}>
                <ShieldIcon />
                <span><strong>Compra protegida</strong><small>Seguimiento, chat y reputación real</small></span>
              </button>
            </section>

            <EstantesPersonales
              state={state}
              usuarioId={activeUser?.id ?? null}
              onAbrirListing={openListing}
              onAbrirCategoria={openCategory}
              onBuscar={(consulta) => submitSearch(consulta)}
              onOfertas={() => openOffers()}
            />

            {shelves?.hasPersonalActivity && shelves.inspiredByHistory.length > 0 ? (
              <section className="home-shelf">
                <div className="home-shelf__heading">
                  <h2>Basado en lo último que viste</h2>
                  <button type="button" onClick={() => submitSearch(resultQuery || "streaming")}>
                    Ver historial
                  </button>
                </div>
                <div className="product-row">
                  {shelves.inspiredByHistory.slice(0, 5).map((listing) => (
                    <ProductCard
                      key={listing.id}
                      listing={listing}
                      seller={state.users.find((user) => user.id === listing.sellerId)}
                      onOpen={openListing}
                      compact
                    />
                  ))}
                </div>
              </section>
            ) : null}

            <section className="home-shelf home-shelf--play">
              <div className="play-band">
                <span className="play-band__mark">mercado play</span>
                <strong>Series, películas y accesos digitales</strong>
                <button type="button" onClick={() => openCategory("streaming")}>Ver todo</button>
              </div>
              <div className="product-row">
                {streamingCatalog.map((listing) => (
                  <ProductCard
                    key={listing.id}
                    listing={listing}
                    seller={state.users.find((user) => user.id === listing.sellerId)}
                    onOpen={openListing}
                    compact
                  />
                ))}
              </div>
            </section>

            {userListings.length > 0 ? (
              <section className="home-shelf">
                <div className="home-shelf__heading">
                  <h2>Publicado recientemente</h2>
                  <button type="button" onClick={() => submitSearch("nuevo")}>Ver más</button>
                </div>
                <div className="product-row">
                  {userListings.slice(0, 5).map((listing) => (
                    <ProductCard
                      key={listing.id}
                      listing={listing}
                      seller={state.users.find((user) => user.id === listing.sellerId)}
                      onOpen={openListing}
                      compact
                    />
                  ))}
                </div>
              </section>
            ) : null}

            <section className="category-shortcuts">
              <h2>Explorá categorías</h2>
              <div>
                {categories.map((category) => (
                  <button key={category.id} type="button" onClick={() => openCategory(category.id)}>
                    <CategoryGlyph categoryId={category.id} />
                    <span>{category.label}</span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        </>
      ) : null}

      {view === "play" ? (
        <section className="play-shell">
          {playSplashOpen ? (
            <div className="play-splash" role="status" aria-label="Abriendo Mercado Play">
              <div className="play-splash__identity">
                <img src={officialAssets.logo} alt="" />
                <span>mercado</span>
                <strong>play</strong>
              </div>
            </div>
          ) : null}

          <nav className="play-topbar">
            <div className="play-brand-group">
              <button
                className="play-brand"
                type="button"
                onClick={goHome}
                aria-label="Volver al marketplace"
                title="Volver al inicio"
              >
                <span className="play-brand__symbol" aria-hidden="true">
                  <img src={officialAssets.logo} alt="" />
                </span>
                <span>mercado <strong>play</strong></span>
              </button>
              <span className="play-demo-badge">Demo no afiliada</span>
            </div>
            <div className="play-tabs" role="tablist" aria-label="Mercado Play">
              {playTabs.map((item) => (
                <button
                  aria-selected={playTab === item.id}
                  className={playTab === item.id ? "is-active" : ""}
                  key={item.id}
                  role="tab"
                  type="button"
                  onClick={() => {
                    setPlayTab(item.id);
                    setPlayHeroIndex(0);
                    setSelectedPlayItem(null);
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <label className="play-search">
              <span>⌕</span>
              <input
                placeholder="Buscar en Mercado Play"
                value={playSearch}
                onChange={(event) => setPlaySearch(event.target.value)}
              />
            </label>
            <button className="play-settings" type="button" onClick={() => openPage("help")} aria-label="Configuración">⚙</button>
          </nav>

          <div className="play-hero-stage">
            {playHeroOptions.length > 1 ? (
              <button
                className="play-hero-arrow play-hero-arrow--previous"
                type="button"
                aria-label="Anterior"
                onClick={() =>
                  setPlayHeroIndex((previous) =>
                    (previous - 1 + playHeroOptions.length) % playHeroOptions.length,
                  )
                }
              >
                ‹
              </button>
            ) : null}
            <div
              className="play-hero-official"
              key={playHero.id}
              style={{ backgroundImage: `linear-gradient(90deg, #121212 0%, rgba(18,18,18,.94) 42%, rgba(18,18,18,.2)), url(${playHero.image})` }}
            >
              <div>
                <span className="play-provider">{playHero.provider}</span>
                <h1>{playHero.title}</h1>
                <p>{playHero.description}</p>
                <div className="play-price-line">
                  <b>{playHero.badge}</b>
                  <span>{playHero.meta}</span>
                </div>
                <div className="play-hero-actions">
                  <button type="button" onClick={() => activatePlayBenefit(playHero)}>
                    {playHero.kind === "Suscripción" ? "Suscribite con 15% OFF" : "Ver gratis"}
                  </button>
                  <button
                    className="play-hero-actions__secondary"
                    type="button"
                    onClick={() => setSelectedPlayItem(playHero)}
                  >
                    Más información
                  </button>
                </div>
              </div>
            </div>
            {playHeroOptions.length > 1 ? (
              <button
                className="play-hero-arrow play-hero-arrow--next"
                type="button"
                aria-label="Siguiente"
                onClick={() =>
                  setPlayHeroIndex((previous) => (previous + 1) % playHeroOptions.length)
                }
              >
                ›
              </button>
            ) : null}
          </div>

          <div className="play-dots" aria-label="Diapositivas destacadas">
            {playHeroOptions.map((slide, index) => (
              <button
                aria-label={`Ver ${slide.title}`}
                className={index === playHeroIndex % playHeroOptions.length ? "is-active" : ""}
                key={slide.id}
                type="button"
                onClick={() => setPlayHeroIndex(index)}
              />
            ))}
          </div>

          <section className="play-row">
            <div className="play-row__heading">
              <h2>{playTab === "inicio" ? "Aniversario y destacados" : playTabs.find((item) => item.id === playTab)?.label}</h2>
              <button type="button" onClick={() => setPlaySearch("")}>Ver todo</button>
            </div>
            {primaryVisiblePlayContent.length > 0 ? (
              <div className="play-card-row">
                {primaryVisiblePlayContent.map((item) => (
                  <button key={item.id} className="play-card" type="button" onClick={() => openPlayItem(item)}>
                    <img src={item.image} alt={item.title} />
                    <span>{item.badge}</span>
                    <strong>{item.title}</strong>
                    <small>{item.meta}</small>
                  </button>
                ))}
              </div>
            ) : (
              <div className="play-empty">
                <strong>No encontramos ese título</strong>
                <p>Probá con otra película, serie o plataforma.</p>
                <button type="button" onClick={() => setPlaySearch("")}>Limpiar búsqueda</button>
              </div>
            )}
          </section>

          <section className="play-row">
            <div className="play-row__heading">
              <h2>Top 10 en Mercado Play</h2>
            </div>
            <div className="play-card-row play-card-row--ranked">
              {playContent.slice(0, 6).map((item, index) => (
                <button key={`ranked-${item.id}`} className="play-card" type="button" onClick={() => openPlayItem(item)}>
                  <b aria-hidden="true">{index + 1}</b>
                  <img src={item.image} alt={item.title} />
                  <strong>{item.title}</strong>
                  <small>{item.provider}</small>
                </button>
              ))}
            </div>
          </section>

          {playTab === "inicio" && !playSearch.trim()
            ? resolvedPlayShelves.map((shelf) => (
              <section className="play-row play-row--catalog" key={shelf.title}>
                <div className="play-row__heading">
                  <h2>{shelf.title}</h2>
                  <button
                    type="button"
                    onClick={() => {
                      setPlayTab(shelf.tab);
                      setPlayHeroIndex(0);
                    }}
                  >
                    Ver todo
                  </button>
                </div>
                <div className="play-card-row">
                  {shelf.items.map((item) => (
                    <button
                      key={`shelf-${item.id}`}
                      className="play-card"
                      type="button"
                      onClick={() => openPlayItem(item)}
                    >
                      <img src={item.image} alt={item.title} />
                      <span>{item.badge}</span>
                      <strong>{item.title}</strong>
                      <small>{item.meta}</small>
                    </button>
                  ))}
                </div>
              </section>
            ))
            : null}

          <section className="play-row">
            <div className="play-row__heading">
              <h2>Beneficios en entretenimiento</h2>
              <button type="button" onClick={() => openPage("coupons")}>Ver cupones</button>
            </div>
            <div className="play-benefits-row">
              {playBenefitListings.map((listing) => (
                <button key={listing.id} type="button" onClick={() => {
                  applyCouponCode("PLAY15");
                  openListing(listing);
                }}>
                  <ListingVisual visual={listing.visual} title={listing.title} />
                  <b>15% OFF</b>
                  <span>{listing.title}</span>
                </button>
              ))}
            </div>
          </section>

          {selectedPlayItem ? (
            <div className="play-modal" role="dialog" aria-modal="true" aria-label={selectedPlayItem.title}>
              <div className="play-modal__panel">
                <button className="play-modal__close" type="button" onClick={() => setSelectedPlayItem(null)}>×</button>
                <img src={selectedPlayItem.image} alt="" />
                <div>
                  <span>{selectedPlayItem.provider}</span>
                  <h2>{selectedPlayItem.title}</h2>
                  <p>{selectedPlayItem.meta}</p>
                  <p>{selectedPlayItem.description}</p>
                  <button type="button" onClick={() => activatePlayBenefit(selectedPlayItem)}>
                    {selectedPlayItem.kind === "Suscripción" ? "Activar beneficio" : "Ver gratis"}
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {view === "results" ? (
        <section className="results-page">
          <div className="breadcrumb">
            <button type="button" onClick={goHome}>Inicio</button>
            <span>›</span>
            <span>{resultCategory?.label ?? resultQuery}</span>
          </div>

          {resultCategory ? (
            <PortadaCategoria
              categoria={resultCategory}
              filtrosActivos={activeFilters}
              onFiltro={toggleFilter}
            />
          ) : null}

          {resultCategory?.id === "supermercado" ? (
            <div className="supermarket-page">
              <div className="supermarket-hero">
                <div className="supermarket-hero__groceries supermarket-hero__groceries--left" aria-hidden="true">
                  {["pantry", "drinks", "care"].map((aisleId) => (
                    <img
                      key={aisleId}
                      src={supermarketAisleImages[aisleId as keyof typeof supermarketAisleImages]}
                      alt=""
                    />
                  ))}
                </div>
                <div className="supermarket-hero__brand">
                  <img className="supermarket-hero__basket" src={supermarketBrandImages.basket} alt="" />
                  <img className="supermarket-hero__logo" src={supermarketBrandImages.logo} alt="Full Súper" />
                </div>
                <div className="supermarket-hero__groceries supermarket-hero__groceries--right" aria-hidden="true">
                  {["cleaning", "soft-drinks", "dairy"].map((aisleId) => (
                    <img
                      key={aisleId}
                      src={supermarketAisleImages[aisleId as keyof typeof supermarketAisleImages]}
                      alt=""
                    />
                  ))}
                </div>
              </div>
              <nav className="supermarket-tabs">
                <button
                  aria-pressed={supermarketTab === "inicio"}
                  className={supermarketTab === "inicio" ? "is-active" : ""}
                  type="button"
                  onClick={() => setSupermarketTab("inicio")}
                >
                  Inicio
                </button>
                <button
                  aria-pressed={supermarketTab === "gondolas"}
                  className={supermarketTab === "gondolas" ? "is-active" : ""}
                  type="button"
                  onClick={() => setSupermarketTab("gondolas")}
                >
                  Góndolas
                </button>
                <button type="button" onClick={() => openOffers("all", "supermercado")}>Ofertas</button>
              </nav>
              {supermarketTab === "inicio" ? (
                <div className="supermarket-benefits">
                  <article><SupermarketBenefitIcon kind="minimum" /><strong>Compra mínima: $ 12.000</strong><span>Armá un carrito que supere este monto.</span></article>
                  <article><SupermarketBenefitIcon kind="truck" /><strong>Envío gratis desde $ 65.000</strong><span>En tus carritos de Full Súper.</span></article>
                  <article><SupermarketBenefitIcon kind="warehouse" /><strong>Llega hoy o mañana</strong><span>Desde nuestras bodegas.</span></article>
                </div>
              ) : (
                <div className="supermarket-gondolas-heading">
                  <span>Góndolas</span>
                  <h2>Encontrá todo por sección</h2>
                  <p>Elegí una góndola para filtrar las publicaciones reales de Supermercado.</p>
                </div>
              )}
              <div className="supermarket-aisles">
                {supermarketAisles.map((aisle) => (
                  <button
                    key={aisle.id}
                    type="button"
                    onClick={() =>
                      aisle.id === "offers"
                        ? openOffers("all", "supermercado")
                        : openCategorySearch("supermercado", aisle.query)
                    }
                  >
                    <span className="supermarket-aisle-icon" aria-hidden="true">
                      <img src={aisle.image} alt="" />
                    </span>
                    {aisle.label}
                  </button>
                ))}
              </div>
              <div className="category-showcase-heading"><h2>Liquidación Full-Súper</h2><button type="button" onClick={() => openOffers("all", "supermercado")}>Ver más</button></div>
            </div>
          ) : null}

          {resultCategory?.id === "moda" ? (
            <div className="fashion-page">
              <div
                className="fashion-hero"
                style={{ backgroundImage: `linear-gradient(90deg, rgba(79, 4, 11, .92) 0%, rgba(79, 4, 11, .28) 46%, rgba(79, 4, 11, .12) 72%, rgba(79, 4, 11, .78) 100%), url(${officialAssets.fashionCampaign})` }}
              >
                <div className="fashion-hero__content">
                  <span>FINAL DE TEMPORADA</span>
                  <h1>Liquidación en moda</h1>
                  <p>HASTA <strong>50% OFF</strong></p>
                  <button type="button" onClick={() => openOffers("clearance", "moda")}>
                    Ver liquidación
                  </button>
                </div>
                <small>HASTA 9 CUOTAS SIN INTERÉS</small>
              </div>
              <div className="fashion-tiles">
                {fashionDeals.map(([label, discount]) => (
                  <button key={label} type="button" onClick={() => openCategorySearch("moda", label)}>
                    <CategoryGlyph categoryId="moda" />
                    <strong>HASTA {discount}</strong>
                    <span>{label}</span>
                  </button>
                ))}
              </div>
              <div className="fashion-brands">
                {fashionBrands.map((brand) => (
                  <button
                    className={fashionBrand === brand ? "is-active" : ""}
                    key={brand}
                    type="button"
                    onClick={() => {
                      setFashionBrand(brand);
                      openCategorySearch("moda", brand);
                    }}
                  >
                    {brand}
                  </button>
                ))}
              </div>
              <div className="category-showcase-heading"><h2>Liquidación en moda</h2><button type="button" onClick={() => openOffers("clearance", "moda")}>Ver más</button></div>
            </div>
          ) : null}

          {false && resultCategory?.id === "streaming" ? (
            <div className="results-promo results-promo--streaming">
              <span>ENTRETENIMIENTO</span>
              <h1>Todo para ver, escuchar y disfrutar</h1>
              <p>Accesos digitales con entrega online.</p>
            </div>
          ) : null}

          <div className="results-heading">
            <div>
              <h1>{resultQuery || resultCategory?.label || "Publicaciones"}</h1>
              <p>{resultListings.length} {resultListings.length === 1 ? "resultado" : "resultados"}</p>
            </div>
            <label>
              Ordenar por
              <select value={sortMode} onChange={(event) => setSortMode(event.target.value)}>
                {(resultCategory?.sortModes ?? ["Más relevantes", "Menor precio", "Más recientes"]).map(
                  (mode) => <option key={mode}>{mode}</option>,
                )}
              </select>
            </label>
          </div>

          <div className="results-layout">
            <aside className="filters-column">
              {resultCategory ? (
                <>
                  <section>
                    <h2>Categoría</h2>
                    <strong>{resultCategory.label}</strong>
                    <span>{resultListings.length} publicaciones</span>
                  </section>
                  {resultCategory.filters.map((filter) => (
                    <section key={filter.label}>
                      <h2>{filter.label}</h2>
                      {filter.values.map((value) => (
                        <button
                          className={activeFilters[filter.label] === value ? "is-active" : ""}
                          key={value}
                          type="button"
                          onClick={() => toggleFilter(filter.label, value)}
                        >
                          {value}
                        </button>
                      ))}
                    </section>
                  ))}
                </>
              ) : (
                <section>
                  <h2>Categorías</h2>
                  {categories.map((category) => (
                    <button key={category.id} type="button" onClick={() => openCategory(category.id)}>
                      {category.label}
                    </button>
                  ))}
                </section>
              )}
            </aside>

            <div className="results-content">
              {resultListings.length > 0 ? (
                <div className="results-grid">
                  {resultListings.map((listing) => (
                    <ProductCard
                      key={listing.id}
                      listing={listing}
                      seller={state.users.find((user) => user.id === listing.sellerId)}
                      onOpen={openListing}
                    />
                  ))}
                </div>
              ) : (
                <div className="results-empty">
                  <span className="results-empty__icon" />
                  <h2>No hay publicaciones todavía</h2>
                  <p>
                    Esta categoría se completa solamente con artículos publicados por usuarios.
                  </p>
                  <button type="button" onClick={() => setPublishOpen(true)}>
                    Publicar un producto
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      ) : null}

      {view === "detail" && selectedListingId && !selectedListing ? (
        <section className="product-page">
          <div className="results-empty">
            <span className="results-empty__icon" />
            <h2>La publicacion ya no esta disponible</h2>
            <p>Puede haber sido eliminada por quien la publico.</p>
            <button type="button" onClick={goHome}>
              Volver al inicio
            </button>
          </div>
        </section>
      ) : null}

      {view === "detail" && selectedListing ? (
        <section className="product-page">
          <div className="breadcrumb">
            <button type="button" onClick={goHome}>Inicio</button>
            <span>›</span>
            <button type="button" onClick={() => openCategory(selectedListing.categoryId)}>
              {selectedCategory?.label}
            </button>
            <span>›</span>
            <span>{selectedListing.title}</span>
          </div>

          <article className="product-main">
            <section className="product-gallery">
              <div className="product-gallery__thumb">
                <ListingVisual visual={selectedListing.visual} />
              </div>
              <ListingVisual
                visual={selectedListing.visual}
                className="product-gallery__hero"
              />
            </section>

            <section className="product-summary">
              <p className="product-summary__condition">
                {selectedListing.condition} | {selectedListing.sold} vendidos
              </p>
              <div className="product-summary__title">
                <h1>{selectedListing.title}</h1>
                <button
                  className={favoriteIds.includes(selectedListing.id) ? "is-active" : ""}
                  type="button"
                  title="Agregar a favoritos"
                  aria-label="Agregar a favoritos"
                  onClick={() =>
                    setFavoriteIds((previous) =>
                      previous.includes(selectedListing.id)
                        ? previous.filter((id) => id !== selectedListing.id)
                        : [...previous, selectedListing.id],
                    )
                  }
                >
                  ♡
                </button>
              </div>
              <button className="rating-link" type="button" onClick={() => document.getElementById("reviews")?.scrollIntoView()}>
                {selectedProductRating.count > 0 ? (
                  <>
                    <span>{selectedProductRating.average.toFixed(1)}</span>
                    <span className="stars">
                      {[1, 2, 3, 4, 5]
                        .map((value) =>
                          value <= Math.round(selectedProductRating.average) ? "★" : "☆",
                        )
                        .join("")}
                    </span>
                    <span>
                      {selectedProductRating.count}{" "}
                      {selectedProductRating.count === 1 ? "opinión" : "opiniones"}
                    </span>
                  </>
                ) : (
                  <span>Sin opiniones todavía</span>
                )}
              </button>
              {selectedListing.oldPrice ? (
                <p className="product-summary__old-price">{formatPrice(selectedListing.oldPrice)}</p>
              ) : null}
              <strong className="product-summary__price">{formatPrice(selectedListing.price)}</strong>
              {selectedListing.price > 0 ? (
                <p className="product-summary__installments">
                  en 6 cuotas de {formatPrice(Math.ceil(selectedListing.price / 6))}
                </p>
              ) : null}
              <button
                className="product-summary__payment-link"
                type="button"
                onClick={() => {
                  setHelpTopic("payments");
                  openPage("help");
                }}
              >
                Ver los medios de pago
              </button>

              <div className="product-summary__features">
                <h2>Lo que tenés que saber de este producto</h2>
                <ul>
                  {Object.entries(selectedListing.meta).map(([key, value]) => (
                    <li key={key}><strong>{key}:</strong> {value}</li>
                  ))}
                  <li>{selectedListing.description}</li>
                </ul>
              </div>
            </section>

            <aside className="buy-box">
              <p className="buy-box__shipping">{selectedListing.shipping}</p>
              <p className="buy-box__destination">Enviar a {activeUser.location}</p>
              <strong>{selectedListing.condition === "Digital" ? "Disponible ahora" : "Stock disponible"}</strong>
              <label>
                Cantidad:
                <select defaultValue="1">
                  <option value="1">1 unidad</option>
                  <option value="2">2 unidades</option>
                </select>
              </label>
              {appliedCouponDetails ? (
                <div className={`buy-box__coupon ${selectedCouponResult.discount > 0 ? "is-valid" : "is-pending"}`}>
                  <span>Cupón {appliedCouponDetails.code}</span>
                  <strong>
                    {selectedCouponResult.discount > 0
                      ? `Descuenta ${formatPrice(selectedCouponResult.discount)}`
                      : selectedCouponResult.reason}
                  </strong>
                </div>
              ) : null}
              {selectedListing.sellerId === activeUser.id ? (
                <>
                  <button className="buy-box__disabled" type="button" disabled>
                    Esta es tu publicación
                  </button>
                  {selectedListing.source === "user" ? (
                    <button
                      className="buy-box__danger"
                      type="button"
                      onClick={() => {
                        if (actions.deleteListing(selectedListing.id)) {
                          setFavoriteIds((previous) =>
                            previous.filter((id) => id !== selectedListing.id),
                          );
                          setCartIds((previous) =>
                            previous.filter((id) => id !== selectedListing.id),
                          );
                          setSelectedListingId(null);
                          setChatOpen(false);
                          setView("home");
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }
                      }}
                    >
                      Eliminar publicación
                    </button>
                  ) : null}
                </>
              ) : selectedCategory?.layout === "vehicle" || selectedCategory?.layout === "real-estate" ? (
                <button
                  className="buy-box__primary"
                  type="button"
                  onClick={() => openConversation(selectedListing)}
                >
                  Contactar al vendedor
                </button>
              ) : (
                <>
                  <button
                    className="buy-box__primary"
                    type="button"
                    onClick={() => {
                      const purchaseCoupon = couponPurchaseForListing(selectedListing);
                      actions.buyListing(selectedListing, purchaseCoupon);
                      if (purchaseCoupon) {
                        setAppliedCoupon(null);
                        setCouponCode("");
                      }
                      setView("purchases");
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                  >
                    Comprar ahora
                  </button>
                  <button
                    className="buy-box__secondary"
                    type="button"
                    onClick={() => addToCart(selectedListing.id)}
                  >
                    Agregar al carrito
                  </button>
                  {!selectedSeller?.isSystem ? (
                    <button
                      className="buy-box__message"
                      type="button"
                      onClick={() => openConversation(selectedListing)}
                    >
                      Preguntar al vendedor
                    </button>
                  ) : null}
                </>
              )}
              <p className="buyer-protection">
                <span>✓</span>
                Compra protegida. Recibí el producto que esperabas o te devolvemos tu dinero.
              </p>
              <p className="seller-line">
                Vendido por <strong>{selectedSeller?.name ?? "Vendedor"}</strong>
                <small>
                  {selectedSellerRating.count > 0
                    ? `${selectedSellerRating.average.toFixed(1)} de reputación · ${selectedSellerRating.count} ${
                        selectedSellerRating.count === 1 ? "calificación" : "calificaciones"
                      }`
                    : "Sin calificaciones todavía"}
                </small>
              </p>
            </aside>
          </article>

          <div className="product-sections">
            <section className="product-section seller-section">
              <h2>Información sobre el vendedor</h2>
              <div className="seller-section__identity">
                <span>{selectedSeller?.avatar ?? "VE"}</span>
                <div>
                  <strong>{selectedSeller?.name ?? "Vendedor"}</strong>
                  <p>{selectedSeller?.location ?? selectedListing.location}</p>
                </div>
              </div>
              <div className="reputation-meter" aria-label="Reputación del vendedor">
                {[1, 2, 3, 4, 5].map((value) => (
                  <span
                    className={
                      value <= Math.round(selectedSellerRating.average) ? "is-active" : ""
                    }
                    key={value}
                  />
                ))}
              </div>
              <div className="seller-metrics">
                <div>
                  <strong>
                    {selectedSellerRating.count > 0
                      ? selectedSellerRating.average.toFixed(1)
                      : "Nueva"}
                  </strong>
                  <span>
                    {selectedSellerRating.count > 0
                      ? `${selectedSellerRating.count} ${
                          selectedSellerRating.count === 1 ? "calificación" : "calificaciones"
                        }`
                      : "sin calificaciones"}
                  </span>
                </div>
                <div><strong>{selectedListing.sold}</strong><span>Ventas</span></div>
                <div>
                  <strong>{selectedSeller?.isSystem ? "Catálogo" : "Mensajes"}</strong>
                  <span>{selectedSeller?.isSystem ? "digital" : "entre personas"}</span>
                </div>
              </div>
            </section>

            <section className="product-section">
              <h2>Descripción</h2>
              <p className="description-copy">{selectedListing.description}</p>
            </section>

            <section className="product-section questions-section">
              <h2>Preguntas y respuestas</h2>
              {selectedSeller?.isSystem ? (
                <p>
                  Esta publicación pertenece al catálogo digital y no tiene un vendedor
                  particular por chat.
                </p>
              ) : selectedListing.sellerId === activeUser.id ? (
                <>
                  <h3>Consultas de compradores</h3>
                  <div>
                    <button type="button" onClick={() => openPage("messages")}>
                      Ver mensajes recibidos
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <h3>¿Qué querés saber?</h3>
                  <div>
                    <button type="button" onClick={() => openConversation(selectedListing)}>
                      ¿Está disponible?
                    </button>
                    <button type="button" onClick={() => openConversation(selectedListing)}>
                      ¿Cómo es la entrega?
                    </button>
                    <button type="button" onClick={() => openConversation(selectedListing)}>
                      Hacer otra pregunta
                    </button>
                  </div>
                  <p>La respuesta llegará desde la cuenta del vendedor.</p>
                </>
              )}
            </section>

            <ReviewSection
              key={selectedListing.id}
              listing={selectedListing}
              seller={selectedSeller}
              onRatingsChanged={actions.refreshRatings}
            />
          </div>

          {relatedListings.length > 0 ? (
            <section className="home-shelf product-related">
              <div className="home-shelf__heading"><h2>Productos relacionados</h2></div>
              <div className="product-row">
                {relatedListings.map((listing) => (
                  <ProductCard
                    key={listing.id}
                    listing={listing}
                    seller={state.users.find((user) => user.id === listing.sellerId)}
                    onOpen={openListing}
                    compact
                  />
                ))}
              </div>
            </section>
          ) : null}
        </section>
      ) : null}

      {view === "offers" ? (
        <section className="special-page offers-page">
          <div className="breadcrumb">
            <button type="button" onClick={goHome}>Inicio</button><span>›</span><span>Ofertas</span>
          </div>
          <div className="offers-banner">
            <img src={officialAssets.hero} alt="Ofertas destacadas" />
          </div>
          <div className="special-heading">
            <div>
              <h1>Ofertas</h1>
              <p>
                {offerCategory
                  ? `Filtradas por ${categories.find((category) => category.id === offerCategory)?.label ?? "categoría"}`
                  : offerTabs.find((tab) => tab.id === offerTab)?.label}
              </p>
            </div>
            <button type="button" onClick={() => openCategory("streaming")}>Ver entretenimiento</button>
          </div>
          <div className="offers-tabs">
            {offerTabs.map((tab) => (
              <button
                aria-pressed={offerTab === tab.id}
                className={offerTab === tab.id ? "is-active" : ""}
                key={tab.id}
                type="button"
                onClick={() => {
                  setOfferTab(tab.id);
                  if (tab.id === "phones" || tab.id === "notebooks") {
                    setOfferCategory("tecnologia");
                  } else {
                    setOfferCategory(null);
                  }
                }}
              >
                <OfferTabIcon id={tab.id} />
                {tab.label}
              </button>
            ))}
          </div>
          <div className="offers-layout">
            <aside className="offers-sidebar">
              <h2>{offerCategory ? "Categoría seleccionada" : "Todas"}</h2>
              <p>{offerListings.length.toLocaleString("es-AR")} {offerListings.length === 1 ? "producto" : "productos"}</p>
              <div className="offers-full">
                <strong>FULL</strong>
                <span>te ahorra envíos</span>
                <button
                  aria-label="Filtrar por envíos Full"
                  aria-pressed={offerFullOnly}
                  className={offerFullOnly ? "is-active" : ""}
                  type="button"
                  onClick={() => setOfferFullOnly((active) => !active)}
                />
              </div>
              <h3>Tipo de promoción</h3>
              <button
                className={offerTab === "flash" ? "is-active" : ""}
                type="button"
                onClick={() => setOfferTab("flash")}
              >
                Oferta relámpago
              </button>
              <button
                className={offerTab === "best" ? "is-active" : ""}
                type="button"
                onClick={() => setOfferTab("best")}
              >
                Precios imbatibles
              </button>
              <h3>Categorías</h3>
              {offerCategories.map((category) => {
                const categoryId = offerCategoryIds[category];
                return (
                  <button
                    className={offerCategory === categoryId ? "is-active" : ""}
                    key={category}
                    type="button"
                    onClick={() =>
                      setOfferCategory((current) => current === categoryId ? null : categoryId)
                    }
                  >
                    {category}
                  </button>
                );
              })}
              {offerCategory || offerFullOnly || offerTab !== "all" ? (
                <button
                  className="offers-sidebar__clear"
                  type="button"
                  onClick={() => {
                    setOfferTab("all");
                    setOfferCategory(null);
                    setOfferFullOnly(false);
                  }}
                >
                  Limpiar filtros
                </button>
              ) : null}
            </aside>
            <div className="offers-results">
          {offerListings.length > 0 ? (
            <div className="results-grid special-grid">
              {offerListings.map((listing) => (
                <ProductCard
                  key={listing.id}
                  listing={listing}
                  seller={state.users.find((user) => user.id === listing.sellerId)}
                  onOpen={openListing}
                />
              ))}
            </div>
          ) : (
            <div className="account-empty">
              <h2>No hay ofertas con estos filtros</h2>
              <p>Probá otra categoría o quitá el filtro de envíos.</p>
              <button
                type="button"
                onClick={() => {
                  setOfferTab("all");
                  setOfferCategory(null);
                  setOfferFullOnly(false);
                }}
              >
                Ver todas las ofertas
              </button>
            </div>
          )}
            </div>
          </div>
        </section>
      ) : null}

      {view === "coupons" ? (
        <section className="special-page coupons-page">
          <div className="breadcrumb">
            <button type="button" onClick={goHome}>Inicio</button><span>›</span><span>Cupones</span>
          </div>
          <div className="coupons-hero">
            <div>
              <span>BENEFICIOS</span>
              <h1>Cupones</h1>
              <p>Aplicá un código o elegí un beneficio disponible para tu cuenta.</p>
            </div>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                applyCouponCode(couponCode);
              }}
            >
              <label htmlFor="coupon-code">Ingresá tu código</label>
              <div>
                <input
                  id="coupon-code"
                  value={couponCode}
                  onChange={(event) => setCouponCode(event.target.value)}
                  placeholder="Ej.: PLAY15"
                />
                <button type="submit" disabled={!couponCode.trim()}>Aplicar</button>
              </div>
              {couponError ? <p role="alert">{couponError}</p> : null}
            </form>
          </div>
          {appliedCoupon ? (
            <div className="coupon-confirmation" role="status">
              <span>✓</span>
              <div>
                <strong>Cupón {appliedCoupon} aplicado</strong>
                <p>Vas a ver el descuento antes de confirmar una compra elegible.</p>
              </div>
              <button type="button" onClick={() => setAppliedCoupon(null)}>Quitar</button>
            </div>
          ) : null}
          <div className="special-heading">
            <div>
              <h2>Cupones disponibles</h2>
              <p>Revisá las condiciones de cada beneficio.</p>
            </div>
          </div>
          <div className="coupon-grid">
            {marketplaceCoupons.map((coupon) => (
              <article className="coupon-card" key={coupon.code}>
                <div>
                  <span>{couponAmountLabel(coupon)}</span>
                  <h3>{coupon.title}</h3>
                  <p>{coupon.detail}</p>
                  <p>Compra mínima {formatPrice(coupon.minimum)}</p>
                  {coupon.cap ? <p>Tope de {formatPrice(coupon.cap)}</p> : null}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    applyCouponCode(coupon.code);
                  }}
                >
                  {appliedCoupon === coupon.code ? "Aplicado" : "Aplicar cupón"}
                </button>
              </article>
            ))}
            {false && [
              { code: "BIENVENIDA10", amount: "10% OFF", detail: "En tu primera compra", minimum: "Compra mínima $ 5.000" },
              { code: "PLAY15", amount: "15% OFF", detail: "En entretenimiento digital", minimum: "Tope de reintegro $ 3.000" },
              { code: "ENVIO", amount: "ENVÍO GRATIS", detail: "En productos seleccionados", minimum: "Sujeto a cobertura" },
            ].map((coupon) => (
              <article className="coupon-card" key={coupon.code}>
                <div>
                  <span>{coupon.amount}</span>
                  <h3>{coupon.detail}</h3>
                  <p>{coupon.minimum}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    applyCouponCode(coupon.code);
                  }}
                >
                  Aplicar cupón
                </button>
              </article>
            ))}
          </div>
          <button className="text-action" type="button" onClick={() => openCategory("streaming")}>
            Buscar productos elegibles
          </button>
        </section>
      ) : null}

      {view === "favorites" ? (
        <section className="special-page">
          <div className="breadcrumb">
            <button type="button" onClick={goHome}>Inicio</button><span>›</span><span>Favoritos</span>
          </div>
          <div className="special-heading">
            <div>
              <h1>Favoritos</h1>
              <p>{favoriteListings.length} publicaciones guardadas</p>
            </div>
          </div>
          {favoriteListings.length > 0 ? (
            <div className="results-grid special-grid">
              {favoriteListings.map((listing) => (
                <ProductCard
                  key={listing.id}
                  listing={listing}
                  seller={state.users.find((user) => user.id === listing.sellerId)}
                  onOpen={openListing}
                />
              ))}
            </div>
          ) : (
            <div className="account-empty">
              <span className="empty-heart">♡</span>
              <h2>Guardá lo que te gusta</h2>
              <p>Marcá el corazón de una publicación para encontrarla rápidamente.</p>
              <button type="button" onClick={() => openCategory("streaming")}>Explorar publicaciones</button>
            </div>
          )}
        </section>
      ) : null}

      {view === "cart" ? (
        <section className="special-page cart-page">
          <div className="breadcrumb">
            <button type="button" onClick={goHome}>Inicio</button><span>›</span><span>Carrito</span>
          </div>
          <div className="special-heading">
            <div>
              <h1>Carrito</h1>
              <p>{cartListings.length} {cartListings.length === 1 ? "producto" : "productos"}</p>
            </div>
          </div>
          {cartListings.length > 0 ? (
            <div className="cart-layout">
              <div className="cart-list">
                {cartListings.map((listing) => (
                  <article className="cart-item" key={listing.id}>
                    <button type="button" onClick={() => openListing(listing)}>
                      <ListingVisual visual={listing.visual} />
                    </button>
                    <div>
                      <span>{listing.condition}</span>
                      <button type="button" onClick={() => openListing(listing)}>{listing.title}</button>
                      <p>{listing.shipping}</p>
                      <button
                        className="cart-item__remove"
                        type="button"
                        onClick={() => setCartIds((previous) => previous.filter((id) => id !== listing.id))}
                      >
                        Eliminar
                      </button>
                    </div>
                    <strong>{formatPrice(listing.price)}</strong>
                  </article>
                ))}
              </div>
              <aside className="cart-summary">
                <h2>Resumen de compra</h2>
                <p><span>Productos</span><strong>{formatPrice(cartSubtotal)}</strong></p>
                {appliedCouponDetails ? (
                  <p>
                    <span>Descuento {appliedCouponDetails.code}</span>
                    <strong className={cartCouponResult.discount > 0 ? "is-free" : ""}>
                      {cartCouponResult.discount > 0
                        ? `- ${formatPrice(cartCouponResult.discount)}`
                        : cartCouponResult.reason}
                    </strong>
                  </p>
                ) : null}
                <p><span>Envío</span><strong className="is-free">Gratis</strong></p>
                {appliedCoupon ? <p><span>Cupón {appliedCoupon}</span><strong className="is-free">Aplicado</strong></p> : null}
                <div><span>Total</span><strong>{formatPrice(cartTotal)}</strong></div>
                <button type="button" onClick={checkoutCart}>Continuar compra</button>
              </aside>
            </div>
          ) : (
            <div className="account-empty">
              <span className="empty-cart" aria-hidden="true">
                <CartIcon />
              </span>
              <h2>Tu carrito está vacío</h2>
              <p>Agregá productos y vas a poder comprarlos juntos desde acá.</p>
              <button type="button" onClick={() => openCategory("streaming")}>Explorar publicaciones</button>
            </div>
          )}
        </section>
      ) : null}

      {view === "help" ? (
        <section className="special-page help-page">
          <div className="breadcrumb">
            <button type="button" onClick={goHome}>Inicio</button><span>›</span><span>Ayuda</span>
          </div>
          <div className="help-hero">
            <span>Hola, {activeUser.name.split(" ")[0].toUpperCase()}.</span>
            <h1>¿Con qué podemos ayudarte?</h1>
            <form
              className="help-search"
              onSubmit={(event) => {
                event.preventDefault();
                const firstMatch = visibleHelpTopics[0];
                if (firstMatch) {
                  setHelpTopic(firstMatch[0]);
                }
              }}
            >
              <span className="search-mini-icon" />
              <input
                aria-label="Buscar en ayuda"
                placeholder="Escribí tu consulta"
                value={helpQuery}
                onChange={(event) => {
                  setHelpQuery(event.target.value);
                  setHelpTopic(null);
                }}
              />
              {helpQuery ? (
                <button
                  type="button"
                  aria-label="Borrar consulta"
                  onClick={() => {
                    setHelpQuery("");
                    setHelpTopic(null);
                  }}
                >
                  ×
                </button>
              ) : null}
            </form>
          </div>
          <div className="help-layout help-layout--official">
            <nav aria-label="Atajos personalizados">
              <h2>{helpQuery ? "Resultados de ayuda" : "Atajos personalizados"}</h2>
              {visibleHelpTopics.map(([id, topic]) => (
                <button
                  className={helpTopic === id ? "is-active" : ""}
                  key={id}
                  type="button"
                  onClick={() => setHelpTopic(id)}
                >
                  <span />
                  <div><strong>{topic.label}</strong></div>
                  <b>›</b>
                </button>
              ))}
              {visibleHelpTopics.length === 0 ? (
                <div className="help-search-empty">
                  <strong>No encontramos esa consulta</strong>
                  <p>Probá con compras, pagos, cupones o seguridad.</p>
                </div>
              ) : null}
            </nav>
            {helpTopic ? (
              <section className="help-detail">
                <button
                  className="help-detail__close"
                  type="button"
                  aria-label="Cerrar respuesta"
                  onClick={() => setHelpTopic(null)}
                >
                  ×
                </button>
                <span>Ayuda</span>
                <h2>{helpTopics[helpTopic].label}</h2>
                <p>{helpTopics[helpTopic].body}</p>
                <button
                  className="help-detail__action"
                  type="button"
                  onClick={() => openPage(helpTopics[helpTopic].view)}
                >
                  {helpTopics[helpTopic].action}
                </button>
              </section>
            ) : null}
          </div>
          <div className="help-contact">
            <h2>¿Necesitás más ayuda?</h2>
            <button type="button" onClick={() => openPage("messages")}>Contactanos</button>
          </div>
        </section>
      ) : null}

      {view === "jobs" ? (
        <section className="special-page work-page">
          <div className="breadcrumb">
            <button type="button" onClick={goHome}>Inicio</button><span>&gt;</span><span>Trabaja con nosotros</span>
          </div>
          <div className="work-hero">
            <div>
              <span>Altamira Mercado RP</span>
              <h1>Trabaja con nosotros</h1>
              <p>Postulate para formar parte del equipo de entregas, asistencia y servicios dentro del roleplay.</p>
            </div>
            {workState?.isAdmin ? (
              <button type="button" onClick={() => openPage("work-admin")}>Panel administrativo</button>
            ) : null}
          </div>

          {workError ? <p className="work-alert" role="alert">{workError}</p> : null}
          {workLoading ? <div className="work-card">Cargando solicitud...</div> : null}

          {workState?.application?.status === "pending" ? (
            <div className="work-status-card">
              <span>Pendiente</span>
              <h2>Tu solicitud esta en revision</h2>
              <p>Un administrador revisara tus datos de Roblox, Discord, experiencia y disponibilidad.</p>
            </div>
          ) : null}

          {workState?.application?.status === "accepted" ? (
            <div className="work-status-card work-status-card--accepted">
              <span>Aceptada</span>
              <h2>Ya sos trabajador de Altamira Mercado RP</h2>
              <p>Desde tu panel podes activar disponibilidad, recibir pedidos, completar entregas y ver recompensas.</p>
              <button type="button" onClick={() => openPage("work")}>Ir al panel de trabajador</button>
            </div>
          ) : null}

          {workState?.application?.status === "rejected" ? (
            <div className="work-status-card">
              <span>Rechazada</span>
              <h2>La solicitud anterior fue rechazada</h2>
              <p>{workState.application.reviewNote || "Podes volver a postularte completando mejor la informacion."}</p>
            </div>
          ) : null}

          {!workState?.application || workState.application.status === "rejected" ? (
            <form className="work-form" onSubmit={submitWorkApplication}>
              <div className="work-form__heading">
                <h2>Formulario de postulacion</h2>
                <p>Los datos se guardan en tu cuenta y solo pueden revisarlos administradores autorizados.</p>
              </div>
              <div className="work-form__grid">
                <label>Usuario de Roblox<input required value={workForm.robloxUsername} onChange={(event) => updateWorkForm("robloxUsername", event.target.value)} /></label>
                <label>User ID de Roblox<input required inputMode="numeric" value={workForm.robloxUserId} onChange={(event) => updateWorkForm("robloxUserId", event.target.value)} /></label>
                <label>Usuario de Discord<input required value={workForm.discordUsername} onChange={(event) => updateWorkForm("discordUsername", event.target.value)} /></label>
                <label>ID de Discord<input required inputMode="numeric" value={workForm.discordId} onChange={(event) => updateWorkForm("discordId", event.target.value)} /></label>
                <label>Correo electronico<input required type="email" value={workForm.email} onChange={(event) => updateWorkForm("email", event.target.value)} /></label>
                <label>Edad<input required min="13" max="80" type="number" value={workForm.age} onChange={(event) => updateWorkForm("age", event.target.value)} /></label>
                <label>Nombre del personaje<input required value={workForm.characterName} onChange={(event) => updateWorkForm("characterName", event.target.value)} /></label>
                <label>Tipo de trabajo
                  <select value={workForm.desiredWork} onChange={(event) => updateWorkForm("desiredWork", event.target.value)}>
                    <option>Repartidor</option>
                    <option>Mecanico</option>
                    <option>Transporte de vehiculos</option>
                    <option>Atencion y soporte</option>
                  </select>
                </label>
              </div>
              <label>Experiencia previa en roleplay<textarea required minLength={20} value={workForm.rpExperience} onChange={(event) => updateWorkForm("rpExperience", event.target.value)} /></label>
              <label>Experiencia como repartidor, conductor u otros trabajos<textarea required minLength={10} value={workForm.workExperience} onChange={(event) => updateWorkForm("workExperience", event.target.value)} /></label>
              <label>Disponibilidad<textarea required value={workForm.availability} onChange={(event) => updateWorkForm("availability", event.target.value)} placeholder="Ej.: lunes a viernes 18 a 22 hs" /></label>
              <label>Informacion adicional<textarea value={workForm.additionalInfo} onChange={(event) => updateWorkForm("additionalInfo", event.target.value)} /></label>
              <label className="work-terms">
                <input required type="checkbox" checked={workForm.termsAccepted} onChange={(event) => updateWorkForm("termsAccepted", event.target.checked)} />
                Acepto los terminos y condiciones de Altamira Mercado RP.
              </label>
              <button className="work-primary" type="submit" disabled={workSubmitting}>
                {workSubmitting ? "Enviando..." : "Enviar solicitud"}
              </button>
            </form>
          ) : null}
        </section>
      ) : null}

      {view === "work-admin" ? (
        <section className="special-page work-page">
          <div className="breadcrumb">
            <button type="button" onClick={goHome}>Inicio</button><span>&gt;</span><span>Panel administrativo</span>
          </div>
          <div className="special-heading">
            <div>
              <h1>Solicitudes laborales</h1>
              <p>Revision de postulantes para Altamira Mercado RP.</p>
            </div>
            <button type="button" onClick={() => void loadWorkSnapshot()}>Actualizar</button>
          </div>
          {workError ? <p className="work-alert" role="alert">{workError}</p> : null}
          {!workState?.isAdmin ? (
            <div className="account-empty">
              <h2>Acceso restringido</h2>
              <p>Solo administradores autorizados pueden revisar solicitudes.</p>
            </div>
          ) : (
            <div className="work-admin-list">
              {workState.applications.length ? workState.applications.map((application) => (
                <article className="work-admin-card" key={application.id}>
                  <div>
                    <span className={`work-status work-status--${application.status}`}>{application.status}</span>
                    <h2>{application.userName}</h2>
                    <p>{application.email} - {application.age} anos - {application.desiredWork}</p>
                  </div>
                  <dl>
                    <div><dt>Roblox</dt><dd>{application.robloxUsername} ({application.robloxUserId})</dd></div>
                    <div><dt>Discord</dt><dd>{application.discordUsername} ({application.discordId})</dd></div>
                    <div><dt>Personaje</dt><dd>{application.characterName}</dd></div>
                    <div><dt>Disponibilidad</dt><dd>{application.availability}</dd></div>
                    <div><dt>Experiencia RP</dt><dd>{application.rpExperience}</dd></div>
                    <div><dt>Experiencia laboral</dt><dd>{application.workExperience}</dd></div>
                  </dl>
                  {application.additionalInfo ? <p className="work-admin-card__note">{application.additionalInfo}</p> : null}
                  <div className="work-admin-card__actions">
                    <button type="button" disabled={workSubmitting || application.status === "accepted"} onClick={() => runWorkAction({ action: "review", applicationId: application.id, status: "accepted" })}>Aceptar</button>
                    <button type="button" disabled={workSubmitting || application.status === "rejected"} onClick={() => runWorkAction({ action: "review", applicationId: application.id, status: "rejected", reviewNote: "La solicitud no cumple los requisitos actuales." })}>Rechazar</button>
                  </div>
                </article>
              )) : (
                <div className="account-empty">
                  <h2>No hay solicitudes</h2>
                  <p>Cuando alguien se postule, aparecera en este panel.</p>
                </div>
              )}
            </div>
          )}
        </section>
      ) : null}

      {view === "work" ? (
        <section className="special-page work-page">
          <div className="breadcrumb">
            <button type="button" onClick={goHome}>Inicio</button><span>&gt;</span><span>Trabajo</span>
          </div>
          <div className="work-dashboard-head">
            <div>
              <span>Panel del trabajador</span>
              <h1>Altamira Mercado RP Entregas</h1>
              <p>{workState?.worker?.available ? "Estas disponible para recibir pedidos." : "Activa tu disponibilidad para comenzar."}</p>
            </div>
            <div className="work-dashboard-head__actions">
              <button type="button" onClick={() => runWorkAction({ action: "setAvailability", available: true })} disabled={workSubmitting || !workState?.worker || workState.worker.available}>Comenzar a trabajar</button>
              <button type="button" onClick={() => runWorkAction({ action: "setAvailability", available: false })} disabled={workSubmitting || !workState?.worker || !workState.worker.available}>Dejar de trabajar</button>
            </div>
          </div>
          {workError ? <p className="work-alert" role="alert">{workError}</p> : null}
          {!workState?.worker ? (
            <div className="account-empty">
              <h2>Todavia no estas aceptado</h2>
              <p>Primero tenes que enviar la postulacion y esperar la aprobacion de un administrador.</p>
              <button type="button" onClick={() => openPage("jobs")}>Ir a la postulacion</button>
            </div>
          ) : (
            <>
              <div className="work-stats">
                <article><span>Pedidos completados</span><strong>{workState.worker.completedCount}</strong></article>
                <article><span>Recompensas</span><strong>{formatPrice(workState.worker.totalRewards)}</strong></article>
                <article><span>Kilometros</span><strong>{workState.worker.totalKm}</strong></article>
                <article><span>Nivel</span><strong>{workState.worker.level}</strong><small>{workState.worker.xp} XP</small></article>
              </div>

              <div className="work-order-layout">
                <section className="work-card">
                  <div className="work-card__heading">
                    <span>{activeWorkOrder ? workOrderStatusLabel(activeWorkOrder.status) : offeredWorkOrder ? "Pedido recibido" : "Sin pedido activo"}</span>
                    {!activeWorkOrder && !offeredWorkOrder && workState.worker.available ? (
                      <button type="button" onClick={() => runWorkAction({ action: "generateOrder" })} disabled={workSubmitting}>Buscar pedido</button>
                    ) : null}
                  </div>
                  {activeWorkOrder || offeredWorkOrder ? (
                    <article className="work-order-card">
                      {(() => {
                        const order = activeWorkOrder ?? offeredWorkOrder;
                        if (!order) return null;
                        return (
                          <>
                            <span className={`work-order-kind work-order-kind--${order.kind}`}>{order.kind === "vehicle" ? "Servicio vehicular" : order.kind === "supermarket" ? "Supermercado" : "Producto general"}</span>
                            <h2>{order.product}</h2>
                            <p><strong>Producto:</strong> {order.product} x{order.quantity}</p>
                            <p><strong>Cliente:</strong> {order.clientName}</p>
                            <p><strong>Direccion de entrega:</strong> {order.address}, casa {order.house}</p>
                            <p><strong>Distancia:</strong> {order.distanceKm} km - <strong>ETA:</strong> {order.etaMinutes} min</p>
                            <p><strong>Recompensa:</strong> {formatPrice(order.reward)}</p>
                            {order.coordinationNote ? <p className="work-order-card__coordination">{order.coordinationNote}</p> : null}
                            <button type="button" onClick={() => runWorkAction({ action: "acceptOrder", orderId: order.id })} disabled={workSubmitting}>
                              {workOrderActionLabel(order.status)}
                            </button>
                          </>
                        );
                      })()}
                    </article>
                  ) : (
                    <p className="work-empty">No hay pedidos en curso. Cuando haya compras reales entre usuarios con envio pendiente, apareceran aca para el trabajador disponible.</p>
                  )}
                </section>

                <section className="work-card">
                  <div className="work-card__heading"><span>Historial de entregas</span></div>
                  {deliveredWorkOrders.length ? (
                    <div className="work-history">
                      {deliveredWorkOrders.map((order) => (
                        <article key={order.id}>
                          <strong>{order.product}</strong>
                          <span>{order.address} {order.house}</span>
                          <small>{formatPrice(order.reward)} - {order.distanceKm} km</small>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <p className="work-empty">Tus entregas completadas quedaran registradas aca.</p>
                  )}
                </section>
              </div>
            </>
          )}
        </section>
      ) : null}

      {view === "messages" ? (
        <MessagesView
          activeUser={activeUser}
          threads={accountThreads}
          listings={state.listings}
          users={state.users}
          onHome={goHome}
          onOpen={openThread}
        />
      ) : null}

      {view === "purchases" ? (
        <section className="purchases-page">
          <h1>Compras</h1>
          {purchases.length > 0 ? (
            <div className="purchase-list">
              {purchases.map((shipment) => {
                const listing = state.listings.find((candidate) => candidate.id === shipment.listingId);
                if (!listing) return null;
                return (
                  <article className="purchase-item" key={shipment.id}>
                    <div className="purchase-item__heading">
                      <ListingVisual visual={listing.visual} />
                      <div>
                        <span>{listing.condition === "Digital" ? "Entrega digital" : "Envío en curso"}</span>
                        <h2>{listing.title}</h2>
                        <p>{shipment.status}</p>
                        {shipment.couponDiscount ? (
                          <p className="purchase-item__coupon">
                            Cupón {shipment.couponCode}: ahorraste {formatPrice(shipment.couponDiscount)} · Pagaste {formatPrice(shipment.paidPrice ?? listing.price)}
                          </p>
                        ) : null}
                      </div>
                      <div className="purchase-item__actions">
                        <button type="button" onClick={() => openListing(listing)}>Ver compra</button>
                        <button type="button" onClick={() => openReviews(listing)}>Opinar</button>
                      </div>
                    </div>
                    {listing.condition === "Digital" ? (
                      <div className="digital-delivery">
                        <span>✓</span>
                        <div><strong>Tu acceso está disponible</strong><p>La confirmación fue enviada al chat de la compra.</p></div>
                      </div>
                    ) : (
                      <ShippingMap
                        shipment={shipment}
                        courierLocation={
                          shipment.courierRobloxUserId
                            ? courierLocations[shipment.courierRobloxUserId] ?? null
                            : null
                        }
                      />
                    )}
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="purchases-empty">
              <PurchasesEmptyIcon />
              <h2>¡Hacé tu primera compra!</h2>
              <p>Aquí podrás ver tus compras y hacer el seguimiento de tus envíos.</p>
              <button type="button" onClick={() => openOffers()}>Ver ofertas del día</button>
            </div>
          )}
        </section>
      ) : null}

      {locationModalOpen ? (
        <div className="modal-layer" role="dialog" aria-modal="true" aria-labelledby="location-title">
          <form
            className="modal-card location-modal"
            onSubmit={async (event) => {
              event.preventDefault();
              setLocationSaving(true);
              setLocationError("");
              const result = await actions.updateLocation(locationDraft);
              setLocationSaving(false);
              if (result.ok) {
                setLocationModalOpen(false);
                return;
              }
              setLocationError(result.error);
            }}
          >
            <div className="modal-card__header">
              <div>
                <span>Direccion de entrega</span>
                <h2 id="location-title">Cambiar ubicacion</h2>
              </div>
              <button type="button" aria-label="Cerrar" onClick={() => setLocationModalOpen(false)}>
                x
              </button>
            </div>
            <p className="location-modal__intro">
              Elegi la zona o escribi el numero de casa para calcular compras y envios.
            </p>
            <label>
              Numero o zona
              <input
                autoFocus
                value={locationDraft}
                placeholder="Ej: 7043, 9072 o Vivienda 1202"
                onChange={(event) => setLocationDraft(event.target.value)}
              />
            </label>
            <div className="location-modal__quick" aria-label="Ubicaciones rapidas">
              {["7043", "4055", "9072", "1202"].map((location) => (
                <button
                  key={location}
                  type="button"
                  onClick={() => {
                    setLocationDraft(location);
                    setLocationError("");
                  }}
                >
                  {location}
                </button>
              ))}
            </div>
            {locationError ? <p className="auth-modal__error" role="alert">{locationError}</p> : null}
            <button className="location-modal__submit" type="submit" disabled={locationSaving}>
              {locationSaving ? "Guardando..." : "Guardar ubicacion"}
            </button>
          </form>
        </div>
      ) : null}

      <footer className="site-footer">
        <div>
          <button type="button" onClick={() => openPage("jobs")}>Trabaja con nosotros</button>
          <span>Términos y condiciones</span>
          <span>Promociones</span>
          <span>Cómo cuidamos tu privacidad</span>
          <span>Ayuda</span>
        </div>
        <p>Demo privada inspirada en la experiencia de marketplace. No afiliada a Mercado Libre.</p>
      </footer>

      {chatOpen && selectedListing ? (
        <ChatDock
          activeUser={activeUser}
          listing={selectedListing}
          onClose={() => setChatOpen(false)}
          onSend={actions.sendMessage}
          onRead={actions.markThreadRead}
          thread={selectedThread}
          users={state.users}
        />
      ) : null}

      {publishOpen ? (
        <PublishModal onPublish={publishListing} onClose={() => setPublishOpen(false)} />
      ) : null}
    </main>
  );
}
