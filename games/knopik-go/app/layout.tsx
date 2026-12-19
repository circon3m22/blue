import type { Metadata, Viewport } from "next";
import {GameInputMode} from "./game-input-mode";
import { OfflineSupport } from "./offline-support";
import { FrameRateMeter } from "./frame-rate-meter";
import "./globals.css";
import "./interface-v2.css";
import "./drink-games.css";
import "./pixel-game.css";
import "./arcade.css";
import "./runner.css";
import "./menus.css";
import "./cocoa.css";
import "./pitbull.css";
import "./lime.css";
import "./mini-screen.css";
import "./brainrot.css";
import "./adventure.css";
import "./dungeon.css";
import "./neighborhood.css";
import "./game-loading-screen.css";
import "./game-play-ui.css";
import "./game-settings.css";
import "./world-graphics.css";
import "./home-rooms.css";
import "./gameplay-compact-hud.css";
import "./case-cinematic.css";
import "./aura.css";
import "./computer-ux.css";
import "./interface-polish.css";
import "./game-launch.css";
import "./adventure-story.css";
import "./bar-interface.css";
import "./campaign-interface.css";
import "./coop.css";
import "./knopik-skins.css";
import "./game-release.css";
import "./bottom-navigation.css";
import "./arcade-update.css";
import "./release-loading.css";
import "./tap-balances.css";
import "./interface-consistency.css";
import "./graphics-quality.css";
import "./hunter-update.css";
import "./patch-041.css";
import "./arcade-viewport.css";
import "./skyline-update.css";
import "./menu-readability.css";
import "./graphics-quality-picker.css";
import "./gameplay-controls.css";
import "./gameplay-inset-hud.css";
import "./tap-menu.css";
import "./tap-environment.css";
import "./release-pixel.css";
import "./gameplay-control-art.css";
import "./world-map.css";
import "./dungeon-expedition.css";
import "./armory-room.css";
import "./damage-pulse.css";
import "./expedition-update.css";
import "./patch-061.css";

import "./desktop.css";
import "./mobile-runtime.css";
import "./desktop-workspace.css";
import "./go-menu-computer.css";
import "./departure-menu.css";
import "./zone-gallery.css";
import "./tap-cabinet.css";
import "./console-menus.css";
import "./computer-themes.css";
import {DesktopExperience} from "./desktop-experience";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH?.replace(/\/$/, "") ?? "";
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  "http://127.0.0.1:3000";
const publicAsset = (path: string) => `${basePath}${path}`;

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f3e7cf",
};

export const metadata: Metadata = {
  metadataBase: new URL(new URL(siteUrl).origin),
  title: "KNOPIK GO",
  description:
    "Тапай по Кнопику. Открывай новые игры напитками и собирай Knopik Coin.",
  applicationName: "Knopik GO",
  manifest: publicAsset("/manifest.webmanifest"),
  formatDetection: { telephone: false },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Knopik GO",
  },
  icons: {
    icon: [
      { url: publicAsset("/go-button.svg"), type: "image/svg+xml" },
      { url: publicAsset("/go-button-192.png"), sizes: "192x192", type: "image/png" },
      { url: publicAsset("/go-button-512.png"), sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: publicAsset("/go-button-apple-touch.png"), sizes: "180x180", type: "image/png" },
    ],
  },
  openGraph: {
    title: "KNOPIK GO",
    description: "Один Кнопик. У каждого напитка своя игра.",
    type: "website",
    locale: "ru_RU",
    images: [{ url: publicAsset("/go-cover.png"), width: 512, height: 512, alt: "KNOPIK GO" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "KNOPIK GO",
    description: "Один Кнопик. У каждого напитка своя игра.",
    images: [publicAsset("/go-cover.png")],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru">
      <body><DesktopExperience/><GameInputMode/><OfflineSupport/>{children}<FrameRateMeter /></body>
    </html>
  );
}
