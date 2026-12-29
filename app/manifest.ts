import type { MetadataRoute } from "next";
import { getLocale, getTranslator } from "@/lib/locale";

// Colors mirror the light theme tokens in app/globals.css (--background). A manifest cannot
// follow the in-app theme, so the light background is used for the splash screen.
const themeColor = "#f3f0f3";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const locale = await getLocale();
  const { t } = await getTranslator();

  return {
    id: "/dashboard",
    name: "HomeStock",
    short_name: "HomeStock",
    description: t.meta.description,
    lang: locale,
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: themeColor,
    theme_color: themeColor,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }
    ]
  };
}
