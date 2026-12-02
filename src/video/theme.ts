import type { Theme } from "../shared/types";

export type AccentName = "blue" | "green" | "orange" | "pink" | "purple" | "red" | "yellow";

export interface Tokens {
  background: string;
  surface: string;
  foreground: string;
  textSecondary: string;
  border: string;
  accents: Record<AccentName, string>;
}

const DARK: Tokens = {
  background: "#131315",
  surface: "#1d1d20",
  foreground: "#ececea",
  textSecondary: "#8e8e93",
  border: "#ffffff1f",
  accents: {
    blue: "#72a7ff",
    green: "#5ed492",
    orange: "#ffa04d",
    pink: "#ff7db8",
    purple: "#b08cff",
    red: "#ff7461",
    yellow: "#f2cf5b",
  },
};

export const tokensFor = (_theme: Theme = "dark"): Tokens => DARK;

export const toRgba = (hex: string): [number, number, number, number] => {
  const h = hex.replace("#", "");
  const byte = (i: number) => parseInt(h.slice(i, i + 2), 16) / 255;
  return [byte(0), byte(2), byte(4), h.length >= 8 ? byte(6) : 1];
};

export const mixHex = (a: string, b: string, t: number) => {
  const ca = toRgba(a);
  const cb = toRgba(b);
  const c = ca.map((v, i) => v + (cb[i] - v) * t);
  const hex = (v: number) =>
    Math.round(Math.min(1, Math.max(0, v)) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${hex(c[0])}${hex(c[1])}${hex(c[2])}`;
};
