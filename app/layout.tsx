import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { Toaster } from "@/components/ui/sonner";
import { getLocale, getTranslator } from "@/lib/locale";
import "./globals.css";

// Downloaded at build time and served by the app itself, so no visitor request reaches Google.
// Keep `weight` unset: these are variable fonts, so every weight is included. Listing weights makes Google
// randomly answer with file URLs that crash the font loader. The width axis draws the condensed amounts.
const headingFont = Bricolage_Grotesque({ subsets: ["latin"], axes: ["opsz", "wdth"], variable: "--font-heading" });
const bodyFont = Figtree({ subsets: ["latin"], variable: "--font-sans" });

const themeScript = `
(() => {
  const storageKey = "homestock-theme";
  const stored = (() => {
    try {
      return localStorage.getItem(storageKey);
    } catch {
      return null;
    }
  })();
  const preference = stored === "light" || stored === "dark" || stored === "system" ? stored : "system";
  const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const theme = preference === "system" ? (systemDark ? "dark" : "light") : preference;
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
})();
`;

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  return {
    applicationName: "homestock",
    title: { default: "HomeStock", template: "%s - HomeStock" },
    description: t.meta.description,
    icons: {
      icon: "/homestock-icon.svg",
      apple: "/icons/apple-touch-icon.png"
    },
    appleWebApp: {
      capable: true,
      title: "HomeStock",
      statusBarStyle: "default"
    },
    // Next only emits the standard mobile-web-app-capable tag; older iOS versions need the Apple one.
    other: {
      "apple-mobile-web-app-capable": "yes"
    }
  };
}

// Keep in sync with --background in app/globals.css (light and dark themes).
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f0f3" },
    { media: "(prefers-color-scheme: dark)", color: "#160d15" }
  ]
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale();
  const { t } = await getTranslator();
  return (
    <html lang={locale} className={`${headingFont.variable} ${bodyFont.variable}`} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <ServiceWorkerRegister />
        {children}
        <Toaster label={t.alerts.title} />
      </body>
    </html>
  );
}
