// Regenerates public/og-image.jpg and public/apple-touch-icon.png.
// Usage: node scripts/generate-images.cjs   (needs Playwright + Chromium)
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const root = path.resolve(__dirname, '..');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto('file://' + path.join(root, 'scripts/og-image.html'));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(root, 'public/og-image.jpg'), type: 'jpeg', quality: 86 });
  // Open the SVG itself (an <img> on an about:blank page can't load file:// URLs).
  const icon = await browser.newPage({ viewport: { width: 180, height: 180 } });
  await icon.goto('file://' + path.join(root, 'public/favicon.svg'));
  await icon.waitForTimeout(200);
  await icon.screenshot({ path: path.join(root, 'public/apple-touch-icon.png') });
  await browser.close();
  console.log('ok');
})();
