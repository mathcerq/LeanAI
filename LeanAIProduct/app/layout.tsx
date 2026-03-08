import type { Metadata } from "next";
import { DM_Mono, DM_Sans, Playfair_Display } from "next/font/google";
import { AppProviders } from "@/providers/AppProviders";
import "./globals.css";

const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-dm-sans" });
const dmMono = DM_Mono({ weight: ["300", "400", "500"], subsets: ["latin"], variable: "--font-dm-mono" });
const playfair = Playfair_Display({ subsets: ["latin"], variable: "--font-playfair" });

export const metadata: Metadata = {
  title: "LeanAI Product User Portal",
  description: "Jira-style workspace for product initiative governance",
};

const themeScript = `(function(){try{var t=localStorage.getItem("leanai-theme");if(t==="light")document.documentElement.classList.remove("dark");} catch(e){}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className={`${dmSans.variable} ${dmMono.variable} ${playfair.variable}`}>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
