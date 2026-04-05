import { RentalListing } from '../../types';
import { logger } from '../../config/logger';
import { IScraper } from './index';
import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import * as cheerio from 'cheerio';

puppeteer.use(StealthPlugin());

interface ScraperOptions {
  city: string;
  headless?: boolean;
  timeout?: number;
}

/**
 * Kijiji scraper for Canadian rental listings
 * Kijiji doesn't use Cloudflare, making it easier to scrape
 */
export class KijiijiScraper implements IScraper {
  private browser: any = null;

  /**
   * Initialize Puppeteer browser
   */
  private async initBrowser(): Promise<void> {
    if (!this.browser) {
      this.browser = await puppeteer.launch({
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-blink-features=AutomationControlled',
        ],
      });
    }
  }

  /**
   * Close browser
   */
  async close(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }

  /**
   * Scrape Kijiji for rental listings
   */
  async scrapeCity(options: ScraperOptions): Promise<RentalListing[]> {
    const { city, timeout = 30000 } = options;

    let page = null;
    try {
      await this.initBrowser();

      const url = `https://www.kijiji.ca/b-apartments-condos/${city}/`;
      logger.info({ city, url }, 'Starting Kijiji scrape');

      page = await this.browser.newPage();
      page.setDefaultTimeout(timeout);

      // Set realistic viewport and user agent
      await page.setViewport({ width: 1920, height: 1080 });
      await page.setUserAgent(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      );

      // Navigate to Kijiji listings page
      try {
        await page.goto(url, { waitUntil: 'networkidle2', timeout });
      } catch (err) {
        logger.warn({ city }, 'Page load timeout, proceeding with available content');
      }

      logger.info({ city }, 'Page loaded successfully');

      // Wait for listings to load
      try {
        await page.waitForSelector('div[data-feature-group-name="Item"]', { timeout: 10000 });
      } catch (err) {
        logger.warn({ city }, 'Listings not found, proceeding with available content');
      }

      // Get page HTML
      const html = await page.content();
      await page.close();
      page = null;

      // Parse HTML
      const listings = this.parseListings(html, city);
      logger.info({ city, count: listings.length }, 'Listings parsed successfully');

      return listings;
    } catch (err) {
      logger.error({ err, city }, 'Error scraping Kijiji');
      throw err;
    } finally {
      if (page) {
        await page.close().catch(() => {});
      }
    }
  }

  /**
   * Parse HTML and extract listings
   */
  private parseListings(html: string, city: string): RentalListing[] {
    const $ = cheerio.load(html);
    const listings: RentalListing[] = [];

    // Kijiji listing selectors
    const selectors = [
      'div[data-feature-group-name="Item"]',
      'li.search-item',
      'article.listing',
    ];

    let $listings: any = null;
    for (const selector of selectors) {
      $listings = $(selector);
      if ($listings.length > 0) {
        logger.debug({ selector, count: $listings.length }, 'Found listings with selector');
        break;
      }
    }

    if (!$listings || $listings.length === 0) {
      logger.warn({ city }, 'No listings found in HTML');
      return [];
    }

    $listings.each((idx: number, element: any) => {
      try {
        const $elem = $(element);
        const listing = this.extractListingData($elem, city);
        if (listing) {
          listings.push(listing);
        }
      } catch (err) {
        logger.debug({ err, index: idx }, 'Error parsing individual listing');
      }
    });

    return listings;
  }

  /**
   * Extract data from a single listing element
   */
  private extractListingData($element: any, city: string): RentalListing | null {
    try {
      // Extract title/link
      const $titleLink = $element.find('a.title, h2 a, a[data-vip-feature-name="Title"]').first();
      const title = $titleLink.text().trim();
      const link = $titleLink.attr('href');

      if (!title || !link) {
        return null;
      }

      // Extract price
      const priceText = $element
        .find('.price, span[data-testid="price"], [aria-label*="$"]')
        .first()
        .text()
        .trim();
      const price = this.extractPrice(priceText);

      if (!price) {
        return null;
      }

      // Extract location
      const location =
        $element.find('.location, span.address, [data-testid="location"]').first().text().trim() || city;

      // Extract bedrooms from title or description
      const textContent = `${title} ${$element.text()}`;
      const { bedrooms, bathrooms } = this.extractBedroomsBathrooms(textContent);

      // Extract description
      const description = $element.find('.description, p').text().trim() || title;

      // Generate ID
      const listingId = link.split('/').pop()?.replace(/[^0-9]/g, '') || Math.random().toString(36).substr(2, 9);
      const id = `kijiji-${city}-${listingId}`;

      return {
        id,
        title: this.cleanTitle(title),
        price,
        location: location || city,
        bedrooms: bedrooms || 1,
        bathrooms: bathrooms || undefined,
        description: this.cleanDescription(description),
        link: this.normalizeUrl(link),
        postedDate: new Date().toISOString(),
        lastUpdated: new Date().toISOString(),
      };
    } catch (err) {
      logger.debug({ err }, 'Error extracting listing data');
      return null;
    }
  }

  /**
   * Extract price
   */
  private extractPrice(priceText: string): number | null {
    if (!priceText) {
      return null;
    }

    const match = priceText.match(/\$?[\d,]+/);
    if (match) {
      const priceStr = match[0].replace(/[$,]/g, '');
      const price = parseInt(priceStr, 10);
      return isNaN(price) ? null : price;
    }

    return null;
  }

  /**
   * Extract bedrooms and bathrooms
   */
  private extractBedroomsBathrooms(text: string): { bedrooms: number | null; bathrooms: number | null } {
    let bedrooms: number | null = null;
    let bathrooms: number | null = null;

    // Find bedroom count
    const brMatch = text.match(/(\d+)\s*(?:bed|br|bedroom)/i);
    if (brMatch) {
      bedrooms = parseInt(brMatch[1], 10);
    }

    // Find bathroom count
    const baMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:bath|ba|bathroom)/i);
    if (baMatch) {
      bathrooms = parseFloat(baMatch[1]);
    }

    return { bedrooms, bathrooms };
  }

  /**
   * Normalize URL to absolute
   */
  private normalizeUrl(url: string): string {
    if (url.startsWith('http')) {
      return url;
    }
    if (url.startsWith('/')) {
      return `https://www.kijiji.ca${url}`;
    }
    return `https://www.kijiji.ca/${url}`;
  }

  /**
   * Clean title
   */
  private cleanTitle(title: string): string {
    return title.replace(/\s+/g, ' ').trim().substring(0, 200);
  }

  /**
   * Clean description
   */
  private cleanDescription(description: string): string {
    return description.replace(/\s+/g, ' ').trim().substring(0, 1000);
  }
}

export const kijiijiScraper = new KijiijiScraper();
