import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "IAE Logística",
  description: "Inventario, material personal y logística para los equipos de rescate de IAE."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="ec-body">{children}</body>
    </html>
  );
}
