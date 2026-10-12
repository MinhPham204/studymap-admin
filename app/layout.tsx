import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AntdRegistry } from "@ant-design/nextjs-registry";
import AntdProvider from "../providers/AntdProvider";
import "./globals.css";
import KeycloakProviders from "../providers/ReactKeycloakProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Roadmap Admin",
  description: "Roadmap Administration Page",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <AntdRegistry>
          <KeycloakProviders>
            <AntdProvider>{children}</AntdProvider>
          </KeycloakProviders>
        </AntdRegistry>
      </body>
    </html>
  );
}
