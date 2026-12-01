// يصدّر صفحات الفيديو إلى لقطات متتالية ثم إلى MP4 عمودي 1080×1920.
//
//   node docs/video/render.mjs <مجلد-اللقطات> [--page promo|tour] [--stills 3,8,15]
//
//   promo  الموشن جرافيك  docs/video/promo.html   (59 ثانية)
//   tour   الجولة ثلاثية الأبعاد  docs/tour/index.html  (60 ثانية)
//
// بدون --stills تُصدَّر كل اللقطات (30 لقطة/ثانية)، ثم:
//   ffmpeg -framerate 30 -i <مجلد-اللقطات>/%05d.jpg -f lavfi -i anullsrc=r=44100:cl=stereo \
//     -shortest -c:v libx264 -pix_fmt yuv420p -crf 18 -preset slow -movflags +faststart \
//     -c:a aac -b:a 128k <الناتج>.mp4
//
// يحتاج Playwright مع Chromium و ffmpeg. الصفحات تُخدَّم من مجلد docs عبر عنوان محلي وهمي
// (لأن وحدات JavaScript لا تُحمَّل من file://)، والزمن يُضبط يدوياً لكل لقطة حتى يخرج الفيديو
// ثابت السرعة مهما كانت سرعة الجهاز.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const FPS = 30;
const PAGES = {
  promo: { url: 'video/promo.html', duration: 59, workers: 4 },
  tour: { url: 'tour/index.html?capture=1', duration: 60, workers: 3 },
};
const ORIGIN = 'http://video.local/';

const docsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const outDir = args[0];
const pageName = opt('--page') ?? 'promo';
const spec = PAGES[pageName];
if (!outDir || outDir.startsWith('--') || !spec) {
  console.error('usage: node docs/video/render.mjs <frames-dir> [--page promo|tour] [--stills 3,8,15]');
  process.exit(1);
}
fs.mkdirSync(outDir, { recursive: true });
const stillsAt = opt('--stills')?.split(',').map(Number) ?? null;

// WebGL بالتصيير البرمجي حتى يعمل على أجهزة بلا بطاقة رسوم
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'],
});

async function openPage() {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.error('page error:', e.message));
  await page.route(`${ORIGIN}**`, (route) => {
    const file = path.join(docsDir, decodeURIComponent(new URL(route.request().url()).pathname));
    if (!file.startsWith(docsDir) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
    return route.fulfill({ path: file });
  });
  await page.goto(ORIGIN + spec.url, { waitUntil: 'load' });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(['700 40px Amiri', '400 40px Amiri', '400 40px Tajawal', '500 40px Tajawal', '700 40px Tajawal', '800 40px Tajawal']
      .map((f) => document.fonts.load(f, 'جامعة الملك سعود للقانون ١٢٣')));
    if (!document.querySelector('script[type=module]')) {
      // صفحة CSS فقط: نوقف الحركة ونعرّف الانتقال الزمني هنا
      const anims = document.getAnimations();
      for (const a of anims) a.pause();
      window.__seek = (ms) => { for (const a of anims) a.currentTime = ms; };
      window.__ready = true;
    }
  });
  await page.waitForFunction('window.__ready === true', null, { timeout: 60000 });
  return page;
}

async function shoot(page, seconds, file) {
  await page.evaluate((ms) => window.__seek(ms), seconds * 1000);
  await page.screenshot({ path: file, type: 'jpeg', quality: 95 });
}

if (stillsAt) {
  const page = await openPage();
  const started = Date.now();
  for (const t of stillsAt) await shoot(page, t, path.join(outDir, `still-${String(t).replace('.', '_')}.jpg`));
  console.log(`stills: ${stillsAt.join(', ')}  (${Math.round((Date.now() - started) / stillsAt.length)} ms each)`);
} else {
  const total = FPS * spec.duration;
  const pages = await Promise.all(Array.from({ length: spec.workers }, openPage));
  let done = 0;
  await Promise.all(pages.map(async (page, w) => {
    for (let i = w; i < total; i += spec.workers) {
      await shoot(page, i / FPS, path.join(outDir, `${String(i).padStart(5, '0')}.jpg`));
      if (++done % 300 === 0) console.log(`${done}/${total}`);
    }
  }));
  console.log(`frames: ${total}`);
}

await browser.close();
