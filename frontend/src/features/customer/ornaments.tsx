"use client";

import Box from "@mui/material/Box";
import { RiceBowl01Icon } from "@hugeicons/core-free-icons";
import Icon from "@/components/Icon";
import { crimson } from "@/theme/customerTheme";

/** Gold rule with an endless-knot (盘长结) medallion in the middle. Drawn from scratch as SVG. */
export function KnotDivider({ my = 4 }: { my?: number }) {
  return (
    <Box aria-hidden sx={{ display: "flex", alignItems: "center", gap: 1.5, my }}>
      <Box sx={{ flex: 1, height: 2, background: `linear-gradient(90deg, transparent, ${crimson.line} 25%, ${crimson.line})` }} />
      <svg width="46" height="46" viewBox="-23 -23 46 46">
        <g transform="rotate(45)" fill="none" stroke={crimson.line} strokeWidth="2.6" strokeLinecap="round">
          {/* interlaced lattice */}
          {[-9, -3, 3, 9].map((v) => (
            <g key={v}>
              <line x1={-12} y1={v} x2={12} y2={v} />
              <line x1={v} y1={-12} x2={v} y2={12} />
            </g>
          ))}
          {/* corner loops */}
          <path d="M-12 -9 a3 3 0 0 1 0 6 M12 3 a3 3 0 0 1 0 6 M-9 -12 a3 3 0 0 1 6 0 M3 12 a3 3 0 0 1 6 0" />
          <path d="M-12 3 a3 3 0 0 0 0 6 M12 -9 a3 3 0 0 0 0 6 M-9 12 a3 3 0 0 0 6 0 M3 -12 a3 3 0 0 0 6 0" />
        </g>
      </svg>
      <Box sx={{ flex: 1, height: 2, background: `linear-gradient(270deg, transparent, ${crimson.line} 25%, ${crimson.line})` }} />
    </Box>
  );
}

// Auspicious-cloud (祥云) tile, original artwork, used as a faint repeating texture.
const CLOUD_TILE = encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='220' height='160' viewBox='0 0 220 160'>
<g fill='none' stroke='#d2443c' stroke-width='1.6' stroke-linecap='round' opacity='.16'>
<path d='M20 70c0-12 10-20 22-20 4-14 26-18 34-4 10-6 24 0 24 12 12 0 18 12 10 20H28c-6 0-8-4-8-8z'/>
<path d='M42 50c2 8 10 12 18 10M76 46c-2 8 2 16 10 18M100 58c4 4 4 10 0 14'/>
<path d='M130 130c0-10 8-16 18-16 3-11 21-14 27-3 8-5 19 0 19 10 10 0 14 10 8 16h-64c-5 0-8-3-8-7z'/>
<path d='M148 114c2 6 8 9 14 8M175 111c-1 6 2 12 8 14'/>
<circle cx='48' cy='70' r='5'/><circle cx='154' cy='130' r='4'/>
</g></svg>`);

/** Page background: crimson radial glow, cloud texture, dark vignette. */
export const crimsonBackground = {
  backgroundColor: crimson.bg,
  backgroundImage: [
    `radial-gradient(ellipse 70% 55% at 50% 22%, rgba(150, 22, 26, .55), transparent 70%)`,
    `radial-gradient(ellipse 120% 90% at 50% 40%, transparent 45%, rgba(10, 0, 0, .55) 100%)`,
    `url("data:image/svg+xml,${CLOUD_TILE}")`,
    `linear-gradient(180deg, #5A0C0F 0%, ${crimson.bg} 45%, ${crimson.bgDeep} 100%)`,
  ].join(","),
  backgroundSize: "auto, auto, 330px 240px, auto",
  backgroundAttachment: "fixed, fixed, fixed, fixed",
} as const;

/** White porcelain plate with a pair of chopsticks resting across it. */
export function PlateWithChopsticks({ src, alt, size = 400 }: { src: string | null; alt: string; size?: number | object }) {
  return (
    <Box sx={{ position: "relative", width: size, maxWidth: "100%", aspectRatio: "1", mx: "auto" }}>
      <Box sx={{ position: "absolute", inset: 0, borderRadius: "50%", background: "radial-gradient(circle at 35% 30%, #ffffff, #ece7df 70%, #d9d2c6)",
        boxShadow: "0 30px 60px rgba(0,0,0,.55), inset 0 -6px 14px rgba(0,0,0,.12)" }} />
      <Box sx={{ position: "absolute", inset: "7%", borderRadius: "50%", overflow: "hidden", bgcolor: "#f3eee6", display: "grid", placeItems: "center",
        boxShadow: "inset 0 4px 12px rgba(0,0,0,.18)", color: crimson.red }}>
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element -- dish photos come from the API upload store
          <img src={src} alt={alt} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          <Box sx={{ opacity: 0.55, display: "flex" }}><Icon icon={RiceBowl01Icon} size={120} stroke={1} /></Box>
        )}
      </Box>
      {/* chopsticks */}
      <Box component="svg" viewBox="0 0 620 120" aria-hidden
        sx={{ position: "absolute", width: "122%", left: "-14%", bottom: "16%", transform: "rotate(-12deg)", filter: "drop-shadow(0 8px 6px rgba(0,0,0,.35))", pointerEvents: "none" }}>
        <defs>
          <linearGradient id="bamboo" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#f6ead2" /><stop offset=".55" stopColor="#e6d3ad" /><stop offset="1" stopColor="#c9b184" />
          </linearGradient>
        </defs>
        <path d="M8 44 L610 18 Q616 24 610 30 L8 52 Z" fill="url(#bamboo)" />
        <path d="M8 86 L612 58 Q618 64 612 70 L8 94 Z" fill="url(#bamboo)" />
      </Box>
    </Box>
  );
}
