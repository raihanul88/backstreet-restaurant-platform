"use client";

import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";

/** Hugeicons wrapper so every icon shares sizing and inherits currentColor. */
export default function Icon({ icon, size = 22, stroke = 1.8, className }: { icon: IconSvgElement; size?: number; stroke?: number; className?: string }) {
  return <HugeiconsIcon icon={icon} size={size} strokeWidth={stroke} color="currentColor" className={className} />;
}
