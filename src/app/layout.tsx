import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { ToastProvider } from "@/components/Toast";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: {
    default: "School Fees: Fee management & receipts for schools",
    template: "%s · School Fees",
  },
  description:
    "Keep every student's fees, extra charges and payments in one ledger. Record a payment in seconds and print an A4 receipt carrying your school's own branding.",
  applicationName: "School Fees",
  openGraph: {
    title: "School Fees: Fee management & receipts for schools",
    description:
      "Student records, sibling linking, extra charges, every payment mode and print-ready receipts, running on your own machine.",
    siteName: "School Fees",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Lets the sidebar and sheet dialogs pad themselves past a notch or a home bar.
  viewportFit: "cover",
  themeColor: "#0a0a0f",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <Providers>
          <ToastProvider>{children}</ToastProvider>
        </Providers>
      </body>
    </html>
  );
}
