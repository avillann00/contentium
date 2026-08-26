import type { Metadata } from "next";
import { Archivo, Source_Sans_3, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import LoadingScreen from './components/LoadingScreen';
import AuthSessionProvider from './components/AuthSession'
import Footer from './components/Footer'

const archivo = Archivo({
  variable: "--font-display",
  subsets: ["latin"],
});

const sourceSans = Source_Sans_3({
  variable: "--font-body",
  subsets: ["latin"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "Contentium",
  description: "Social media content manager.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${archivo.variable} ${sourceSans.variable} ${plexMono.variable} antialiased`}
      >
        <AuthSessionProvider>
          <LoadingScreen>
            {children}
            <Footer />
          </LoadingScreen>
        </AuthSessionProvider>
      </body>
    </html>
  );
}
