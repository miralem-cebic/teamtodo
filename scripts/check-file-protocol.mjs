// Build acceptance test: open dist/index.html via file:// in a browser and check that the app
// starts without console errors. The browser is chosen in scripts/browser.mjs.
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { browserCandidates, launchFirstAvailable } from './browser.mjs';

const url = pathToFileURL(resolve('dist/index.html')).href;
const bundled = chromium.executablePath();
const candidates = browserCandidates(process.env, existsSync(bundled) ? bundled : undefined);
let launched;
try {
  launched = await launchFirstAvailable(candidates, (options) => chromium.launch(options), {
    headless: process.env.HEADED ? false : true,
  });
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
const { browser, label } = launched;
// Fixed locale, as in playwright.config.ts: the check looks for the English button text, and the
// app follows the browser language.
const page = await browser.newPage({ locale: 'en-US' });
const problems = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text()}`); });
page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
page.on('requestfailed', (r) => problems.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`));

await page.goto(url);
await page.getByRole('button', { name: 'Choose data folder' }).waitFor({ timeout: 5000 });
const env = await page.evaluate(async () => {
  await document.fonts.ready;
  return {
    protocol: location.protocol,
    secureContext: isSecureContext,
    directoryPicker: typeof showDirectoryPicker === 'function',
    indexedDb: typeof indexedDB !== 'undefined',
    font: document.fonts.check('600 14px "Hanken Grotesk"'),
    fontFamilyUsed: getComputedStyle(document.body).fontFamily.split(',')[0],
    ui: document.querySelector('.onb button')?.textContent ?? null,
  };
});
console.log(`Browser: ${label} ${browser.version()}`);
console.log(env);
console.log(problems.length ? `PROBLEMS:\n${problems.join('\n')}` : 'No console errors or warnings.');
await browser.close();
process.exit(problems.length || !env.directoryPicker || !env.secureContext || !env.font ? 1 : 0);
