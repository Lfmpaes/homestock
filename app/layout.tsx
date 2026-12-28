import type { Metadata, Viewport } from "next";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { getLocale, getTranslator } from "@/lib/locale";
import "./globals.css";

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
    { media: "(prefers-color-scheme: light)", color: "#f8f9ff" },
    { media: "(prefers-color-scheme: dark)", color: "#071417" }
  ]
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale();
  return (
    <html lang={locale} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <ServiceWorkerRegister />
        {children}
      </body>
    </html>
  );
}
