import { loadFont as loadGeist } from "@remotion/google-fonts/Geist";
import { loadFont as loadGeistMono } from "@remotion/google-fonts/GeistMono";
import { loadFont as loadGeistPixel } from "@remotion/google-fonts/GeistPixel";

const sans = loadGeist("normal", { weights: ["400", "500"], subsets: ["latin", "latin-ext"] });
const mono = loadGeistMono("normal", { weights: ["400", "500"], subsets: ["latin", "latin-ext"] });
const pixel = loadGeistPixel("normal", { weights: ["400"], subsets: ["latin", "latin-ext"] });

export const fonts = {
  sans: sans.fontFamily,
  mono: mono.fontFamily,
  pixel: pixel.fontFamily,
};
