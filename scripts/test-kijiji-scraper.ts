#!/usr/bin/env ts-node
import chalk from 'chalk';
import { KijiijiScraper } from '../src/services/scrapers/kijiijiScraper';

const args = process.argv.slice(2);
const cityArg = args.find((arg) => arg.startsWith('--city=')) || args[args.indexOf('--city') + 1];
const city = cityArg?.replace('--city=', '') || 'ottawa';

console.log(
  chalk.cyan(
    '═══════════════════════════════════════════════════════\n' +
      '🏪 Kijiji Scraper Test - ' +
      city.toUpperCase() +
      '\n' +
      '═══════════════════════════════════════════════════════\n'
  )
);

(async () => {
  const scraper = new KijiijiScraper();

  try {
    console.log(chalk.yellow(`⏳ Scraping Kijiji listings for ${city}...`));
    console.log(chalk.gray('   (This may take 30-60 seconds with browser rendering)\n'));

    const listings = await scraper.scrapeCity({ city });

    console.log(chalk.green('✅ Scraping completed!\n'));
    console.log(chalk.cyan('📊 Results:'));
    console.log(chalk.gray(`   Total listings found: ${listings.length}\n`));

    if (listings.length > 0) {
      console.log(chalk.cyan('📋 Sample listings:\n'));

      // Show first 3 listings
      listings.slice(0, 3).forEach((listing, idx) => {
        console.log(chalk.yellow(`${idx + 1}. ${listing.title}`));
        console.log(chalk.gray(`   Price: $${listing.price.toLocaleString()}`));
        console.log(chalk.gray(`   Bedrooms: ${listing.bedrooms}`));
        console.log(chalk.gray(`   Location: ${listing.location}`));
        console.log(chalk.gray(`   Link: ${listing.link}`));
        console.log();
      });

      console.log(chalk.cyan('📈 Summary:'));
      const avgPrice = Math.round(
        listings.reduce((sum, l) => sum + l.price, 0) / listings.length
      );
      const avgBeds = (listings.reduce((sum, l) => sum + l.bedrooms, 0) / listings.length).toFixed(1);
      console.log(chalk.gray(`   Average Price: $${avgPrice.toLocaleString()}`));
      console.log(chalk.gray(`   Average Bedrooms: ${avgBeds}`));
    } else {
      console.log(chalk.yellow('⚠️  No listings found. Kijiji may have changed their structure.'));
    }

    console.log(
      chalk.cyan(
        '\n═══════════════════════════════════════════════════════\n' +
          '✨ Test complete! Data is normalized and ready for analysis.\n' +
          '═══════════════════════════════════════════════════════\n'
      )
    );

    // JSON output
    if (process.argv.includes('--json')) {
      console.log('\n📄 JSON Output:\n');
      console.log(JSON.stringify(listings, null, 2));
    }

    await scraper.close();
    process.exit(0);
  } catch (err: any) {
    console.log(chalk.red('❌ Error during scraping:'));
    console.log(chalk.red(err.message));
    console.log(chalk.gray(err.stack));

    await scraper.close();
    process.exit(1);
  }
})();
