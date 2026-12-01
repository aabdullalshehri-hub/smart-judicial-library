// يصدّر docs/video/promo.html إلى لقطات متتالية ثم إلى MP4 عمودي 1080×1920.
//
//   node docs/video/render.mjs <مجلد-اللقطات> [--stills 3,8,15]   لقطات معاينة عند ثوانٍ محددة
//   node docs/video/render.mjs <مجلد-اللقطات>                      كل اللقطات (30 لقطة/ثانية، 59 ثانية)
//
// ثم:
//   ffmpeg -framerate 30 -i <مجلد-اللقطات>/%05d.jpg -f lavfi -i anullsrc=r=44100:cl=stereo \
//     -shortest -c:v libx264 -pix_fmt yuv420p -crf 17 -preset slow -movflags +faststart \
//     -c:a aac -b:a 128k docs/video/ksu-law-promo.mp4
//
// يحتاج Playwright مع Chromium و ffmpeg. الحركة كلها CSS، فنوقفها ونضبط زمنها يدوياً لكل لقطة
// حتى يخرج الفيديو ثابت السرعة مهما كانت سرعة الجهاز.
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const FPS = 30;
const DURATION = 59;
const WORKERS = 4;

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const outDir = args[0];
if (!outDir) {
  console.error('usage: node docs/video/render.mjs <frames-dir> [--stills 3,8,15]');
  process.exit(1);
}
fs.mkdirSync(outDir, { recursive: true });
const stillsAt = args.includes('--stills')
  ? args[args.indexOf('--stills') + 1].split(',').map(Number)
  : null;

const browser = await chromium.launch();

async function openPage() {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(path.join(here, 'promo.html')).href, { waitUntil: 'load' });
  await page.evaluate(async () => {
    await document.fonts.ready;
    // حمّل كل الأوزان المستخدمة قبل التصوير حتى لا تتبدل الخطوط أثناء الفيديو
    await Promise.all(['700 40px Amiri', '400 40px Amiri', '400 40px Tajawal', '500 40px Tajawal', '700 40px Tajawal', '800 40px Tajawal']
      .map((f) => document.fonts.load(f, 'جامعة الملك سعود للقانون ١٢٣')));
    window.__anims = document.getAnimations();
    for (const a of window.__anims) a.pause();
  });
  return page;
}

async function shoot(page, seconds, file) {
  await page.evaluate((ms) => { for (const a of window.__anims) a.currentTime = ms; }, seconds * 1000);
  await page.screenshot({ path: file, type: 'jpeg', quality: 95 });
}

if (stillsAt) {
  const page = await openPage();
  const fonts = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family} ${f.weight}`));
  console.log('fonts loaded:', [...new Set(fonts)].join(', ') || 'NONE');
  for (const t of stillsAt) {
    await shoot(page, t, path.join(outDir, `still-${String(t).replace('.', '_')}.jpg`));
  }
  console.log('stills:', stillsAt.join(', '));
} else {
  const total = FPS * DURATION;
  const pages = await Promise.all(Array.from({ length: WORKERS }, openPage));
  let done = 0;
  await Promise.all(pages.map(async (page, w) => {
    for (let i = w; i < total; i += WORKERS) {
      await shoot(page, i / FPS, path.join(outDir, `${String(i).padStart(5, '0')}.jpg`));
      if (++done % 300 === 0) console.log(`${done}/${total}`);
    }
  }));
  console.log(`frames: ${total}`);
}

await browser.close();
