import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const host =
    requestHeaders.get("x-forwarded-host") ??
    requestHeaders.get("host") ??
    "localhost:3000";
  const protocol =
    requestHeaders.get("x-forwarded-proto") ??
    (host.startsWith("localhost") ? "http" : "https");
  const base = new URL(`${protocol}://${host}`);

  return {
    metadataBase: base,
    title: "豚安｜台灣天竺鼠照護與急症分流",
    description:
      "給台灣飼主的天竺鼠急症分流、日常營養、疾病、藥物風險與合法取得指南。教育與就醫準備，不取代獸醫診斷。",
    icons: { icon: "/guinea-pig-mark.svg" },
    openGraph: {
      title: "豚安｜先判斷急不急，再做安全的事",
      description: "天竺鼠急症分流、營養與用藥安全指南",
      type: "website",
      locale: "zh_TW",
      images: [{ url: new URL("/og.png", base).toString(), width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      images: [new URL("/og.png", base).toString()],
    },
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hant-TW">
      <body>{children}</body>
    </html>
  );
}
