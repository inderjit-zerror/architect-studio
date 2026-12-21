"use client";

import dynamic from "next/dynamic";
import { Instrument_Serif, Geist, Geist_Mono } from "next/font/google";
import "@/styles/tower.css";
import TowerOverlay from "./TowerOverlay";

// three.js and the procedural tower are client-only and code-split, so the shell paints at once
const TowerCanvas = dynamic(() => import("./TowerCanvas"), { ssr: false });

const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-hero-serif", display: "swap" });
const sans = Geist({ subsets: ["latin"], variable: "--font-hero-sans", display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-hero-mono", display: "swap" });

const TowerHero = () => (
  <section
    className={`tw-hero ${serif.variable} ${sans.variable} ${mono.variable} relative h-screen w-full overflow-hidden`}
    data-lenis-prevent
    aria-label="Interactive residential tower"
  >
    <TowerCanvas />
    <TowerOverlay />
  </section>
);

export default TowerHero;
