import { RentalListing } from '../../types';
import { logger } from '../../config/logger';
import { IScraper } from './index';

interface ScraperOptions {
  city: string;
  headless?: boolean;
  timeout?: number;
}

/**
 * Demo scraper with realistic test data for Ottawa
 * Used to test the ranking and alert system end-to-end
 * Replace with real scraper once blocking issues are solved
 */
export class DemoScraper implements IScraper {
  /**
   * Return demo Ottawa rental listings
   */
  async scrapeCity(options: ScraperOptions): Promise<RentalListing[]> {
    const { city } = options;

    logger.info({ city }, 'Using demo scraper with realistic test data');

    // Simulate network delay
    await new Promise((resolve) => setTimeout(resolve, 2000));

    if (city.toLowerCase() !== 'ottawa') {
      logger.warn({ city }, 'Demo scraper only supports ottawa, returning empty');
      return [];
    }

    // Realistic Ottawa rental listings (Jan 2026)
    const demoListings: RentalListing[] = [
      {
        id: 'demo-ottawa-001',
        title: 'Modern 2BR Apartment Downtown Ottawa',
        price: 1800,
        location: 'Downtown Ottawa, ON',
        bedrooms: 2,
        bathrooms: 1,
        sqft: 900,
        description: 'Newly renovated 2-bedroom apartment in the heart of downtown. Features modern appliances, in-unit laundry, and building gym.',
        link: 'https://example.com/listing/001',
        postedDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
        lastUpdated: new Date().toISOString(),
      },
      {
        id: 'demo-ottawa-002',
        title: '3BR House Kanata - Great Value',
        price: 2100,
        location: 'Kanata, Ottawa, ON',
        bedrooms: 3,
        bathrooms: 2,
        sqft: 1400,
        description: 'Spacious 3-bedroom house with backyard. Near shopping and schools. Parking included.',
        link: 'https://example.com/listing/002',
        postedDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
        lastUpdated: new Date().toISOString(),
      },
      {
        id: 'demo-ottawa-003',
        title: 'URGENT: Cheap 1BR Apt - $800/mo - Act Fast!',
        price: 800,
        location: 'Vanier, Ottawa, ON',
        bedrooms: 1,
        bathrooms: 1,
        description: 'Amazing deal! 1-bedroom apartment. Contact immediately to avoid missing out!',
        link: 'https://example.com/listing/003',
        contact: {
          email: 'landlord@suspicious.com',
          phone: '613-555-0100',
        },
        postedDate: new Date().toISOString(),
        lastUpdated: new Date().toISOString(),
      },
      {
        id: 'demo-ottawa-004',
        title: 'Luxury 2BR Penthouse Byward Market',
        price: 2800,
        location: 'Byward Market, Ottawa, ON',
        bedrooms: 2,
        bathrooms: 2,
        sqft: 1200,
        description: 'Stunning penthouse with city views, premium finishes, concierge service.',
        link: 'https://example.com/listing/004',
        postedDate: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
        lastUpdated: new Date().toISOString(),
      },
      {
        id: 'demo-ottawa-005',
        title: 'Cozy 1BR Apartment Alta Vista',
        price: 1250,
        location: 'Alta Vista, Ottawa, ON',
        bedrooms: 1,
        bathrooms: 1,
        sqft: 550,
        description: 'Quiet neighborhood, close to transit, hardwood floors, no pets.',
        link: 'https://example.com/listing/005',
        postedDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
        lastUpdated: new Date().toISOString(),
      },
      {
        id: 'demo-ottawa-006',
        title: '2BR Condo Glebe - Move In Ready',
        price: 1950,
        location: 'The Glebe, Ottawa, ON',
        bedrooms: 2,
        bathrooms: 2,
        sqft: 1050,
        description: 'Recently updated condo in popular neighborhood. Building amenities include pool and gym.',
        link: 'https://example.com/listing/006',
        postedDate: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString(),
        lastUpdated: new Date().toISOString(),
      },
      {
        id: 'demo-ottawa-007',
        title: '3BR House Sandy Hill - Email landlord@test.fake',
        price: 1900,
        location: 'Sandy Hill, Ottawa, ON',
        bedrooms: 3,
        bathrooms: 1.5,
        sqft: 1300,
        description: 'Send wire transfer first. Victorian house with character. Contact: landlord@test.fake',
        link: 'https://example.com/listing/007',
        postedDate: new Date().toISOString(),
        lastUpdated: new Date().toISOString(),
      },
      {
        id: 'demo-ottawa-008',
        title: '2BR Modern Apartment Westboro',
        price: 1700,
        location: 'Westboro, Ottawa, ON',
        bedrooms: 2,
        bathrooms: 1,
        sqft: 850,
        description: 'Pet-friendly building, dishwasher, balcony with greenspace views.',
        link: 'https://example.com/listing/008',
        postedDate: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
        lastUpdated: new Date().toISOString(),
      },
    ];

    logger.info({ city, count: demoListings.length }, 'Demo listings loaded');
    return demoListings;
  }

  /**
   * No resources to close
   */
  async close(): Promise<void> {
    // Demo scraper has no browser or resources
  }
}

export const demoScraper = new DemoScraper();
