import { chromium } from 'playwright';
import { mkdir, readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const dest = 'docs/store';
await mkdir(dest, { recursive: true });
const svg = await readFile('assets/brand/feature.svg', 'utf8');
const type = await readFile(
  'node_modules/@expo-google-fonts/nunito/900Black/Nunito_900Black.ttf',
  'base64',
);
function renderIcon(source, pixels, file, canvas, matte = 'none') {
  const svg = execFileSync('rsvg-convert', [
    '-w',
    String(pixels),
    'assets/brand/' + source + '.svg',
  ]);
  const format = matte === 'none' ? 'png32:' : 'png24:';
  execFileSync(
    'magick',
    [
      'png:-',
      '-trim',
      '+repage',
      '-gravity',
      'center',
      '-background',
      matte,
      '-extent',
      canvas + 'x' + canvas,
      '-strip',
      format + 'assets/brand/' + file + '.png',
    ],
    { input: svg },
  );
}
renderIcon('mark', 915, 'icon', 1024, '#ABEDCF');
renderIcon('mark', 730, 'foreground', 1080);
renderIcon('mono', 730, 'monochrome', 1080);
renderIcon('mono', 102, 'notification', 96);
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 500 } });
  await page.setContent(
    '<style>@font-face{font-family:Nunito;font-weight:900;src:url(data:font/ttf;base64,' +
      type +
      ')}body{margin:0}</style>' +
      svg,
  );
  await page.evaluate(() => document.fonts.ready);
  const buffer = await page.screenshot();
  execFileSync('magick', ['png:-', '-strip', 'png24:' + dest + '/feature.png'], { input: buffer });
  execFileSync('magick', [
    'assets/brand/icon.png',
    '-resize',
    '512x512',
    '-strip',
    'png32:' + dest + '/icon.png',
  ]);
  // Launchers on older Android versions use a picture in the pin dialog.
  // Match the widget's initial RemoteViews without including user data.
  const dir = 'modules/flow-widget/android/src/main/res/drawable-xhdpi';
  await mkdir(dir, { recursive: true });
  const mark = await readFile('assets/brand/mark.svg', 'utf8');
  await page.setViewportSize({ width: 560, height: 280 });
  await page.setContent(`
    <style>
      @font-face {font-family:Nunito;font-weight:900;src:url(data:font/ttf;base64,${type})}
      body{margin:0;font:900 26px Nunito}
    </style>
    <svg xmlns="http://www.w3.org/2000/svg" width="560" height="280" viewBox="0 0 560 280">
      <rect width="560" height="280" rx="52" fill="#D5F3E8"/>
      <text x="36" y="62" fill="#245B50">Flow</text>
      <text x="36" y="118" font-size="44" fill="#142F40">Open Today</text>
      <g transform="translate(413,22)">${mark}</g>
      <rect x="16" y="168" width="528" height="96" rx="36" fill="#142F40"/>
      <g fill="none" stroke="#ABEDCF" stroke-linejoin="round" stroke-linecap="round" stroke-width="4">
        <circle cx="64" cy="219" r="17"/><path d="M58 194h12m-6 0v8m0 7v10l7 5m11-25-5 6M500 206l10 10-10 10"/>
      </g>
      <text x="108" y="227" font-size="31" fill="white">Open Focus</text>
    </svg>`);
  await page.evaluate(() => document.fonts.ready);
  const preview = await page.screenshot({ omitBackground: true });
  execFileSync('magick', ['png:-', '-strip', 'png32:' + dir + '/flow_widget_preview.png'], {
    input: preview,
  });
} finally {
  await browser.close();
}
