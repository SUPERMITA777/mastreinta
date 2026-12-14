"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  Info,
  Instagram,
  MapPin,
  MessageCircle,
  MessageSquare,
  QrCode,
  Send,
  Share2,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import {
  createInquiry,
  formatARS,
  getBankSettings,
  getEventBySlug,
  getInquiries,
  getOrders,
  saveOrders,
  INITIAL_SETTINGS,
  trackVisit,
} from "@/lib/store";
import {
  BankSettings,
  EventItem,
  InquiryItem,
  OrderAttendeeInput,
  VenueSpot,
} from "@/lib/types";
import { isMpAvailable, mpServiceFee } from "@/lib/types";
import BreshPosterArt from "@/components/BreshPosterArt";
import EventPriceText from "@/components/EventPriceText";
import VenueMapViewer from "@/components/VenueMapViewer";
import { fillEventTemplate, getEventText } from "@/lib/eventTexts";

export default function EventDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const slug = params?.slug || "";

  const [event, setEvent] = useState<EventItem | undefined>(undefined);
  const [bank, setBank] = useState<BankSettings>(INITIAL_SETTINGS);
  const [questions, setQuestions] = useState<InquiryItem[]>([]);

  // Estado Reserva / Compra por Transferencia
  const [selectedSpot, setSelectedSpot] = useState<VenueSpot | null>(null);
  const [selectedTierId, setSelectedTierId] = useState<string>("");
  const [quantity, setQuantity] = useState<number>(2);
  const [buyerName, setBuyerName] = useState("");
  const [buyerDni, setBuyerDni] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [transferSender, setTransferSender] = useState("");
  const [transferReference, setTransferReference] = useState("");
  const [notes, setNotes] = useState("");
  const [attendees, setAttendees] = useState<OrderAttendeeInput[]>([
    { name: "", dni: "" },
    { name: "", dni: "" },
  ]);
  const [copiedAlias, setCopiedAlias] = useState(false);
  const [copiedCbu, setCopiedCbu] = useState(false);
  const [sharedCopied, setSharedCopied] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"mercadopago" | "transfer">("mercadopago");
  const [payingMp, setPayingMp] = useState(false);
  const [mpError, setMpError] = useState<string | null>(null);
  const [createdOrderCode, setCreatedOrderCode] = useState<string | null>(null);
  const [transferError, setTransferError] = useState<string | null>(null);

  // Preguntas sobre el Evento
  const [qName, setQName] = useState("");
  const [qEmail, setQEmail] = useState("");
  const [qPhone, setQPhone] = useState("");
  const [qMessage, setQMessage] = useState("");
  const [qSent, setQSent] = useState(false);

  useEffect(() => {
    const load = () => {
      const found = getEventBySlug(slug);
      setEvent(found);
      if (found && !selectedTierId && found.ticketTiers.length > 0) {
        setSelectedTierId(found.ticketTiers[0].id);
      }
      setBank(getBankSettings());
      if (found) {
        if (isMpAvailable(found)) {
          setPaymentMethod("mercadopago");
        } else {
          setPaymentMethod("transfer");
        }
        const allInq = getInquiries();
        setQuestions(
          allInq.filter(
            (i) =>
              (i.eventId === found.id || i.eventId === "ALL" || !i.eventId) &&
              i.isPublic &&
              Boolean(i.reply)
          )
        );
      }
    };
    load();
    const initialFound = getEventBySlug(slug);
    if (initialFound) {
      trackVisit("event_page", initialFound.id);
    }
    window.addEventListener("mas30-store-updated", load);
    return () => window.removeEventListener("mas30-store-updated", load);
  }, [slug, selectedTierId]);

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

  if (!event) {
    return (
      <div className="container py-24 text-center space-y-4">
        <h1 className="text-3xl font-medium text-white">Evento no encontrado</h1>
        <Link
          href="/"
          className="inline-block px-6 py-3 rounded-[3px] bg-soft-pink text-[#1c1c1c] font-medium text-sm"
        >
          Volver a Eventos
        </Link>
      </div>
    );
  }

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
  const mpAvailable = event ? isMpAvailable(event) : false;
  const mpFee = mpServiceFee(totalAmount, event?.serviceFeePercent);
  const mpTotal = totalAmount + mpFee;

  const handleAttendeeChange = (
    idx: number,
    field: "name" | "dni",
    val: string
  ) => {
    setAttendees((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: val } : item))
    );
  };

  const whatsappOrderText = [
    `¡Hola! Quiero comprar / enviar el comprobante de mis entradas para *${event.title}* (${event.dateLabel}).`,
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
    ...(notes.trim() ? [`• Nota: ${notes.trim()}`] : []),
  ].join("\n");

  const buildWhatsappOrderText = (orderCode?: string) =>
    [
      `¡Hola! Quiero enviar el comprobante de pago de mis entradas para *${event.title}* (${event.dateLabel}).`,
      orderCode ? `📋 *N° de Orden:* *#${orderCode}*` : "",
      ``,
      `🎟 *Detalle de la compra:*`,
      selectedSpot
        ? `• Reserva de Mesa / Sector: *${selectedSpot.name}* (${selectedSpot.sectorName || "Pista"})\n• Accesos Incluidos: *${selectedSpot.capacity} QRs individuales*\n${selectedSpot.perks ? `• Beneficios: ${selectedSpot.perks}\n` : ""}• Total: *${formatARS(selectedSpot.price)}*`
        : `• Entrada: ${quantity}x ${selectedTier.name}\n• Cantidad de Entradas / QRs: *${totalQRs} QR${totalQRs > 1 ? "s" : ""}*\n• Total: *${formatARS(totalAmount)}*`,
      ``,
      `👤 *Mis Datos:*`,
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
      ...(notes.trim() ? [`• Nota: ${notes.trim()}`] : []),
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

  const handleMercadoPagoCheckout = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setMpError(null);
    setTransferError(null);
    if (!buyerName.trim()) {
      setMpError("Por favor completá tu Nombre y Apellido.");
      return;
    }
    if (!buyerPhone.trim()) {
      setMpError("Por favor completá tu número de WhatsApp.");
      return;
    }
    if (!buyerEmail.trim() || !/^\S+@\S+\.\S+$/.test(buyerEmail.trim())) {
      setMpError("Por favor ingresá un Email válido para enviarte las entradas y el código QR.");
      return;
    }

    setPayingMp(true);
    try {
      const res = await fetch("/api/mp/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: event.id,
          tierId: selectedSpot ? undefined : (selectedTier?.id || event.ticketTiers[0]?.id),
          spotId: selectedSpot ? selectedSpot.id : undefined,
          quantity: selectedSpot ? 1 : quantity,
          buyerName: buyerName.trim(),
          buyerEmail: buyerEmail.trim().toLowerCase(),
          buyerPhone: buyerPhone.trim(),
          attendees,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok || !data.initPoint) {
        throw new Error(data.error || "No se pudo iniciar el pago con Mercado Pago.");
      }

      // Redirigir al Checkout de Mercado Pago
      window.location.href = data.initPoint;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error iniciando el pago";
      setMpError(msg);
      setPayingMp(false);
    }
  };

  const handleTransferSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setTransferError(null);
    setMpError(null);
    if (!buyerName.trim()) {
      setTransferError("Por favor completá tu Nombre y Apellido antes de continuar.");
      return;
    }
    if (!buyerPhone.trim()) {
      setTransferError("Por favor completá tu número de WhatsApp antes de continuar.");
      return;
    }
    if (!buyerEmail.trim() || !/^\S+@\S+\.\S+$/.test(buyerEmail.trim())) {
      setTransferError("Por favor ingresá un Email válido para registrar la orden y enviarte los accesos.");
      return;
    }

    setSubmittingOrder(true);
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
          notes: [
            notes.trim(),
            selectedSpot ? `[Mesa / Sector: ${selectedSpot.name}]` : "",
          ]
            .filter(Boolean)
            .join(" "),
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
      const waHref = `https://wa.me/${waNumber}?text=${encodeURIComponent(text)}`;
      window.open(waHref, "_blank", "noopener,noreferrer");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error al registrar la orden en el sistema";
      setTransferError(msg);
    } finally {
      setSubmittingOrder(false);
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
      phone: qPhone,
      message: qMessage,
    });
    setQSent(true);
    setQName("");
    setQEmail("");
    setQPhone("");
    setQMessage("");
  };

  return (
    <div className="bg-dark-background text-white min-h-screen pb-16">
      {/* LAYOUT SPLIT */}
      <div className="relative overflow-hidden">
        <div className="bg-gradient-to-b from-[#232730] via-[#191c23] to-[#121419] border-r border-white/10 absolute w-1/2 h-full hidden lg:block" />

        <div className="container grid lg:grid-cols-2 overflow-hidden relative z-10">
          {/* COLUMNA IZQUIERDA */}
          <div className="py-8 md:py-12 lg:pr-12 flex flex-col min-w-0 relative">
            <div className="bg-gradient-to-b from-[#232730] to-[#14171c] absolute top-0 -left-8 -right-8 h-full lg:hidden -z-10" />

            <div className="flex justify-end mb-6 lg:hidden">
              <Link href="/" className="flex items-center gap-1 text-sm">
                Volver <X className="w-6 h-6" />
              </Link>
            </div>

            <div className="mb-8">
              {getEventText(event, "headerLabel") && (
                <h1 className="text-5xl font-medium mt-4 mb-2">
                  {getEventText(event, "headerLabel")}
                </h1>
              )}
              <h2 className="text-4xl md:text-5xl font-medium mb-2">
                {event.title}
              </h2>
              {event.subtitle?.trim() && (
                <p className="text-white/80 text-sm mt-2">{event.subtitle}</p>
              )}
            </div>

            <div className="w-full">
              <div className="mb-6 aspect-video max-w-md mx-auto lg:mx-0 rounded-md w-full overflow-hidden shadow-xl">
                <BreshPosterArt event={event} variant="wide" />
              </div>

              <div className="mb-6">
                <div className="text-sm text-white/60 mb-1">Fecha</div>
                <div className="text-[40px] font-medium leading-none">
                  {event.shortDate}
                </div>
                <div className="text-sm text-white/85 mt-1">
                  {event.dateLabel} · {event.time}
                </div>
              </div>

              {/* Botones: WhatsApp del Organizador + Compartir Evento + Redes Sociales */}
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
                      const shareUrl = window.location.href;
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

              {/* Información y Ubicación debajo en la columna izquierda */}
              <div className="space-y-6 pt-4 border-t border-white/20">
                <div>
                  <h3 className="text-2xl font-normal mb-4">Información</h3>
                  <div className="space-y-3 text-sm text-white/85">
                    {event.ageRestriction?.trim() && (
                      <div className="flex items-start gap-3">
                        <Info className="w-4 h-4 mt-1 shrink-0" />
                        <p className="whitespace-pre-line">
                          {event.ageRestriction}
                        </p>
                      </div>
                    )}
                    {event.description?.trim() && (
                      <div className="flex items-start gap-3">
                        <Info className="w-4 h-4 mt-1 shrink-0" />
                        <p className="whitespace-pre-line">{event.description}</p>
                      </div>
                    )}
                    {getEventText(event, "ticketInfoText").trim() && (
                      <div className="flex items-start gap-3">
                        <QrCode className="w-4 h-4 mt-1 shrink-0" />
                        <p className="whitespace-pre-line">
                          <EventPriceText
                            event={event}
                            text={getEventText(event, "ticketInfoText")}
                          />
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="text-2xl font-normal mb-4">Ubicación</h3>
                  <div className="flex items-start gap-3 text-sm text-white/85 mb-4">
                    <MapPin className="w-4 h-4 mt-1 shrink-0" />
                    <p>
                      {[event.venueAddress, event.venueCity]
                        .filter((s) => s && s.trim())
                        .join(", ")}
                    </p>
                  </div>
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
                  <div className="rounded-b-lg overflow-hidden h-56 bg-[#131519]">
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
                      className="w-full h-full"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* COLUMNA DERECHA (#121212): COMPRA POR TRANSFERENCIA + EMISIÓN DE QR + PREGUNTAS */}
          <div className="md:pl-12 py-8 md:py-12 flex flex-col min-w-0 space-y-8">
            <div className="hidden lg:flex justify-end">
              <Link
                href="/"
                className="flex items-center gap-1 text-sm hover:opacity-80"
              >
                Volver <X className="w-6 h-6" />
              </Link>
            </div>

            {/* BLOQUE DE RESERVA POR TRANSFERENCIA Y ACCESO QR */}
            <div
              id="reservar"
              className="bg-[#131519] border border-white/10 rounded-lg p-6 sm:p-8 space-y-6"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div>
                  <h2 className="text-2xl font-normal text-white">
                    Entradas & Accesos QR
                  </h2>
                  {getEventText(event, "checkoutNote") && (
                    <p className="text-xs text-[#8e95a0] mt-1">
                      {getEventText(event, "checkoutNote")}
                    </p>
                  )}
                </div>
                <QrCode className="w-7 h-7 text-[#dde2ea]" />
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
                    <h3 className="text-base font-extrabold text-white">
                      {selectedSpot.name} {selectedSpot.sectorName ? `· ${selectedSpot.sectorName}` : ""}
                    </h3>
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
                  {/* 1. Selector de Tandas Generales */}
                  <div className="space-y-2.5">
                    <label className="text-xs uppercase text-[#8e95a0] block">
                      1. Elegí tu entrada general
                    </label>
                    {event.ticketTiers.map((tier) => {
                      const isSelected = tier.id === selectedTier?.id;
                      const available = Math.max(0, tier.stock - tier.sold);
                      return (
                        <div
                          key={tier.id}
                          onClick={() => setSelectedTierId(tier.id)}
                          className={`p-4 rounded-md cursor-pointer transition-colors flex items-center justify-between gap-4 ${
                            isSelected
                              ? "bg-[#22262e] border border-[#dde2ea]"
                              : "bg-[#090a0c] border border-[#242830] hover:bg-[#171a20]"
                          }`}
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-base text-white">
                                {tier.name}
                              </span>
                              <span className="text-[11px] px-2 py-0.5 rounded-sm bg-[#131519] text-white/70">
                                Quedan {available}
                              </span>
                            </div>
                            <p className="text-xs text-[#8e95a0]">
                              {tier.description}
                            </p>
                          </div>
                          <span className="text-lg font-medium text-[#dde2ea] shrink-0">
                            {formatARS(tier.price)}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* 2. Cantidad */}
                  <div className="p-4 rounded-md bg-[#090a0c] border border-[#242830] flex items-center justify-between">
                    <div>
                      <span className="text-sm font-medium block">
                        2. Cantidad de Entradas
                      </span>
                      <span className="text-xs text-[#8e95a0]">
                        {qrCountPerUnit > 1
                          ? `Cada unidad incluye ${qrCountPerUnit} QRs (Total: ${totalQRs} códigos QR)`
                          : "Cada entrada genera su propio código QR personal"}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setQuantity(Math.max(1, quantity - 1))}
                        className="w-9 h-9 rounded-sm bg-[#1e2229] text-white font-medium cursor-pointer"
                      >
                        -
                      </button>
                      <span className="text-lg font-medium w-6 text-center">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQuantity(Math.min(10, quantity + 1))}
                        className="w-9 h-9 rounded-sm bg-[#1e2229] text-white font-medium cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </>
              )}

              {/* 3. Datos del Comprador y Emisión */}
              <form
                onSubmit={
                  paymentMethod === "mercadopago" && mpAvailable
                    ? handleMercadoPagoCheckout
                    : handleTransferSubmit
                }
                className="space-y-4"
              >
                <div className="flex items-center justify-between border-t border-white/10 pt-4">
                  <span className="text-xs uppercase text-[#8e95a0]">
                    3. Tus Datos para las Entradas
                  </span>
                  <span className="text-lg font-medium text-[#dde2ea]">
                    Total: {formatARS(paymentMethod === "mercadopago" && mpAvailable ? mpTotal : totalAmount)}
                  </span>
                </div>

                <input
                  type="text"
                  required
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="Nombre y Apellido *"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#090a0c] border border-[#2c313a] text-sm text-white placeholder:text-[#8e95a0] focus:border-[#dde2ea] focus:outline-none transition-colors"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={buyerPhone}
                    onChange={(e) => setBuyerPhone(e.target.value)}
                    placeholder="WhatsApp *"
                    className="px-3.5 py-2.5 rounded-md bg-[#090a0c] border border-[#2c313a] text-sm text-white placeholder:text-[#8e95a0] focus:border-[#dde2ea] focus:outline-none transition-colors"
                  />
                  <input
                    type="email"
                    required
                    value={buyerEmail}
                    onChange={(e) => setBuyerEmail(e.target.value)}
                    placeholder="Email (recibirás los QRs) *"
                    className="px-3.5 py-2.5 rounded-md bg-[#090a0c] border border-[#2c313a] text-sm text-white placeholder:text-[#8e95a0] focus:border-[#dde2ea] focus:outline-none transition-colors"
                  />
                </div>

                {totalQRs > 1 && (
                  <div className="p-3.5 rounded-md bg-[#090a0c] border border-[#242830] space-y-2">
                    <p className="text-xs text-white/80 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-[#dde2ea]" />
                      Nombres para cada QR individual ({totalQRs} accesos):
                    </p>
                    {attendees.map((att, idx) => (
                      <div key={idx}>
                        <input
                          type="text"
                          value={att.name}
                          onChange={(e) =>
                            handleAttendeeChange(idx, "name", e.target.value)
                          }
                          placeholder={`Nombre Invitado QR #${idx + 1}`}
                          className="w-full px-2.5 py-1.5 rounded bg-[#131519] text-xs text-white border border-[#242830]"
                        />
                      </div>
                    ))}
                  </div>
                )}

                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Nota opcional (cumpleaños, dudas, etc.)"
                  className="w-full px-3.5 py-2 rounded-md bg-[#090a0c] border border-[#2c313a] text-xs text-white placeholder:text-[#8e95a0]"
                />

                {/* Selector de Método de Pago si el evento tiene Mercado Pago habilitado */}
                {mpAvailable && (
                  <div className="pt-2">
                    <label className="text-xs uppercase text-[#8e95a0] block mb-2">
                      4. Elegí tu medio de pago
                    </label>
                    <div className="grid grid-cols-2 gap-2 p-1 bg-[#0e1014] rounded-lg border border-white/10">
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod("mercadopago");
                          setTransferError(null);
                          setMpError(null);
                        }}
                        className={`py-2.5 px-3 rounded-md text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                          paymentMethod === "mercadopago"
                            ? "bg-[#009ee3] text-white shadow-md font-bold"
                            : "text-white/60 hover:text-white"
                        }`}
                      >
                        <CreditCard className="w-4 h-4" />
                        Mercado Pago
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod("transfer");
                          setTransferError(null);
                          setMpError(null);
                        }}
                        className={`py-2.5 px-3 rounded-md text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                          paymentMethod === "transfer"
                            ? "bg-[#dde2ea] text-[#090a0c] shadow-md font-bold"
                            : "text-white/60 hover:text-white"
                        }`}
                      >
                        <MessageCircle className="w-4 h-4" />
                        Transferencia (WhatsApp)
                      </button>
                    </div>
                  </div>
                )}

                {/* DATOS BANCARIOS (Si es transferencia o el evento no tiene MP) */}
                {(paymentMethod === "transfer" || !mpAvailable) && (
                  <div className="p-4 rounded-md bg-[#090a0c] border border-[#2c313a] space-y-2.5">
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
                        <span className="font-mono text-sm text-white font-bold">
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
                        className="px-3 py-1.5 rounded-[3px] bg-[#353535] text-white text-xs flex items-center gap-1.5 cursor-pointer hover:bg-[#404040]"
                      >
                        {copiedAlias ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" /> Copiado
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" /> Copiar Alias
                          </>
                        )}
                      </button>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <div>
                        <span className="text-[11px] text-white/50 block">
                          CBU
                        </span>
                        <span className="font-mono text-xs text-white/80">
                          {bank.cbu}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(bank.cbu);
                          setCopiedCbu(true);
                          setTimeout(() => setCopiedCbu(false), 2000);
                        }}
                        className="px-3 py-1.5 rounded-[3px] bg-[#353535] text-white text-xs flex items-center gap-1.5 cursor-pointer hover:bg-[#404040]"
                      >
                        {copiedCbu ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" /> Copiado
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" /> Copiar CBU
                          </>
                        )}
                      </button>
                    </div>
                    <p className="text-[11px] text-white/50 pt-0.5">
                      Titular: {bank.accountHolder} · Banco: {bank.bankName}
                    </p>
                  </div>
                )}

                {/* MENSAJES DE ERROR */}
                {mpError && (
                  <div className="p-3 rounded-md bg-red-950/80 border border-red-500/40 text-red-200 text-xs text-center">
                    ⚠️ {mpError}
                  </div>
                )}
                {transferError && (
                  <div className="p-3 rounded-md bg-red-950/80 border border-red-500/40 text-red-200 text-xs text-center">
                    ⚠️ {transferError}
                  </div>
                )}

                {/* TARJETA DE CONFIRMACIÓN DE ORDEN REGISTRADA */}
                {createdOrderCode && (
                  <div className="p-4 rounded-lg bg-[#181818] border border-emerald-500/60 text-center space-y-2">
                    <p className="text-sm font-bold text-emerald-400">
                      ✓ ¡Orden #{createdOrderCode} registrada en el sistema!
                    </p>
                    <p className="text-xs text-white/80">
                      Tus datos ya están guardados en nuestro panel de control. El organizador verificará tu comprobante y autorizará tus QRs.
                    </p>
                    <div className="pt-2 flex flex-wrap justify-center gap-2">
                      <a
                        href={`https://wa.me/${(event.organizerWhatsapp || bank.whatsappSupport).replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
                          buildWhatsappOrderText(createdOrderCode)
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3.5 py-2 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-md"
                      >
                        <MessageCircle className="w-4 h-4" />
                        Abrir WhatsApp para enviar comprobante
                      </a>
                      <Link
                        href={`/mi-entrada/${encodeURIComponent(createdOrderCode)}`}
                        className="px-3.5 py-2 rounded bg-[#22262e] hover:bg-[#2d323d] text-[#dde2ea] text-xs font-semibold inline-flex items-center gap-1.5 border border-[#dde2ea]/30"
                      >
                        <QrCode className="w-4 h-4" />
                        Ver estado de mi entrada (#{createdOrderCode})
                      </Link>
                    </div>
                  </div>
                )}

                {/* BOTONES DE ACCIÓN SEGÚN MÉTODO */}
                {paymentMethod === "mercadopago" && mpAvailable ? (
                  <div className="space-y-3 pt-2">
                    <button
                      type="submit"
                      disabled={payingMp}
                      className="w-full py-4 px-4 rounded-xl bg-gradient-to-r from-[#009ee3] via-[#0089c7] to-[#0074ab] hover:brightness-110 active:scale-[0.99] text-white font-bold text-base flex items-center justify-center gap-2.5 shadow-xl shadow-sky-950/60 transition-all cursor-pointer disabled:opacity-50"
                    >
                      {payingMp ? (
                        <>
                          <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          <span>Conectando con Mercado Pago...</span>
                        </>
                      ) : (
                        <>
                          <CreditCard className="w-5 h-5" />
                          <span>Pagar {formatARS(mpTotal)} con Mercado Pago</span>
                        </>
                      )}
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
                    <div className="p-3 rounded-lg bg-[#141414] border border-white/5 space-y-1.5 text-center">
                      <p className="text-[11px] text-white/70 font-medium">
                        💳 Tarjetas de Débito y Crédito · ⚡ Transferencia (CBU/CVU) · 📱 Dinero en MP
                      </p>
                      <p className="text-[10px] text-emerald-400 flex items-center justify-center gap-1 font-medium">
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        Acreditación automática · Recibís tus códigos QR al instante
                      </p>
                    </div>

                    <div className="pt-1 text-center">
                      <button
                        type="button"
                        onClick={() => setPaymentMethod("transfer")}
                        className="inline-flex items-center gap-1.5 text-xs text-white/60 hover:text-white transition-colors cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
                        ¿Preferís pagar por transferencia bancaria directa (CBU/Alias)? Hacé clic acá
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 pt-2">
                    <button
                      type="submit"
                      disabled={submittingOrder}
                      className="w-full py-4 px-4 rounded-xl bg-gradient-to-r from-[#f1f4f8] via-[#dde2ea] to-[#b8c0cc] hover:brightness-105 active:scale-[0.99] text-[#090a0c] font-bold text-sm sm:text-base flex items-center justify-center gap-2.5 shadow-xl transition-all cursor-pointer disabled:opacity-50"
                    >
                      {submittingOrder ? (
                        <>
                          <span className="w-5 h-5 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                          <span>Registrando orden en el sistema y abriendo WhatsApp...</span>
                        </>
                      ) : (
                        <>
                          <MessageCircle className="w-5 h-5 text-[#090a0c]" />
                          <span>Enviar Comprobante por WhatsApp ({formatARS(totalAmount)})</span>
                        </>
                      )}
                    </button>

                    <p className="text-[11px] text-white/50 text-center">
                      Al presionar se registrará tu orden en el sistema de CLAP CLUB y se abrirá WhatsApp para que envíes el comprobante. El organizador verificará y autorizará tus QRs.
                    </p>
                  </div>
                )}
              </form>
            </div>

            {/* PREGUNTAS DEL EVENTO */}
            <div className="bg-[#131519] border border-white/10 rounded-lg p-6 space-y-4">
              <h3 className="text-xl font-normal flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-[#dde2ea]" />
                Preguntas sobre este evento
              </h3>

              {questions.map((q) => (
                <div
                  key={q.id}
                  className="p-3.5 rounded-md bg-[#090a0c] space-y-1 text-xs"
                >
                  <p className="text-white">
                    <strong>{q.name}:</strong> &ldquo;{q.message}&rdquo;
                  </p>
                  {q.reply && (
                    <p className="text-[#dde2ea]">
                      <strong>CLAP CLUB:</strong> {q.reply}
                    </p>
                  )}
                </div>
              ))}

              {qSent ? (
                <p className="text-xs text-[#dde2ea]">
                  ✓ Tu pregunta fue enviada al Administrador.
                </p>
              ) : (
                <form onSubmit={handleQuestionSubmit} className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      required
                      value={qName}
                      onChange={(e) => setQName(e.target.value)}
                      placeholder="Tu nombre *"
                      className="px-3 py-2 rounded-md bg-[#121212] border border-[#353535] text-xs text-white"
                    />
                    <input
                      type="email"
                      required
                      value={qEmail}
                      onChange={(e) => setQEmail(e.target.value)}
                      placeholder="Tu email *"
                      className="px-3 py-2 rounded-md bg-[#121212] border border-[#353535] text-xs text-white"
                    />
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={qMessage}
                      onChange={(e) => setQMessage(e.target.value)}
                      placeholder="Escribí tu consulta sobre esta fiesta..."
                      className="flex-1 px-3 py-2 rounded-md bg-[#121212] border border-[#353535] text-xs text-white"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-[3px] bg-white text-black text-xs font-medium cursor-pointer flex items-center gap-1"
                    >
                      <Send className="w-3 h-3" /> Enviar
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
