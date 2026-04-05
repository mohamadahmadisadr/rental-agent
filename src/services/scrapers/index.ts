import { RentalListing } from '../../types';

/**
 * Base interface for all scrapers
 * This allows us to easily add new scrapers for different websites
 */
export interface IScraper {
  scrapeCity(options: { city: string; timeout?: number }): Promise<RentalListing[]>;
  close(): Promise<void>;
}

/**
 * Supported scraper sources
 */
export enum ScraperSource {
  DEMO = 'demo',
  KIJIJI = 'kijiji',
  AIRBNB = 'airbnb',
}

/**
 * Scraper factory for creating scrapers by source
 */
export class ScraperFactory {
  static async createScraper(source: ScraperSource): Promise<IScraper> {
    switch (source) {
      case ScraperSource.DEMO:
        const { DemoScraper } = await import('./demoScraper');
        return new DemoScraper();
      case ScraperSource.KIJIJI:
        const { KijiijiScraper } = await import('./kijiijiScraper');
        return new KijiijiScraper();
      default:
        throw new Error(`Unsupported scraper source: ${source}`);
    }
  }
}

/**
 * Data normalizer for handling different scraper data formats
 */
export class ListingNormalizer {
  /**
   * Normalize raw listing data to standard RentalListing format
   */
  static normalize(data: any): RentalListing {
    return {
      id: data.id || generateId(),
      title: (data.title || '').substring(0, 200),
      price: parseInt(data.price, 10) || 0,
      location: data.location || 'Unknown',
      bedrooms: parseInt(data.bedrooms, 10) || 1,
      bathrooms: data.bathrooms ? parseFloat(data.bathrooms) : undefined,
      sqft: data.sqft ? parseInt(data.sqft, 10) : undefined,
      description: (data.description || '').substring(0, 2000),
      link: data.link || '',
      contact: data.contact || undefined,
      amenities: Array.isArray(data.amenities) ? data.amenities : undefined,
      postedDate: data.postedDate || new Date().toISOString(),
      lastUpdated: data.lastUpdated || new Date().toISOString(),
    };
  }

  /**
   * Normalize multiple listings
   */
  static normalizeMany(listings: any[]): RentalListing[] {
    return listings.map((listing) => this.normalize(listing));
  }

  /**
   * Validate a listing has required fields
   */
  static validate(listing: RentalListing): boolean {
    return (
      !!listing.id &&
      !!listing.title &&
      !isNaN(listing.price) &&
      listing.price > 0 &&
      !!listing.location &&
      !!listing.link
    );
  }
}

/**
 * Generate unique ID
 */
function generateId(): string {
  return `listing-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}
