import type { Appearance, PhotoPreset } from "./schema";

export type ResolvedBackground = { kind: "image"; src: string } | { kind: "color"; css: string };

export function presetSrc(key: PhotoPreset): string {
  return `/backgrounds/${key}.webp`;
}

export function presetThumb(key: PhotoPreset): string {
  return `/backgrounds/${key}-thumb.webp`;
}

export function colorCss(hex: string): string {
  return `radial-gradient(120% 80% at 20% 0%, ${hex}, color-mix(in srgb, ${hex} 82%, #000))`;
}

/** Automático pela hora (Brasília): antes das 11h manhã, antes das 17h tarde, depois noite. */
export function autoPreset(hour: number): PhotoPreset {
  return hour < 11 ? "manha" : hour < 17 ? "tarde" : "noite";
}

export function resolveBackground(a: Appearance, hour: number): ResolvedBackground {
  if (a.mode === "color") return { kind: "color", css: colorCss(a.color) };
  if (a.auto) return { kind: "image", src: presetSrc(autoPreset(hour)) };
  if (a.preset === "custom") {
    return { kind: "image", src: a.customUrl ?? presetSrc("lago") };
  }
  return { kind: "image", src: presetSrc(a.preset) };
}
