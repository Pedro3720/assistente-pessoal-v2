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

export function resolveBackground(a: Appearance): ResolvedBackground {
  if (a.mode === "color") return { kind: "color", css: colorCss(a.color) };
  if (a.preset === "custom") {
    return { kind: "image", src: a.customUrl ?? presetSrc("lago") };
  }
  return { kind: "image", src: presetSrc(a.preset) };
}
