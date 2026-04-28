import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Object Scanner — YOLO + Servo + Tokens",
  description:
    "Capture an object from 3 angles, detect with YOLOv8n, weigh it via servo, and earn tokens.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
