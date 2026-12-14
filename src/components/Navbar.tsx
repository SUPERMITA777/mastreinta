"use client";

import React from "react";

export function ClapClubLogoBadge({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const dims =
    size === "sm"
      ? "h-9 px-2.5 py-1"
      : size === "lg"
      ? "h-16 px-4 py-1.5"
      : "h-11 px-3 py-1";

  return (
    <div
      className={`inline-flex items-center justify-center rounded-[4px] bg-[#0a0b0d] border border-white/15 overflow-hidden ${dims}`}
    >
      <img
        src="/logo-clap-club.png"
        alt="CLAP CLUB"
        className="h-full w-auto object-contain"
      />
    </div>
  );
}

export const Mas30LogoBadge = ClapClubLogoBadge;

export default function Navbar() {
  // Menú inferior eliminado a pedido del usuario para mantener limpia la pantalla principal y el panel admin.
  return null;
}
