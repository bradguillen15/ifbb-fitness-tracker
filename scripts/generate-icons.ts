/**
 * Rasterizes src/app/icon.svg into the PWA icons. Run with `pnpm icons` and commit the output.
 * The maskable variant is full-bleed (no rounded corners): the OS applies its own mask, and the
 * kettlebell already sits inside the 80% safe zone.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const render = (svg: string, size: number) =>
  sharp(Buffer.from(svg), { density: 384 }).resize(size, size).png().toBuffer();

/** An ICO container that embeds PNG images (supported by every current browser). */
function buildIco(images: { size: number; data: Buffer }[]): Buffer {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = 6 + 16 * images.length;
  const entries = images.map(({ size, data }) => {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size, 0);
    entry.writeUInt8(size, 1);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += data.length;
    return entry;
  });
  return Buffer.concat([header, ...entries, ...images.map((i) => i.data)]);
}

async function main() {
  const source = await readFile(path.join(root, "src/app/icon.svg"), "utf8");
  const maskableSource = source.replace('rx="112"', 'rx="0"');
  await mkdir(path.join(root, "public/icons"), { recursive: true });
  await writeFile(path.join(root, "public/icons/icon-192.png"), await render(source, 192));
  await writeFile(path.join(root, "public/icons/icon-512.png"), await render(source, 512));
  await writeFile(path.join(root, "public/icons/icon-maskable-512.png"), await render(maskableSource, 512));
  await writeFile(path.join(root, "src/app/apple-icon.png"), await render(maskableSource, 180));
  await writeFile(
    path.join(root, "src/app/favicon.ico"),
    buildIco(await Promise.all([32, 48].map(async (size) => ({ size, data: await render(source, size) })))),
  );
  console.log("icons generated");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
