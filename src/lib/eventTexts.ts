import type { EventItem } from "./types";

/**
 * Textos por defecto de la página/modal del evento.
 * Todos se pueden sobrescribir desde el admin (Eventos → Textos de la página del evento).
 * Variables disponibles: {precio}, {evento}, {fecha}
 */
export const EVENT_TEXT_DEFAULTS = {
  headerLabel: "CLAP CLUB",
  ageRestriction:
    "Evento exclusivo para mayores de 18 años. Ingreso con DNI físico.",
  ticketInfoText:
    "Entradas desde {precio} por transferencia. Al autorizarse tu pago recibís un QR individual por cada entrada.",
  checkoutNote:
    "Pago por transferencia · El administrador autoriza y emite 1 QR por entrada",
  whatsappMessage:
    "¡Hola CLAP CLUB! Quiero hacer una consulta / comprar entradas para el evento *{evento}* ({fecha}).",
  whatsappLabel: "WhatsApp Organizador (Consultas & Entradas)",
  instagramLabel: "Instagram Oficial",
  tiktokLabel: "Red Social / Video",
} as const;

export type EventTextKey = keyof typeof EVENT_TEXT_DEFAULTS;

/**
 * Devuelve el texto configurado en el evento o el valor por defecto si nunca se configuró.
 * Si el admin lo dejó vacío a propósito devuelve "" (para ocultarlo),
 * salvo en los textos de botones, que siempre necesitan un texto.
 */
export function getEventText(event: EventItem, key: EventTextKey): string {
  const value = event[key];
  if (typeof value !== "string") return EVENT_TEXT_DEFAULTS[key];
  const isButtonLabel = key.endsWith("Label") && key !== "headerLabel";
  if (isButtonLabel && value.trim() === "") return EVENT_TEXT_DEFAULTS[key];
  if (key === "headerLabel" && /^(MAS30|MASTREINTA)$/i.test(value.trim())) {
    return "CLAP CLUB";
  }
  return value.replace(/MASTREINTA/gi, "CLAP CLUB").replace(/\bMAS30\b/gi, "CLAP CLUB");
}

export function getMinPrice(event: EventItem): number {
  const tiers = event.ticketTiers || [];
  if (tiers.length === 0) return 0;
  const generalTier = tiers.find((t) => /general/i.test(t.name || ""));
  if (generalTier) return generalTier.price;
  const prices = tiers.map((t) => t.price);
  return Math.min(...prices);
}

/** Reemplaza {evento} y {fecha} (y opcionalmente {precio}) en un texto. */
export function fillEventTemplate(
  text: string,
  event: EventItem,
  price?: string
): string {
  return text
    .replace(/\{evento\}/gi, event.title)
    .replace(/\{fecha\}/gi, event.dateLabel)
    .replace(/\{precio\}/gi, price ?? "{precio}");
}

/** Construye el link embebido de Google Maps del evento. */
export function buildMapEmbedUrl(query: string): string {
  return `https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed`;
}
