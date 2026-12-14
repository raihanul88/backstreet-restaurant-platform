"use client";

import Box from "@mui/material/Box";
import { useId } from "react";

/**
 * Original artwork: a coiled Chinese dragon (龙) drawn in SVG, used as a dark relief
 * on both sides of the customer site. Head at the top facing inward, body coiling down,
 * fading out towards the tail.
 *
 * To use a licensed bitmap instead, put it at /public/img/bg-dragon.webp and pass `src`.
 */
export function Dragon({ flip = false }: { flip?: boolean }) {
  const id = useId().replace(/:/g, "");
  const body = "M 250 165 C 340 240, 345 335, 225 385 S 55 480, 120 580 S 335 670, 300 775 S 110 885, 165 1000";

  return (
    <svg viewBox="0 0 420 1000" preserveAspectRatio="xMidYMin meet" width="100%" height="100%"
      style={{ transform: flip ? "scaleX(-1)" : undefined, overflow: "visible" }} aria-hidden>
      <defs>
        {/* fish-scale texture for the body */}
        <pattern id={`scales-${id}`} width="18" height="14" patternUnits="userSpaceOnUse">
          <path d="M0 14 a9 9 0 0 1 18 0 M-9 7 a9 9 0 0 1 18 0 M9 7 a9 9 0 0 1 18 0" fill="none" stroke="#a3242a" strokeWidth="1.4" opacity=".75" />
        </pattern>
        {/* fade the tail out */}
        <linearGradient id={`fade-${id}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="1" />
          <stop offset=".62" stopColor="#fff" stopOpacity=".85" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id={`mask-${id}`}>
          <rect x="-100" y="-100" width="620" height="1200" fill={`url(#fade-${id})`} />
        </mask>
      </defs>

      <g mask={`url(#mask-${id})`} strokeLinecap="round" strokeLinejoin="round">
        {/* dorsal fins / jagged outline */}
        <path d={body} fill="none" stroke="#2a0304" strokeWidth="96" strokeDasharray="5 13" strokeLinecap="butt" opacity=".9" />
        <path d={body} fill="none" stroke="#2a0304" strokeWidth="74" />
        {/* body */}
        <path d={body} fill="none" stroke="#6a0c10" strokeWidth="66" />
        <path d={body} fill="none" stroke={`url(#scales-${id})`} strokeWidth="62" />
        <path d={body} fill="none" stroke="#3a0506" strokeWidth="14" opacity=".55" />
        {/* belly ridge highlight */}
        <path d={body} fill="none" stroke="#9c1f25" strokeWidth="3" strokeDasharray="2 9" opacity=".9" />

        {/* legs with three-toed claws */}
        {[
          { d: "M 300 300 C 345 296, 368 318, 372 350", claw: [372, 350] },
          { d: "M 105 520 C 62 524, 44 548, 42 580", claw: [42, 580] },
          { d: "M 318 730 C 360 728, 380 752, 382 784", claw: [382, 784] },
          { d: "M 140 930 C 98 934, 82 956, 80 985", claw: [80, 985] },
        ].map(({ d, claw: [cx, cy] }, i) => (
          <g key={i}>
            <path d={d} fill="none" stroke="#2a0304" strokeWidth="30" />
            <path d={d} fill="none" stroke="#6a0c10" strokeWidth="22" />
            <path d={`M ${cx - 12} ${cy} q -6 12 2 20 M ${cx} ${cy + 2} q 0 14 8 20 M ${cx + 12} ${cy} q 8 10 4 20`}
              fill="none" stroke="#b02a30" strokeWidth="3.5" />
            {/* elbow flame */}
            <path d={`M ${(cx + 300) / 2} ${cy - 30} q 10 -18 -4 -34 q 18 8 22 26 q 6 -10 2 -22 q 14 14 6 34 z`} fill="#4a0708" opacity={i % 2 ? 0 : 0.9} />
          </g>
        ))}

        {/* flowing mane behind the head */}
        <g fill="#3a0506">
          <path d="M 236 120 q -40 -10 -62 18 q 26 -6 40 6 q -34 6 -44 38 q 22 -14 44 -10 q -26 18 -24 48 q 18 -24 46 -24 z" />
          <path d="M 250 170 q -36 10 -46 44 q 20 -14 40 -8 q -22 22 -12 50 q 12 -26 40 -32 z" />
          <path d="M 228 96 q -30 -26 -66 -16 q 24 4 34 16 q -36 -2 -54 24 q 26 -6 46 2 q -30 12 -36 40 q 24 -20 56 -18 z" />
          <path d="M 262 200 q -10 30 6 56 q 2 -20 16 -28 q -2 24 14 40 q -2 -30 6 -48 z" />
        </g>

        {/* head, facing inward (scaled up around the neck) */}
        <g transform="translate(250 160) scale(1.28) translate(-250 -160)">
          <path d="M 236 160 C 222 128, 232 96, 262 84 L 302 72 C 332 66, 352 70, 368 80 C 377 86, 373 96, 361 98 L 334 102 L 356 116 L 324 116
                   C 340 126, 344 136, 332 142 C 306 146, 288 156, 278 172 Z"
            fill="#6a0c10" stroke="#2a0304" strokeWidth="4" />
          {/* brow ridge and snout wrinkles */}
          <path d="M 278 84 q 14 -12 32 -6 M 318 76 q 10 -4 20 0 M 330 82 q 8 -3 16 0" fill="none" stroke="#b02a30" strokeWidth="3" />
          {/* teeth */}
          <path d="M 336 103 l 4 7 l 4 -7 M 346 104 l 3 6 l 3 -6 M 328 116 l 3 -6 l 3 6" fill="#d9a0a0" stroke="none" opacity=".8" />
          {/* eye */}
          <circle cx="298" cy="92" r="7.5" fill="#2a0304" />
          <circle cx="298" cy="92" r="4" fill="#c8383d" />
          <circle cx="299.5" cy="90.5" r="1.4" fill="#ffd0c0" opacity=".8" />
          {/* antler horns */}
          <path d="M 264 84 C 244 56, 214 42, 182 46 C 210 52, 232 66, 250 92 Z" fill="#7a1015" stroke="#2a0304" strokeWidth="3" />
          <path d="M 212 50 q -6 -18 4 -30 q 0 16 10 26 z M 196 47 q -14 -10 -14 -26 q 10 12 22 18 z" fill="#7a1015" stroke="#2a0304" strokeWidth="2" />
          <path d="M 252 80 C 236 48, 214 30, 190 26 C 214 36, 230 52, 240 84 Z" fill="#5a090c" stroke="#2a0304" strokeWidth="2" />
          {/* long whiskers */}
          <path d="M 364 94 C 398 108, 404 150, 378 172 C 364 184, 370 204, 392 206" fill="none" stroke="#a3242a" strokeWidth="3" />
          <path d="M 332 140 C 352 170, 334 206, 300 210 C 280 212, 270 230, 282 246" fill="none" stroke="#a3242a" strokeWidth="3" />
          {/* chin beard */}
          <path d="M 300 146 q 6 22 -8 40 q 2 -16 -6 -24 q 2 18 -10 30 q 2 -24 -2 -40 z" fill="#3a0506" />
        </g>

        {/* flaming pearl the dragon chases */}
        <g transform="translate(395 250)">
          <circle r="16" fill="#7a1015" stroke="#2a0304" strokeWidth="3" />
          <circle r="7" cx="-4" cy="-4" fill="#a3242a" />
          <path d="M -16 -4 q -14 -14 -4 -30 q 2 12 10 16 q -2 -16 10 -24 q -2 14 6 20 q 6 -10 16 -10 q -8 10 -4 22" fill="none" stroke="#a3242a" strokeWidth="2.5" />
        </g>
      </g>
    </svg>
  );
}

/** Two dragons flanking the centred content, fixed while the page scrolls. */
export default function DragonBackdrop({ src }: { src?: string }) {
  const side = {
    position: "fixed" as const,
    top: { xs: 56, md: 48 },
    height: { xs: "92vh", md: "100vh" },
    width: { xs: 260, sm: 340, md: 420 },
    pointerEvents: "none" as const,
    opacity: { xs: 0.35, md: 0.75 },
    zIndex: 0,
    mixBlendMode: "normal" as const,
  };
  if (src) {
    // Photo/illustration background: fixed, covering the screen, with a crimson veil so text stays readable.
    return (
      <Box aria-hidden sx={{ position: "fixed", inset: 0, zIndex: 0, pointerEvents: "none" }}>
        <Box sx={{ position: "absolute", inset: 0, background: `url(${src}) center 30% / cover no-repeat`, opacity: { xs: 0.4, md: 0.5 } }} />
        <Box sx={{ position: "absolute", inset: 0,
          background: [
            "radial-gradient(ellipse 60% 70% at 50% 45%, rgba(40, 4, 5, .25), rgba(40, 4, 5, .65) 100%)",
            "linear-gradient(180deg, rgba(42, 4, 5, .55) 0%, rgba(42, 4, 5, .2) 35%, rgba(42, 4, 5, .45) 70%, rgba(26, 2, 3, .9) 100%)",
          ].join(",") }} />
      </Box>
    );
  }
  return (
    <>
      {/* left dragon faces right (into the page); right dragon is its mirror image */}
      <Box aria-hidden sx={{ ...side, left: { xs: -120, md: "calc(50% - 760px)" } }}><Dragon /></Box>
      <Box aria-hidden sx={{ ...side, right: { xs: -120, md: "calc(50% - 760px)" } }}><Dragon flip /></Box>
    </>
  );
}
