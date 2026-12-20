"use client";

import dynamic from "next/dynamic";
import { Instrument_Serif, Geist, Geist_Mono } from "next/font/google";
import "@/styles/hero.css";
import Overlay from "./hero/Overlay";

// The WebGL scene (three.js + the procedural farmhouse) is client-only and
// code-split, so the page shell paints immediately.
const FarmhouseCanvas = dynamic(() => import("./hero/FarmhouseCanvas"), { ssr: false });

const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-hero-serif", display: "swap" });
const sans = Geist({ subsets: ["latin"], variable: "--font-hero-sans", display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-hero-mono", display: "swap" });

const Hero = () => {
  return (
    <section
      className={`fh-hero ${serif.variable} ${sans.variable} ${mono.variable} relative h-screen w-full overflow-hidden`}
      data-lenis-prevent
      aria-label="Interactive farmhouse model"
    >
      <FarmhouseCanvas />
      <Overlay />
    </section>
  );
};

export default Hero;
