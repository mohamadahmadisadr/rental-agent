#!/usr/bin/env ts-node
/**
 * HTML Inspector - Downloads raw HTML from rentals.ca
 */

import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';

async function main() {
  const args = process.argv.slice(2);
  const cityIndex = args.indexOf('--city');

  if (cityIndex === -1 || !args[cityIndex + 1]) {
    console.error('Usage: npx ts-node scripts/inspect-html.ts --city ottawa');
    process.exit(1);
  }

  const city = args[cityIndex + 1];

  console.log('');
  console.log('═══════════════════════════════════════════════════════');
  console.log('🔍 HTML Inspector - ' + city.toUpperCase());
  console.log('═══════════════════════════════════════════════════════');
  console.log('');

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  try {
    const url = 'https://rentals.ca/' + city;
    console.log('⏳ Loading ' + url);
    
    await page.goto(url, { waitUntil: 'load' }).catch(() => {
      // continue on error
    });

    await page.waitForTimeout(3000);
    
    const html = await page.content();

    // Save raw HTML
    const outputDir = path.join(process.cwd(), 'output');
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const htmlFile = path.join(outputDir, 'rentals-ca-' + city + '-raw.html');
    fs.writeFileSync(htmlFile, html);
    console.log('✅ HTML saved to: output/rentals-ca-' + city + '-raw.html');
    console.log('');

    // Basic stats
    const aTagCount = (html.match(/<a[\s>]/g) || []).length;
    const divTagCount = (html.match(/<div[\s>]/g) || []).length;
    const nextDataMatch = html.includes('__NEXT_DATA__');

    console.log('📊 Page Stats:');
    console.log('   <a> tags: ' + aTagCount);
    console.log('   <div> tags: ' + divTagCount);
    console.log('   Next.js detected: ' + (nextDataMatch ? 'Yes' : 'No'));
    console.log('');

    console.log('📝 Next Steps:');
    console.log('   1. Open the HTML file in a web browser');
    console.log('   2. Use browser dev tools to inspect listing elements');
    console.log('   3. Find the CSS class or data-* attribute');
    console.log('   4. Update selectors in rentalsCaScraper.ts');
    console.log('');

    console.log('═══════════════════════════════════════════════════════');
  } catch (err) {
    console.error('Error:', err instanceof Error ? err.message : String(err));
    process.exit(1);
  } finally {
    await browser.close();
  }
}

main();
