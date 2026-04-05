#!/usr/bin/env ts-node
import chalk from 'chalk';
import { DemoScraper } from '../src/services/scrapers/demoScraper';

const args = process.argv.slice(2);
const cityArg = args.find((arg) => arg.startsWith('--city=')) || args[args.indexOf('--city') + 1];
const city = cityArg?.replace('--city=', '') || 'ottawa';

console.log(
  chalk.cyan(
    '═══════════════════════════════════════════════════════\n' +
      '📊 Demo Scraper Test - ' +
      city.toUpperCase() +
      '\n' +
      '═══════════════════════════════════════════════════════\n'
  )
);

(async () => {
  const scraper = new DemoScraper();

  try {
    console.log(chalk.yellow(`⏳ Loading demo rental listings for ${city}...`));
    console.log(chalk.gray('   (Using realistic test data)\n'));

    const listings = await scraper.scrapeCity({ city });

    console.log(chalk.green('✅ Demo data loaded!\n'));
    console.log(chalk.cyan('📊 Results:'));
    console.log(chalk.gray(`   Total listings: ${listings.length}\n`));

    if (listings.length > 0) {
      console.log(chalk.cyan('📋 All listings:\n'));

      listings.forEach((listing, idx) => {
        console.log(chalk.yellow(`${idx + 1}. ${listing.title}`));
        console.log(chalk.gray(`   Price: $${listing.price.toLocaleString()}/month`));
        console.log(chalk.gray(`   Bedrooms: ${listing.bedrooms}, Bathrooms: ${listing.bathrooms || 'N/A'}`));
        console.log(chalk.gray(`   Location: ${listing.location}`));
        if (listing.contact?.email) {
          console.log(chalk.gray(`   Contact: ${listing.contact.email}`));
        }
        console.log();
      });

      console.log(chalk.cyan('📈 Summary:'));
      const avgPrice = Math.round(
        listings.reduce((sum, l) => sum + l.price, 0) / listings.length
      );
      const avgBeds = (listings.reduce((sum, l) => sum + l.bedrooms, 0) / listings.length).toFixed(1);
      const minPrice = Math.min(...listings.map((l) => l.price));
      const maxPrice = Math.max(...listings.map((l) => l.price));

      console.log(chalk.gray(`   Average Price: $${avgPrice.toLocaleString()}/month`));
      console.log(chalk.gray(`   Price Range: $${minPrice.toLocaleString()} - $${maxPrice.toLocaleString()}`));
      console.log(chalk.gray(`   Average Bedrooms: ${avgBeds}`));
    }

    console.log(
      chalk.cyan(
        '\n═══════════════════════════════════════════════════════\n' +
          '✨ Ready to test with ranking and Telegram alerts!\n' +
          '\nNext step: POST to /api/rank with send_alerts: true\n' +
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
    console.log(chalk.red('❌ Error:'));
    console.log(chalk.red(err.message));
    console.log(chalk.gray(err.stack));

    await scraper.close();
    process.exit(1);
  }
})();
