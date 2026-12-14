"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Check,
  Copy,
  ExternalLink,
  Info,
  Instagram,
  MapPin,
  MessageCircle,
  MessageSquare,
  QrCode,
  Send,
  Share2,
  X,
} from "lucide-react";
import {
  BankSettings,
  EventItem,
  InquiryItem,
  OrderAttendeeInput,
  VenueSpot,
} from "@/lib/types";
import { isMpAvailable, mpServiceFee } from "@/lib/types";
import {
  createInquiry,
  createTransferOrder,
  formatARS,
  getBankSettings,
  getInquiries,
  getOrders,
  saveOrders,
  INITIAL_SETTINGS,
  trackVisit,
} from "@/lib/store";
import BreshPosterArt from "./BreshPosterArt";
import EventPriceText from "./EventPriceText";
import VenueMapViewer from "./VenueMapViewer";
import { fillEventTemplate, getEventText } from "@/lib/eventTexts";

interface BreshEventModalProps {
  event: EventItem | null;
  onClose: () => void;
}

export default function BreshEventModal({
  event,
  onClose,
}: BreshEventModalProps) {
  const router = useRouter();
  const [bank, setBank] = useState<BankSettings>(INITIAL_SETTINGS);
  const [questions, setQuestions] = useState<InquiryItem[]>([]);
  const [showCheckout, setShowCheckout] = useState(false);

  // Estado Reserva por Transferencia
  const [selectedSpot, setSelectedSpot] = useState<VenueSpot | null>(null);
  const [selectedTierId, setSelectedTierId] = useState<string>("");
  const [quantity, setQuantity] = useState<number>(2);
  const [buyerName, setBuyerName] = useState("");
  const [buyerDni, setBuyerDni] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [transferSender, setTransferSender] = useState("");
  const [transferReference, setTransferReference] = useState("");
  const [attendees, setAttendees] = useState<OrderAttendeeInput[]>([
    { name: "", dni: "" },
    { name: "", dni: "" },
  ]);
  const [copiedAlias, setCopiedAlias] = useState(false);
  const [sharedCopied, setSharedCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState("");
  const [createdOrderCode, setCreatedOrderCode] = useState<string | null>(null);
  // Estado Pregunta Rápida
  const [qName, setQName] = useState("");
  const [qEmail, setQEmail] = useState("");
  const [qMessage, setQMessage] = useState("");
  const [qSent, setQSent] = useState(false);

  useEffect(() => {
    if (!event) return;
    trackVisit("event_modal", event.id);
    setSelectedTierId(event.ticketTiers[0]?.id || "");
    setSelectedSpot(null);
    setShowCheckout(false);
    setCreatedOrderCode(null);
    setBank(getBankSettings());
    const allInq = getInquiries();
    setQuestions(
      allInq.filter(
        (i) =>
          (i.eventId === event.id || i.eventId === "ALL" || !i.eventId) &&
          i.isPublic &&
          Boolean(i.reply)
      )
    );
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "auto";
    };
  }, [event]);

  useEffect(() => {
    if (selectedSpot) {
      const total = selectedSpot.capacity;
      setAttendees((prev) =>
        Array.from({ length: total }, (_, idx) => {
          if (idx === 0) {
            return {
              name: prev[0]?.name || buyerName,
              dni: prev[0]?.dni || buyerDni,
            };
          }
          return prev[idx] || { name: "", dni: "" };
        })
      );
      return;
    }

    const tier =
      event?.ticketTiers.find((t) => t.id === selectedTierId) ||
      event?.ticketTiers[0];
    const perUnit = Math.max(1, Number(tier?.qrCount) || 1);
    const total = quantity * perUnit;
    setAttendees((prev) =>
      Array.from({ length: total }, (_, idx) => {
        if (idx === 0) {
          return {
            name: prev[0]?.name || buyerName,
            dni: prev[0]?.dni || buyerDni,
          };
        }
        return prev[idx] || { name: "", dni: "" };
      })
    );
  }, [quantity, selectedTierId, selectedSpot, event, buyerName, buyerDni]);

  if (!event) return null;

  const selectedTier =
    event.ticketTiers.find((t) => t.id === selectedTierId) ||
    event.ticketTiers[0];
  const qrCountPerUnit = selectedSpot
    ? selectedSpot.capacity
    : Math.max(1, Number(selectedTier?.qrCount) || 1);
  const totalQRs = selectedSpot ? selectedSpot.capacity : quantity * qrCountPerUnit;
  const totalAmount = selectedSpot
    ? selectedSpot.price
    : (selectedTier?.price || 0) * quantity;
  const mpAvailable = isMpAvailable(event);
  const mpFee = mpServiceFee(totalAmount, event.serviceFeePercent);
  const mpTotal = totalAmount + mpFee;

  const buildWhatsappOrderText = (orderCode?: string) =>
    [
      `¡Hola! Quiero comprar / enviar el comprobante de mis entradas para *${event.title}* (${event.dateLabel}).`,
      orderCode ? `📋 *N° de Orden:* *#${orderCode}*` : "",
      ``,
      `🎟 *Detalle de la compra:*`,
      selectedSpot
        ? `• Reserva de Mesa / Sector: *${selectedSpot.name}* (${selectedSpot.sectorName || "Pista"})\n• Accesos Incluidos: *${selectedSpot.capacity} QRs individuales*\n${selectedSpot.perks ? `• Beneficios: ${selectedSpot.perks}\n` : ""}• Total: *${formatARS(selectedSpot.price)}*`
        : `• Entrada: ${quantity}x ${selectedTier?.name || "Entrada General"}\n• Cantidad de Entradas / QRs: *${totalQRs} QR${totalQRs > 1 ? "s" : ""}*\n• Total: *${formatARS(totalAmount)}*`,
      ``,
      `👤 *Datos del cliente:*`,
      `• Nombre: ${buyerName.trim() || "-"}`,
      `• WhatsApp: ${buyerPhone.trim() || "-"}`,
      `• Email: ${buyerEmail.trim() || "-"}`,
      ...(attendees.some((a) => a.name.trim())
        ? [
            `• Invitados: ${attendees
              .map((a, i) =>
                a.name.trim() ? `QR #${i + 1}: ${a.name.trim()}` : null
              )
              .filter(Boolean)
              .join(" | ")}`,
          ]
        : []),
      ...(orderCode
        ? [
            ``,
            `🔗 *Ver estado de mi entrada:* ${typeof window !== "undefined" ? window.location.origin : ""}/mi-entrada/${encodeURIComponent(orderCode)}`,
          ]
        : []),
    ]
      .filter((line, idx, arr) => !(line === "" && arr[idx - 1] === ""))
      .join("\n");

  const organizerWhatsappHref = `https://wa.me/${(
    event.organizerWhatsapp || bank.whatsappSupport
  ).replace(/[^0-9]/g, "")}?text=${encodeURIComponent(buildWhatsappOrderText(createdOrderCode || undefined))}`;

  const handleMercadoPago = async () => {
    if (!event) return;
    setPayError("");
    if (!buyerName.trim() || !buyerPhone.trim() || !/^\S+@\S+\.\S+$/.test(buyerEmail)) {
      setPayError("Completá tu nombre, WhatsApp y un email válido.");
      return;
    }
    setPaying(true);
    try {
      const res = await fetch("/api/mp/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: event.id,
          tierId: selectedSpot ? undefined : (selectedTier?.id || event.ticketTiers[0]?.id),
          spotId: selectedSpot?.id,
          quantity: selectedSpot ? 1 : quantity,
          buyerName: buyerName.trim(),
          buyerEmail: buyerEmail.trim().toLowerCase(),
          buyerPhone: buyerPhone.trim(),
          attendees,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.initPoint) {
        throw new Error(data.error || "No pudimos iniciar el pago.");
      }
      window.location.href = data.initPoint;
    } catch (err) {
      setPayError(err instanceof Error ? err.message : "Error al iniciar el pago.");
      setPaying(false);
    }
  };

  const handleOrderSubmit = async (e?: React.FormEvent | React.MouseEvent) => {
    if (e) e.preventDefault();
    if (!event) return;
    setPayError("");
    if (!buyerName.trim() || !buyerPhone.trim() || !/^\S+@\S+\.\S+$/.test(buyerEmail)) {
      setPayError("Completá tu nombre, WhatsApp y un email válido antes de continuar.");
      return;
    }
    setSubmitting(true);
    trackVisit("whatsapp_click", event.id);
    const waNumber = (event.organizerWhatsapp || bank.whatsappSupport).replace(/[^0-9]/g, "");

    try {
      const res = await fetch("/api/orders/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: event.id,
          tierId: selectedSpot ? undefined : (selectedTier?.id || event.ticketTiers[0]?.id),
          spotId: selectedSpot?.id,
          quantity: selectedSpot ? 1 : quantity,
          buyerName: buyerName.trim(),
          buyerEmail: buyerEmail.trim().toLowerCase(),
          buyerPhone: buyerPhone.trim(),
          buyerDni: buyerDni.trim(),
          attendees,
          notes: selectedSpot ? `[Mesa / Sector: ${selectedSpot.name}]` : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok || !data.orderCode) {
        throw new Error(data.error || "No se pudo registrar la reserva en el sistema.");
      }

      const orderCode = data.orderCode;
      setCreatedOrderCode(orderCode);
      if (data.order) {
        saveOrders([data.order, ...getOrders()]);
      }

      const text = buildWhatsappOrderText(orderCode);
      const href = `https://wa.me/${waNumber}?text=${encodeURIComponent(text)}`;
      window.open(href, "_blank", "noopener,noreferrer");
    } catch (err) {
      console.error(err);
      setPayError(
        err instanceof Error
          ? err.message
          : "No se pudo registrar la reserva en el sistema. Verificá los datos e intentá nuevamente."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuestionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qName.trim() || !qMessage.trim()) return;
    await createInquiry({
      type: "PREGUNTA_EVENTO",
      eventId: event.id,
      eventTitle: event.title,
      name: qName,
      email: qEmail,
      phone: "",
      message: qMessage,
    });
    setQSent(true);
    setQName("");
    setQEmail("");
    setQMessage("");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto overflow-x-hidden text-white animate-in fade-in duration-300">
      {/* Backdrop Blur idéntico a Bresh */}
      <div
        className="fixed inset-0 bg-gray-400/10 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Hoja Modal Deslizante */}
      <div className="relative w-full mt-[10px] lg:mt-[60px] z-10 bg-dark-background rounded-t-2xl overflow-hidden shadow-2xl border-t border-white/10">
        <div className="relative rounded-b-2xl overflow-hidden">
          {/* Mitad Izquierda Metálica Oscura en Desktop */}
          <div className="bg-gradient-to-b from-[#232730] via-[#191c23] to-[#121419] border-r border-white/10 absolute w-1/2 h-full hidden lg:block" />

          <div className="container grid lg:grid-cols-2 overflow-hidden rounded-b-2xl relative z-10">
            {/* COLUMNA IZQUIERDA */}
            <div className="py-6 md:py-10 lg:pr-10 flex flex-col min-w-0 relative">
              <div className="bg-gradient-to-b from-[#232730] to-[#14171c] absolute top-0 -left-8 -right-8 h-full lg:hidden -z-10" />

              {/* Botón Cerrar en Móvil */}
              <div className="flex justify-end mb-4 lg:hidden z-20">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex items-center gap-1 text-sm cursor-pointer"
                >
                  Volver
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="relative z-10">
                <div className="mb-8">
                  {getEventText(event, "headerLabel") && (
                    <h1 className="text-4xl md:text-5xl font-medium mt-4 mb-2 tracking-tight">
                      {getEventText(event, "headerLabel")}
                    </h1>
                  )}
                  <h2 className="text-3xl md:text-5xl font-medium mb-2 leading-tight">
                    {event.title}
                  </h2>
                </div>

                <div className="flex-grow flex items-center">
                  <div className="w-full">
                    {/* Póster horizontal (aspect-video max-w-md rounded-md) */}
                    <div className="mb-6 aspect-video max-w-md mx-auto lg:mx-0 rounded-md w-full overflow-hidden shadow-lg">
                      <BreshPosterArt event={event} variant="wide" />
                    </div>

                    {/* Bloque Fecha 40px */}
                    <div className="mb-6">
                      <div className="text-sm text-white/60 mb-1">Fecha</div>
                      <div className="text-[40px] font-medium leading-none">
                        {event.shortDate}
                      </div>
                      <div className="text-sm text-white/80 mt-1">
                        {event.dateLabel} · {event.time}
                      </div>
                    </div>

                    {/* Botones Rápidos: Compartir Evento + WhatsApp Organizador + Redes Sociales */}
                    <div className="mb-8 space-y-2.5 max-w-md">
                      <div className="flex flex-wrap gap-2">
                        <a
                          href={`https://wa.me/${(
                            event.organizerWhatsapp || bank.whatsappSupport
                          ).replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
                            fillEventTemplate(
                              getEventText(event, "whatsappMessage"),
                              event
                            )
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() => trackVisit("whatsapp_click", event.id)}
                          className="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[#090a0c] hover:bg-[#161920] text-white text-xs font-medium border border-white/15 transition-colors"
                        >
                          <MessageCircle className="w-4 h-4 text-[#dde2ea]" />
                          {getEventText(event, "whatsappLabel")}
                        </a>

                        <button
                          type="button"
                          onClick={async () => {
                            const shareUrl = `${window.location.origin}/eventos/${event.slug}`;
                            if (navigator.share) {
                              try {
                                await navigator.share({
                                  title: `CLAP CLUB · ${event.title}`,
                                  text: `${event.title} (${event.dateLabel}) en CLAP CLUB`,
                                  url: shareUrl,
                                });
                                return;
                              } catch {
                                // fallback copy
                              }
                            }
                            navigator.clipboard.writeText(shareUrl);
                            setSharedCopied(true);
                            setTimeout(() => setSharedCopied(false), 2500);
                          }}
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-md bg-white/15 hover:bg-white/25 text-white text-xs font-medium cursor-pointer transition-colors"
                        >
                          <Share2 className="w-4 h-4" />
                          {sharedCopied ? "¡Link copiado!" : "Compartir Evento"}
                        </button>
                      </div>

                      {/* Links a Redes Sociales del Evento */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <a
                          href={
                            event.instagramUrl ||
                            "https://instagram.com/clapclub.eventos"
                          }
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-black/30 hover:bg-black/45 text-white text-xs transition-colors"
                        >
                          <Instagram className="w-3.5 h-3.5 text-[#dde2ea]" />
                          {getEventText(event, "instagramLabel")}
                        </a>
                        {event.tiktokUrl && (
                          <a
                            href={event.tiktokUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-black/30 hover:bg-black/45 text-white text-xs transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5 text-[#dde2ea]" />
                            {getEventText(event, "tiktokLabel")}
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Botón CTA en móvil */}
                    <div className="mt-auto flex gap-2 p-2 rounded-md bg-dark-background lg:hidden mb-6">
                      <button
                        type="button"
                        onClick={() => setShowCheckout(!showCheckout)}
                        className="text-center flex-grow bg-[#dde2ea] text-[#090a0c] font-medium py-3 rounded-md cursor-pointer"
                      >
                        {showCheckout
                          ? "Ver Información y Mapa"
                          : "Comprar Entradas (Transferencia / QR)"}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* COLUMNA DERECHA (Fondo #121212) */}
            <div className="md:pl-10 py-6 md:py-10 flex flex-col min-w-0">
              {/* Botón Volver X en Desktop */}
              <div className="hidden lg:flex justify-end mb-8">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex items-center gap-1 text-sm hover:opacity-80 cursor-pointer"
                >
                  Volver
                  <X className="w-6 h-6" />
                </button>
              </div>

              {/* Botón Principal Platino en Desktop */}
              <div className="mb-8 lg:flex items-center gap-3 hidden">
                <button
                  type="button"
                  onClick={() => setShowCheckout(!showCheckout)}
                  className="text-center flex-grow text-xl hover:brightness-95 transition-all cursor-pointer bg-gradient-to-r from-[#f1f4f8] via-[#dde2ea] to-[#c4ccd8] text-[#090a0c] font-medium py-3 rounded-md"
                >
                  {showCheckout
                    ? "← Volver a Información del Evento"
                    : "Comprar Entradas"}
                </button>
                <Link
                  href={`/eventos/${event.slug}`}
                  onClick={onClose}
                  className="px-4 py-3.5 rounded-md bg-[#131519] hover:bg-[#1e2229] text-white/80 text-sm font-medium border border-[#2c313a]"
                >
                  Página completa
                </Link>
              </div>

              {showCheckout ? (
                /* FLUJO DE COMPRA POR TRANSFERENCIA + GENERACIÓN DE QR */
                <div className="space-y-5 bg-[#131519] p-6 rounded-lg border border-[#2c313a]">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <div>
                      <h3 className="text-xl font-medium text-white">
                        Reservar Entradas con QR
                      </h3>
                      {getEventText(event, "checkoutNote") && (
                        <p className="text-xs text-white/60">
                          {getEventText(event, "checkoutNote")}
                        </p>
                      )}
                    </div>
                    <QrCode className="w-6 h-6 text-[#dde2ea]" />
                  </div>

                  {/* PLANO DEL LUGAR, MESAS Y SECTORES (SI ESTÁ HABILITADO) */}
                  {event.venueMap?.enabled && (event.venueMap.spots?.length || 0) > 0 && (
                    <div className="pb-4 border-b border-white/10">
                      <VenueMapViewer
                        event={event}
                        selectedSpotId={selectedSpot?.id}
                        onSelectSpot={(spot) => {
                          setSelectedSpot(spot);
                        }}
                      />
                    </div>
                  )}

                  {/* LUGAR O MESA SELECCIONADA EN EL PLANO */}
                  {selectedSpot ? (
                    <div className="p-4 rounded-xl bg-[#191d24] border-2 border-[#9aa3b2] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xl">
                      <div className="space-y-1">
                        <span className="text-[11px] uppercase tracking-wider text-[#dde2ea] font-bold block">
                          📍 Lugar Seleccionado en el Plano
                        </span>
                        <h4 className="text-sm font-extrabold text-white">
                          {selectedSpot.name} {selectedSpot.sectorName ? `· ${selectedSpot.sectorName}` : ""}
                        </h4>
                        <p className="text-xs text-[#b0b7c2]">
                          Incluye <strong>{selectedSpot.capacity} accesos QR individuales</strong> · Total: <strong className="text-[#dde2ea] font-mono">{formatARS(selectedSpot.price)}</strong>
                        </p>
                        {selectedSpot.perks && (
                          <p className="text-xs text-amber-300 font-medium pt-0.5">
                            ✨ {selectedSpot.perks}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedSpot(null)}
                        className="self-start sm:self-center px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#22262e] hover:bg-[#2d323d] text-[#dde2ea] border border-[#dde2ea]/30 transition-colors cursor-pointer"
                      >
                        ✕ Cambiar a Entrada General
                      </button>
                    </div>
                  ) : (
                    <>
                      {/* Selección de Tanda */}
                      <div className="space-y-2">
                        <label className="text-xs text-white/60 uppercase">
                          1. Selecciona tu entrada general
                        </label>
                        <div className="space-y-2">
                          {event.ticketTiers.map((tier) => {
                            const active = tier.id === selectedTier?.id;
                            return (
                              <div
                                key={tier.id}
                                onClick={() => setSelectedTierId(tier.id)}
                                className={`p-3.5 rounded-md cursor-pointer transition-colors flex items-center justify-between ${
                                  active
                                    ? "bg-[#22262e] border border-[#dde2ea]"
                                    : "bg-[#090a0c] border border-[#242830] hover:bg-[#171a20]"
                                }`}
                              >
                                <div>
                                  <p className="font-medium text-sm text-white">
                                    {tier.name}
                                  </p>
                                  <p className="text-xs text-white/60">
                                    {tier.description}
                                  </p>
                                </div>
                                <span className="text-base font-semibold text-[#dde2ea] ml-3 shrink-0">
                                  {formatARS(tier.price)}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Cantidad */}
                      <div className="flex items-center justify-between bg-[#090a0c] p-3.5 rounded-md border border-[#242830]">
                        <div>
                          <span className="text-sm font-medium block">
                            Cantidad de Entradas
                          </span>
                          <span className="text-xs text-white/60">
                            {qrCountPerUnit > 1
                              ? `Cada unidad incluye ${qrCountPerUnit} QRs (Total: ${totalQRs} códigos QR)`
                              : "Se genera 1 código QR individual por cada entrada"}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setQuantity(Math.max(1, quantity - 1))}
                            className="w-8 h-8 rounded bg-[#1e2229] text-white font-medium cursor-pointer"
                          >
                            -
                          </button>
                          <span className="font-semibold text-lg w-6 text-center">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => setQuantity(Math.min(10, quantity + 1))}
                            className="w-8 h-8 rounded bg-[#1e2229] text-white font-medium cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </>
                  )}

                  {/* Datos de Transferencia */}
                  <div className="p-4 rounded-md bg-[#090a0c] border border-[#2c313a] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-white/60 uppercase">
                        Transferir Total a CLAP CLUB:
                      </span>
                      <span className="text-lg font-semibold text-[#dde2ea]">
                        {formatARS(totalAmount)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <div>
                        <span className="text-[11px] text-white/50 block">
                          Alias Oficial
                        </span>
                        <span className="font-mono text-sm text-white">
                          {bank.alias}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(bank.alias);
                          setCopiedAlias(true);
                          setTimeout(() => setCopiedAlias(false), 2000);
                        }}
                        className="px-3 py-1.5 rounded-[3px] bg-[#353535] text-white text-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedAlias ? (
                          <>
                            <Check className="w-3.5 h-3.5" /> Copiado
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" /> Copiar Alias
                          </>
                        )}
                      </button>
                    </div>
                    <p className="text-[11px] text-white/50">
                      CBU: {bank.cbu} · {bank.accountHolder}
                    </p>
                  </div>

                  {/* Formulario Comprador */}
                  <form onSubmit={handleOrderSubmit} className="space-y-3">
                    <input
                      type="text"
                      required
                      value={buyerName}
                      onChange={(e) => setBuyerName(e.target.value)}
                      placeholder="Tu Nombre y Apellido *"
                      className="w-full px-3 py-2.5 rounded-md bg-[#121212] border border-[#353535] text-sm text-white placeholder:text-white/40"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        required
                        value={buyerPhone}
                        onChange={(e) => setBuyerPhone(e.target.value)}
                        placeholder="Tu WhatsApp *"
                        className="px-3 py-2.5 rounded-md bg-[#121212] border border-[#353535] text-sm text-white placeholder:text-white/40"
                      />
                      <input
                        type="email"
                        required
                        value={buyerEmail}
                        onChange={(e) => setBuyerEmail(e.target.value)}
                        placeholder="Tu Email *"
                        className="px-3 py-2.5 rounded-md bg-[#121212] border border-[#353535] text-sm text-white placeholder:text-white/40"
                      />
                    </div>

                    {mpAvailable && (
                      <>
                        <button
                          type="button"
                          onClick={handleMercadoPago}
                          disabled={paying}
                          className="w-full py-3.5 px-4 rounded-[3px] bg-[#009ee3] hover:brightness-90 disabled:opacity-60 text-white font-medium text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
                        >
                          {paying
                            ? "Redirigiendo a Mercado Pago..."
                            : `Pagar ${formatARS(mpTotal)} con Mercado Pago`}
                        </button>
                        {mpFee > 0 ? (
                          <p className="text-[11px] text-white/60 text-center">
                            Incluye el valor de las entradas más el service charge.
                          </p>
                        ) : (
                          <p className="text-[11px] text-white/60 text-center">
                            Incluye el valor de las entradas.
                          </p>
                        )}
                        <p className="text-[11px] text-white/50 text-center">
                          Pago seguro con Mercado Pago. Recibís tus QR por email al acreditarse.
                        </p>
                      </>
                    )}

                    {payError && (
                      <div className="p-3 rounded-md bg-red-950/60 border border-red-800/60 text-xs text-red-200 text-center">
                        {payError}
                      </div>
                    )}

                    {createdOrderCode && (
                      <div className="p-4 rounded-md bg-[#181818] border border-emerald-500/50 text-center space-y-2">
                        <p className="text-sm font-semibold text-emerald-400">
                          ✓ ¡Orden #{createdOrderCode} registrada correctamente en el sistema!
                        </p>
                        <p className="text-xs text-white/70">
                          Tus datos ya están guardados en el sistema del organizador. Si no se abrió WhatsApp automáticamente, hacé clic en el botón de abajo:
                        </p>
                        <div className="pt-1 flex flex-wrap justify-center gap-2">
                          <a
                            href={`https://wa.me/${(event.organizerWhatsapp || bank.whatsappSupport).replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
                              buildWhatsappOrderText(createdOrderCode)
                            )}`}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            Abrir WhatsApp para enviar comprobante
                          </a>
                          <Link
                            href={`/mi-entrada/${encodeURIComponent(createdOrderCode)}`}
                            className="inline-block text-xs text-[#dde2ea] underline hover:text-white self-center"
                          >
                            Ver estado de mi entrada (#{createdOrderCode})
                          </Link>
                        </div>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-3.5 px-4 rounded-[3px] bg-[#dde2ea] hover:brightness-90 text-[#090a0c] font-medium text-sm flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
                    >
                      <MessageCircle className="w-4 h-4 text-[#090a0c]" />
                      {submitting
                        ? "Registrando orden..."
                        : "Contactar al WhatsApp del Organizador (Enviar Datos y Comprobante)"}
                    </button>
                  </form>
                </div>
              ) : (
                /* VISTA INFORMACIÓN + UBICACIÓN + MAPA EXACTA A BRESH */
                <>
                  <div className="mb-10">
                    <h3 className="text-2xl font-normal mb-6">Información</h3>
                    <div className="flex flex-col gap-4 mb-4">
                      {event.ageRestriction?.trim() && (
                        <div className="flex items-start gap-4">
                          <div className="mt-1">
                            <Info className="w-[18px] h-[18px] text-white/60" />
                          </div>
                          <div>
                            <p className="text-white/60 text-sm leading-relaxed whitespace-pre-line">
                              {event.ageRestriction}
                            </p>
                          </div>
                        </div>
                      )}
                      {event.description?.trim() && (
                        <div className="flex items-start gap-4">
                          <div className="mt-1">
                            <Info className="w-[18px] h-[18px] text-white/60" />
                          </div>
                          <div>
                            <p className="text-white/60 text-sm leading-relaxed whitespace-pre-line">
                              {event.description}
                            </p>
                          </div>
                        </div>
                      )}
                      {getEventText(event, "ticketInfoText").trim() && (
                        <div className="flex items-start gap-4">
                          <div className="mt-1">
                            <QrCode className="w-[18px] h-[18px] text-white/60" />
                          </div>
                          <div>
                            <p className="text-white/60 text-sm leading-relaxed whitespace-pre-line">
                              <EventPriceText
                                event={event}
                                text={getEventText(event, "ticketInfoText")}
                              />
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Ubicación + Iframe Mapa igual a Bresh */}
                  <div className="mb-8">
                    <h3 className="text-2xl font-normal mb-6">Ubicación</h3>
                    <div className="flex items-start gap-4 mb-6">
                      <div className="mt-1">
                        <MapPin className="w-[18px] h-[18px] text-white/60" />
                      </div>
                      <div>
                        <p className="text-white/60 text-sm">
                          {[event.venueAddress, event.venueCity]
                            .filter((s) => s && s.trim())
                            .join(", ")}
                        </p>
                      </div>
                    </div>

                    <div className="mb-6">
                      <div className="rounded-t-lg bg-[#131519] border border-white/10 border-b-0 flex items-center gap-3 p-3">
                        <div className="h-9 px-2.5 py-1 rounded bg-[#0a0b0d] border border-white/15 flex items-center justify-center overflow-hidden shrink-0">
                          <img
                            src="/logo-clap-club.png"
                            alt="CLAP CLUB"
                            className="h-full w-auto object-contain"
                          />
                        </div>
                        <span className="font-medium text-sm">
                          {event.venueName}
                        </span>
                      </div>
                      <div className="rounded-b-lg overflow-hidden h-60 bg-[#131519]">
                        <iframe
                          src={
                            event.mapEmbedUrl ||
                            "https://www.google.com/maps?q=Palermo+Buenos+Aires&output=embed"
                          }
                          width="100%"
                          height="100%"
                          style={{ border: 0 }}
                          allowFullScreen
                          loading="lazy"
                          referrerPolicy="no-referrer-when-downgrade"
                          className="w-full h-full"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Preguntas rápidas del evento */}
                  <div className="pt-4 border-t border-white/10 space-y-3">
                    <h4 className="text-base font-medium flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-[#dde2ea]" />
                      Preguntas sobre esta fecha
                    </h4>
                    {questions.map((q) => (
                      <div
                        key={q.id}
                        className="p-3 rounded-md bg-[#131519] text-xs space-y-1"
                      >
                        <p className="text-white/90">
                          <strong>{q.name}:</strong> {q.message}
                        </p>
                        <p className="text-[#dde2ea]">
                          <strong>CLAP CLUB:</strong> {q.reply}
                        </p>
                      </div>
                    ))}

                    {qSent ? (
                      <p className="text-xs text-[#dde2ea]">
                        ✓ Tu pregunta fue enviada al administrador.
                      </p>
                    ) : (
                      <form
                        onSubmit={handleQuestionSubmit}
                        className="flex flex-col sm:flex-row gap-2"
                      >
                        <input
                          type="text"
                          required
                          value={qName}
                          onChange={(e) => setQName(e.target.value)}
                          placeholder="Nombre"
                          className="sm:w-32 px-3 py-2 rounded-md bg-[#1c1c1c] text-xs text-white placeholder:text-white/40"
                        />
                        <input
                          type="text"
                          required
                          value={qMessage}
                          onChange={(e) => setQMessage(e.target.value)}
                          placeholder="¿Tenés alguna duda sobre esta fiesta?"
                          className="flex-1 px-3 py-2 rounded-md bg-[#1c1c1c] text-xs text-white placeholder:text-white/40"
                        />
                        <button
                          type="submit"
                          className="px-4 py-2 rounded-[3px] bg-white text-black text-xs font-medium cursor-pointer flex items-center justify-center gap-1"
                        >
                          <Send className="w-3 h-3" /> Enviar
                        </button>
                      </form>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
