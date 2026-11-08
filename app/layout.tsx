import type { Metadata } from "next";
import { DM_Sans, Geist_Mono } from "next/font/google";
import { AntdRegistry } from "@ant-design/nextjs-registry";
import AntdProvider from "../providers/AntdProvider";
import "./globals.css";
import KeycloakProviders from "../providers/ReactKeycloakProvider";

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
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
  // Browser extensions may add root HTML attributes before hydration.
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${dmSans.variable} ${geistMono.variable} antialiased`}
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
