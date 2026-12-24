import { SPRITES, SPRITE_DATA } from "./ogSprites";

const WIDTH = 1200;
const HEIGHT = 630;
/** 4 bits per pixel plus one filter byte per row. */
const ROW = WIDTH / 2 + 1;

const BACKGROUND = [16, 22, 27];
const INK = [230, 237, 241];
const GREEN = [116, 207, 165];

/** $19,072 below a million, $1.3M above it: longer figures do not fit the picture. */
export function compactUsd(n: number): string {
  if (Math.round(n) < 1e6) return `$${Math.round(n).toLocaleString("en-US")}`;
  const [size, unit] = n >= 999.95e9 ? [1e12, "T"] : n >= 999.95e6 ? [1e9, "B"] : [1e6, "M"]; // rounded first, so never $1000.0M
  return `$${(n / size).toFixed(1)}${unit}`;
}

async function through(data: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(stream)).arrayBuffer());
}

let sprites: Promise<Uint8Array<ArrayBuffer>> | undefined;
const loadSprites = (): Promise<Uint8Array<ArrayBuffer>> =>
  (sprites ??= through(Uint8Array.from(atob(SPRITE_DATA), (c) => c.charCodeAt(0)), new DecompressionStream("deflate")));

/** Copies sprites side by side. x is in bytes (2 pixels). */
function place(canvas: Uint8Array, data: Uint8Array, names: readonly string[], x: number, y: number): void {
  for (const name of names) {
    const sprite = SPRITES[name];
    if (!sprite) continue;
    const [offset, w, h] = sprite;
    for (let row = 0; row < h; row++) {
      canvas.set(data.subarray(offset + row * w, offset + (row + 1) * w), (y + row) * ROW + 1 + x);
    }
    x += w;
  }
}

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});

function chunk(type: string, body: Uint8Array): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(body.length + 12);
  const view = new DataView(out.buffer);
  view.setUint32(0, body.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(body, 8);
  let crc = 0xffffffff;
  for (let i = 4; i < body.length + 8; i++) crc = (CRC_TABLE[(crc ^ (out[i] ?? 0)) & 255] ?? 0) ^ (crc >>> 8);
  view.setUint32(body.length + 8, (crc ^ 0xffffffff) >>> 0);
  return out;
}

function palette(): Uint8Array {
  const mix = (to: number[], step: number): number[] => BACKGROUND.map((b, i) => Math.round(b + (((to[i] ?? 0) - b) * step) / 7));
  return Uint8Array.from([INK, GREEN].flatMap((to) => Array.from({ length: 8 }, (_, step) => mix(to, step))).flat());
}

/** Builds the PNG by copying ready-made glyphs, because the free Workers plan allows about 10 ms of CPU per request. */
export async function previewImage(annualSavings: number | "lean" | "weak"): Promise<Uint8Array<ArrayBuffer>> {
  const data = await loadSprites();
  const canvas = new Uint8Array(ROW * HEIGHT);
  place(canvas, data, ["logo"], 35, 48);
  if (typeof annualSavings === "string") {
    place(canvas, data, ["leanTop"], 35, 180);
    place(canvas, data, [`${annualSavings}Bottom`], 35, 310);
  } else {
    // The digits have empty space above them that would cover the line, so they go first.
    place(canvas, data, [...compactUsd(annualSavings)], 32, 195);
    place(canvas, data, ["saveTop"], 35, 150);
    place(canvas, data, ["saveBottom"], 35, 440);
  }
  place(canvas, data, ["footer"], 35, 545);

  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, WIDTH);
  view.setUint32(4, HEIGHT);
  header.set([4, 3, 0, 0, 0], 8);
  const parts = [
    Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header), chunk("PLTE", palette()), chunk("IDAT", await through(canvas, new CompressionStream("deflate"))), chunk("IEND", new Uint8Array()),
  ];
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}
