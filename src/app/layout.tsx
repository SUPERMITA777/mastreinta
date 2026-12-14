import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import { readCloudState } from "@/lib/cloudState.server";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  display: "swap",
});

// Los metadatos se regeneran al guardar desde el admin (revalidatePath) o cada 60s
export const revalidate = 60;

const DEFAULT_TITLE = "CLAP CLUB | Dinner & Show";
const DEFAULT_DESCRIPTION =
  "Eventos oficiales de CLAP CLUB · Dinner & Show. Entradas con acceso QR individual.";

export async function generateMetadata(): Promise<Metadata> {
  const state = await readCloudState();
  const settings = (state?.settings || {}) as {
    shareTitle?: string;
    shareDescription?: string;
    shareImageUrl?: string;
  };

  const rawTitle = settings.shareTitle?.trim();
  const title =
    !rawTitle || /^(MAS30|MASTREINTA)\s*\|\s*Eventos$/i.test(rawTitle)
      ? DEFAULT_TITLE
      : rawTitle.replace(/MASTREINTA/gi, "CLAP CLUB").replace(/\bMAS30\b/gi, "CLAP CLUB");
  const rawDescription = settings.shareDescription?.trim();
  const description =
    !rawDescription || /MASTREINTA|MAS30/i.test(rawDescription)
      ? DEFAULT_DESCRIPTION
      : rawDescription;
  const image = settings.shareImageUrl?.trim();
  const images = image ? [{ url: image }] : undefined;

  return {
    metadataBase: new URL("https://mastreinta.vercel.app"),
    title,
    description,
    openGraph: {
      type: "website",
      url: "/",
      siteName: title,
      title,
      description,
      locale: "es_AR",
      images,
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title,
      description,
      images: image ? [image] : undefined,
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body
        className={`${poppins.className} min-h-screen flex flex-col bg-dark-background text-white antialiased selection:bg-[#dde2ea] selection:text-[#090a0c]`}
      >
        <main className="flex-1">{children}</main>

        {/* Espacio para que la barra flotante inferior no tape el contenido */}
        <div className="h-24" aria-hidden="true" />

        {/* Barra flotante inferior + Menú pantalla completa estilo Bresh */}
        <Navbar />
      </body>
    </html>
  );
}
