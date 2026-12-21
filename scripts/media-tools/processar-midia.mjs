import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ffmpegPath from "ffmpeg-static";
import sharp from "sharp";

// Raiz do repositório, calculada a partir da pasta deste script (scripts/media-tools → ../..)
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const FONTE = path.join(ROOT, "fonte");
const SITE = path.join(ROOT, "alvorada-coffee-web");
const ASSETS = path.join(SITE, "assets");
const FRAMES = path.join(ASSETS, "frames");
const IMG_OUT = path.join(ASSETS, "img");
const CONF = path.join(FONTE, "conferencia");

const TARGET_FRAMES = 160;

fs.mkdirSync(path.join(FRAMES, "desktop"), { recursive: true });
fs.mkdirSync(path.join(FRAMES, "mobile"), { recursive: true });
fs.mkdirSync(IMG_OUT, { recursive: true });
fs.mkdirSync(CONF, { recursive: true });

function clearDir(dir) {
  for (const f of fs.readdirSync(dir)) {
    fs.unlinkSync(path.join(dir, f));
  }
}

async function processLogo() {
  const logoSrc = path.join(FONTE, "logo-original.png");
  const logoOut = path.join(ASSETS, "logo.png");
  const testOut = path.join(CONF, "logo-teste-fundo.png");

  const { data, info } = await sharp(logoSrc)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height, channels } = info;

  // Check if source already carries a real alpha channel
  let zeroAlphaCount = 0;
  for (let i = 0; i < width * height; i++) {
    if (data[i * channels + 3] < 10) zeroAlphaCount++;
  }
  const hasRealTransparency = zeroAlphaCount > width * height * 0.1;

  // Target pure brand gold #C88A4B = rgb(200, 138, 75)
  const targetR = 0xC8;
  const targetG = 0x8A;
  const targetB = 0x4B;

  const outBuf = Buffer.alloc(width * height * 4);

  if (hasRealTransparency) {
    console.log(`Logo already has clean alpha channel (${zeroAlphaCount} transparent px). Recoloring RGB strictly to #C88A4B for zero halo.`);
    for (let i = 0; i < width * height; i++) {
      const a = data[i * channels + 3];
      outBuf[i * 4] = targetR;
      outBuf[i * 4 + 1] = targetG;
      outBuf[i * 4 + 2] = targetB;
      outBuf[i * 4 + 3] = a < 6 ? 0 : a;
    }
  } else {
    // Sample saturated golden ink pixels to find exact ink RGB (ignoring transparent/white bg)
    let sumR = 0, sumG = 0, sumB = 0, count = 0;
    for (let i = 0; i < width * height; i++) {
      const a = data[i * channels + 3];
      if (a < 200) continue;
      const r = data[i * channels];
      const g = data[i * channels + 1];
      const b = data[i * channels + 2];
      const distFromWhite = Math.hypot(255 - r, 255 - g, 255 - b);
      if (distFromWhite > 140) {
        sumR += r; sumG += g; sumB += b; count++;
      }
    }
    const ir = count > 50 ? sumR / count : 196;
    const ig = count > 50 ? sumG / count : 138;
    const ib = count > 50 ? sumB / count : 72;
    console.log(`Logo ink sample (${count} px): rgb(${ir.toFixed(1)}, ${ig.toFixed(1)}, ${ib.toFixed(1)})`);
    const vr = 255 - ir, vg = 255 - ig, vb = 255 - ib;
    const v2 = vr * vr + vg * vg + vb * vb;
    for (let i = 0; i < width * height; i++) {
      const r = data[i * channels];
      const g = data[i * channels + 1];
      const b = data[i * channels + 2];
      const srcA = data[i * channels + 3] / 255;
      let a = ((255 - r) * vr + (255 - g) * vg + (255 - b) * vb) / v2;
      a = Math.max(0, Math.min(1, a)) * srcA;
      if (a < 0.02) a = 0;
      else if (a > 0.96) a = 1;
      outBuf[i * 4] = targetR;
      outBuf[i * 4 + 1] = targetG;
      outBuf[i * 4 + 2] = targetB;
      outBuf[i * 4 + 3] = Math.round(a * 255);
    }
  }

  // Trim transparent borders, resize crisply to 360px high (Retina crispness), pad with 10px transparent margin
  const trimmed = await sharp(outBuf, { raw: { width, height, channels: 4 } })
    .trim({ threshold: 1 })
    .resize({ height: 340, fit: "inside", kernel: "lanczos3" })
    .extend({
      top: 10,
      bottom: 10,
      left: 10,
      right: 10,
      background: { r: targetR, g: targetG, b: targetB, alpha: 0 },
    })
    .png({ compressionLevel: 9 })
    .toBuffer();

  fs.writeFileSync(logoOut, trimmed);
  const meta = await sharp(trimmed).metadata();
  console.log(`Saved zero-halo logo: ${logoOut} (${meta.width}x${meta.height}, ${trimmed.length} bytes)`);

  // Also create visual verification composite on #14110F
  const compLogo = await sharp(trimmed)
    .resize({ width: 700, height: 340, fit: "inside" })
    .toBuffer();
  await sharp({
    create: { width: 800, height: 420, channels: 4, background: "#14110F" },
  })
    .composite([{ input: compLogo, gravity: "centre" }])
    .png()
    .toFile(testOut);
  console.log(`Saved logo background test: ${testOut}`);

  // Dark espresso variant (#14110F) for the warm crema wavy header, reusing exact alpha channel
  const darkR = 0x14, darkG = 0x11, darkB = 0x0F;
  const darkBuf = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    darkBuf[i * 4] = darkR;
    darkBuf[i * 4 + 1] = darkG;
    darkBuf[i * 4 + 2] = darkB;
    darkBuf[i * 4 + 3] = outBuf[i * 4 + 3];
  }
  const logoDarkOut = path.join(ASSETS, "logo-escuro.png");
  const testDarkOut = path.join(CONF, "logo-teste-onda.png");
  const darkTrimmed = await sharp(darkBuf, { raw: { width, height, channels: 4 } })
    .trim({ threshold: 1 })
    .resize({ height: 340, fit: "inside", kernel: "lanczos3" })
    .extend({
      top: 10,
      bottom: 10,
      left: 10,
      right: 10,
      background: { r: darkR, g: darkG, b: darkB, alpha: 0 },
    })
    .png({ compressionLevel: 9 })
    .toBuffer();
  fs.writeFileSync(logoDarkOut, darkTrimmed);
  const darkMeta = await sharp(darkTrimmed).metadata();
  console.log(`Saved dark zero-halo logo: ${logoDarkOut} (${darkMeta.width}x${darkMeta.height}, ${darkTrimmed.length} bytes)`);

  const compDarkLogo = await sharp(darkTrimmed)
    .resize({ width: 700, height: 340, fit: "inside" })
    .toBuffer();
  await sharp({
    create: { width: 800, height: 420, channels: 4, background: "#DAB588" },
  })
    .composite([{ input: compDarkLogo, gravity: "centre" }])
    .png()
    .toFile(testDarkOut);
  console.log(`Saved dark logo crema test: ${testDarkOut}`);
}

function probeVideo(videoPath) {
  let stderr = "";
  try {
    execFileSync(ffmpegPath, ["-i", videoPath], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  } catch (err) {
    stderr = err.stderr || "";
  }
  const durMatch = stderr.match(/Duration:\s*(\d+):(\d+):([\d.]+)/);
  const dimMatch = stderr.match(/Stream #.*Video:.*?(\d{2,5})x(\d{2,5})/);
  const duration = durMatch
    ? parseInt(durMatch[1], 10) * 3600 + parseInt(durMatch[2], 10) * 60 + parseFloat(durMatch[3])
    : 8.0;
  const width = dimMatch ? parseInt(dimMatch[1], 10) : 1280;
  const height = dimMatch ? parseInt(dimMatch[2], 10) : 720;
  return { duration, width, height };
}

function extractFrames() {
  const videoPath = path.join(FONTE, "abertura-bruta.mp4");
  const { duration, width, height } = probeVideo(videoPath);
  const fps = Number((TARGET_FRAMES / duration).toFixed(4));
  console.log(`Video: ${width}x${height}, ${duration.toFixed(3)}s -> target ${TARGET_FRAMES} frames @ ${fps} fps`);

  const desktopDir = path.join(FRAMES, "desktop");
  const mobileDir = path.join(FRAMES, "mobile");
  clearDir(desktopDir);
  clearDir(mobileDir);

  // Check if ffmpeg-static has libwebp encoder
  let hasWebp = false;
  try {
    const encoders = execFileSync(ffmpegPath, ["-encoders"], { encoding: "utf8" });
    hasWebp = /libwebp/i.test(encoders);
  } catch {}
  console.log(`ffmpeg libwebp available: ${hasWebp}`);

  if (hasWebp) {
    execFileSync(ffmpegPath, [
      "-y", "-v", "error", "-i", videoPath,
      "-vf", `fps=${fps},scale='min(1920,iw)':-2:flags=lanczos`,
      "-an", "-c:v", "libwebp", "-lossless", "0", "-quality", "78", "-preset", "photo",
      path.join(desktopDir, "f_%04d.webp"),
    ], { stdio: "inherit" });

    execFileSync(ffmpegPath, [
      "-y", "-v", "error", "-i", videoPath,
      "-vf", `fps=${fps},scale=-2:'min(854,ih)':flags=lanczos`,
      "-an", "-c:v", "libwebp", "-lossless", "0", "-quality", "68", "-preset", "photo",
      path.join(mobileDir, "f_%04d.webp"),
    ], { stdio: "inherit" });
  } else {
    throw new Error("libwebp encoder not found in ffmpeg-static");
  }

  // Ensure exact identical count between desktop & mobile
  let dFiles = fs.readdirSync(desktopDir).filter((f) => f.endsWith(".webp")).sort();
  let mFiles = fs.readdirSync(mobileDir).filter((f) => f.endsWith(".webp")).sort();
  const minCount = Math.min(dFiles.length, mFiles.length);
  while (dFiles.length > minCount) {
    const extra = dFiles.pop();
    fs.unlinkSync(path.join(desktopDir, extra));
  }
  while (mFiles.length > minCount) {
    const extra = mFiles.pop();
    fs.unlinkSync(path.join(mobileDir, extra));
  }

  // Poster: frame 1 as high-quality JPG
  execFileSync(ffmpegPath, [
    "-y", "-v", "error", "-i", videoPath,
    "-vf", "scale='min(1920,iw)':-2:flags=lanczos",
    "-frames:v", "1", "-q:v", "3",
    path.join(FRAMES, "poster.jpg"),
  ], { stdio: "inherit" });

  // Final sharp cup/crema frame at 7.5s
  const cremaTime = Math.min(duration - 0.15, 7.5).toFixed(2);
  const cremaTmp = path.join(CONF, "crema-final-raw.png");
  execFileSync(ffmpegPath, [
    "-y", "-v", "error", "-ss", cremaTime, "-i", videoPath,
    "-frames:v", "1",
    cremaTmp,
  ], { stdio: "inherit" });

  const deskBytes = dFiles.reduce((acc, f) => acc + fs.statSync(path.join(desktopDir, f)).size, 0);
  const mobBytes = mFiles.reduce((acc, f) => acc + fs.statSync(path.join(mobileDir, f)).size, 0);
  console.log(`Extracted ${minCount} frames | desktop: ${(deskBytes / 1e6).toFixed(2)} MB | mobile: ${(mobBytes / 1e6).toFixed(2)} MB`);

  return { total: minCount, cremaTmp };
}

async function optimizeImages(cremaTmp, totalFrames) {
  // Read desktop frame 1 dimensions for frames.json
  const firstFrameMeta = await sharp(path.join(FRAMES, "desktop", "f_0001.webp")).metadata();
  fs.writeFileSync(
    path.join(FRAMES, "frames.json"),
    JSON.stringify(
      {
        total: totalFrames,
        largura: firstFrameMeta.width,
        altura: firstFrameMeta.height,
        desktop: "assets/frames/desktop/f_{n}.webp",
        mobile: "assets/frames/mobile/f_{n}.webp",
      },
      null,
      2
    ) + "\n"
  );

  // Optimize crema-final.webp
  await sharp(cremaTmp)
    .resize({ width: 1600, withoutEnlargement: true })
    .webp({ quality: 84 })
    .toFile(path.join(IMG_OUT, "crema-final.webp"));
  console.log(`Saved crema-final.webp`);

  // Optimize the 3 generated photos
  const map = [
    { src: "espaco-raw", dst: "espaco.webp", maxW: 1920 },
    { src: "cardapio-raw", dst: "cardapio.webp", maxW: 1200 },
    { src: "metodos-raw", dst: "metodos.webp", maxW: 1200 },
  ];
  const fotosDir = path.join(FONTE, "fotos");
  const allFotos = fs.existsSync(fotosDir) ? fs.readdirSync(fotosDir) : [];

  for (const item of map) {
    const match = allFotos.find((f) => f.startsWith(item.src) && /\.(png|jpe?g|webp)$/i.test(f));
    if (!match) {
      console.log(`[SKIP] ${item.src} not found yet in ${fotosDir}`);
      continue;
    }
    const srcPath = path.join(fotosDir, match);
    const dstPath = path.join(IMG_OUT, item.dst);
    await sharp(srcPath)
      .resize({ width: item.maxW, withoutEnlargement: true })
      .webp({ quality: 84 })
      .toFile(dstPath);
    const meta = await sharp(dstPath).metadata();
    const sizeKB = (fs.statSync(dstPath).size / 1024).toFixed(0);
    console.log(`Optimized ${match} -> ${item.dst} (${meta.width}x${meta.height}, ${sizeKB} KB)`);
  }
}

async function main() {
  const mode = process.argv[2] || "all";
  if (mode === "all" || mode === "logo") {
    await processLogo();
  }
  let total = TARGET_FRAMES;
  let cremaTmp = path.join(CONF, "crema-final-raw.png");
  if (mode === "all" || mode === "frames") {
    const res = extractFrames();
    total = res.total;
    cremaTmp = res.cremaTmp;
  } else if (fs.existsSync(path.join(FRAMES, "frames.json"))) {
    total = JSON.parse(fs.readFileSync(path.join(FRAMES, "frames.json"), "utf8")).total;
  }
  if (mode === "all" || mode === "images") {
    await optimizeImages(cremaTmp, total);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
