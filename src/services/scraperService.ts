import fs from 'fs';
import path from 'path';
import { RentalListing } from '../types';
import { config } from '../config';
import { logger } from '../config/logger';

export class ScraperService {
  async loadListingsFromFile(): Promise<RentalListing[]> {
    try {
      const filePath = config.scraper.dataSource;
      
      if (!fs.existsSync(filePath)) {
        logger.warn({ filePath }, 'Listing file not found');
        return [];
      }

      const fileContent = fs.readFileSync(filePath, 'utf-8');
      const listings = JSON.parse(fileContent) as RentalListing[];

      logger.info({ count: listings.length }, 'Listings loaded from file');
      return listings;
    } catch (err) {
      logger.error({ err }, 'Error loading listings from file');
      throw err;
    }
  }

  async normalizeListings(listings: any[]): Promise<RentalListing[]> {
    return listings.map((listing, index) => ({
      id: listing.id || `listing-${Date.now()}-${index}`,
      title: listing.title || 'Unknown',
      price: Number(listing.price) || 0,
      location: listing.location || 'Unknown',
      bedrooms: Number(listing.bedrooms) || 0,
      bathrooms: listing.bathrooms ? Number(listing.bathrooms) : undefined,
      sqft: listing.sqft ? Number(listing.sqft) : undefined,
      description: listing.description || '',
      link: listing.link || '',
      contact: listing.contact,
      amenities: listing.amenities,
      postedDate: listing.posted_date || listing.postedDate,
      lastUpdated: listing.last_updated || listing.lastUpdated || new Date().toISOString(),
    }));
  }
}

export const scraperService = new ScraperService();
