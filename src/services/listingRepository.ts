import { supabase, isConfigured } from '../utils/supabase/client';
import { logger } from '../config/logger';
import { ListingRecord, AnalysisRecord } from '../types';

// Mock data for demo mode
const mockListings: ListingRecord[] = [
  {
    id: 'demo-1',
    title: 'Modern 2BR/1BA Downtown Apartment',
    price: 1500,
    location: 'Downtown, New York, NY',
    bedrooms: 2,
    bathrooms: 1,
    sqft: 850,
    description: 'Beautiful modern apartment in the heart of downtown.',
    link: 'https://example.com/listing-1',
    contact_name: 'Jane Smith',
    contact_phone: '+1-555-0101',
    contact_email: 'jane@example.com',
    amenities: JSON.stringify(['WiFi', 'Parking', 'Laundry']),
    posted_date: '2026-04-01T10:00:00Z',
    last_updated: new Date().toISOString(),
    analysis_id: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'demo-2',
    title: 'Cozy Studio Near Transit',
    price: 950,
    location: 'Midtown, New York, NY',
    bedrooms: 0,
    bathrooms: 1,
    sqft: 400,
    description: 'Efficient studio apartment with open floor plan.',
    link: 'https://example.com/listing-3',
    contact_name: null,
    contact_phone: null,
    contact_email: null,
    amenities: null,
    posted_date: '2026-04-03T09:00:00Z',
    last_updated: new Date().toISOString(),
    analysis_id: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

export class ListingRepository {
  async createListing(listing: any): Promise<ListingRecord> {
    if (!isConfigured) {
      logger.info('Demo mode: createListing (not persisted)', { title: listing.title });
      return { ...listing, id: `demo-${Date.now()}`, created_at: new Date().toISOString(), updated_at: new Date().toISOString() } as ListingRecord;
    }

    try {
      const { data, error } = await supabase
        .from('listings')
        .insert([
          {
            title: listing.title,
            price: listing.price,
            location: listing.location,
            bedrooms: listing.bedrooms,
            bathrooms: listing.bathrooms || null,
            sqft: listing.sqft || null,
            description: listing.description,
            link: listing.link,
            contact_name: listing.contact?.name || null,
            contact_phone: listing.contact?.phone || null,
            contact_email: listing.contact?.email || null,
            amenities: listing.amenities ? JSON.stringify(listing.amenities) : null,
            posted_date: listing.postedDate || null,
          },
        ])
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (err) {
      logger.error({ err, link: listing.link }, 'Error creating listing');
      throw err;
    }
  }

  async getListing(id: string): Promise<ListingRecord | null> {
    if (!isConfigured) {
      return mockListings.find(l => l.id === id) || null;
    }

    try {
      const { data, error } = await supabase
        .from('listings')
        .select('*')
        .eq('id', id)
        .single();

      if (error && error.code === 'PGRST116') {
        return null; // Not found
      }
      if (error) throw error;
      return data;
    } catch (err) {
      logger.error({ err }, 'Error fetching listing');
      throw err;
    }
  }

  async getListingByLink(link: string): Promise<ListingRecord | null> {
    if (!isConfigured) {
      return mockListings.find(l => l.link === link) || null;
    }

    try {
      const { data, error } = await supabase
        .from('listings')
        .select('*')
        .eq('link', link)
        .single();

      if (error && error.code === 'PGRST116') {
        return null; // Not found
      }
      if (error) throw error;
      return data;
    } catch (err) {
      logger.error({ err }, 'Error fetching listing by link');
      throw err;
    }
  }

  async getAllListings(limit: number = 100, offset: number = 0): Promise<ListingRecord[]> {
    if (!isConfigured) {
      return mockListings.slice(offset, offset + limit);
    }

    try {
      const { data, error } = await supabase
        .from('listings')
        .select('*')
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (error) throw error;
      return data || [];
    } catch (err) {
      logger.error({ err }, 'Error fetching all listings');
      throw err;
    }
  }

  async createAnalysis(analysis: any): Promise<AnalysisRecord> {
    if (!isConfigured) {
      logger.info('Demo mode: createAnalysis (not persisted)', { score: analysis.deal_score });
      return { ...analysis, id: `demo-analysis-${Date.now()}`, created_at: new Date().toISOString(), updated_at: new Date().toISOString() } as AnalysisRecord;
    }

    try {
      const { data, error } = await supabase
        .from('analyses')
        .insert([
          {
            listing_id: analysis.listing_id,
            summary: analysis.summary,
            deal_score: analysis.deal_score,
            price_evaluation: analysis.price_evaluation,
            pros: JSON.stringify(analysis.pros || []),
            cons: JSON.stringify(analysis.cons || []),
            scam_risk_level: analysis.scam_risk.level,
            scam_risk_reason: analysis.scam_risk.reason,
            best_for: analysis.best_for,
            alert_priority: analysis.alert_priority,
          },
        ])
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (err) {
      logger.error({ err }, 'Error creating analysis');
      throw err;
    }
  }

  async getAnalysis(id: string): Promise<AnalysisRecord | null> {
    if (!isConfigured) {
      return null; // Demo mode, no analyses stored
    }

    try {
      const { data, error } = await supabase
        .from('analyses')
        .select('*')
        .eq('id', id)
        .single();

      if (error && error.code === 'PGRST116') {
        return null; // Not found
      }
      if (error) throw error;
      return data;
    } catch (err) {
      logger.error({ err }, 'Error fetching analysis');
      throw err;
    }
  }

  async getTopDeals(limit: number = 10): Promise<any[]> {
    if (!isConfigured) {
      return mockListings.slice(0, limit);
    }

    try {
      const { data, error } = await supabase
        .from('listings')
        .select(`
          *,
          analyses(deal_score, alert_priority)
        `)
        .order('deal_score', { ascending: false, foreignTable: 'analyses' })
        .limit(limit);

      if (error) throw error;
      return data || [];
    } catch (err) {
      logger.error({ err }, 'Error fetching top deals');
      throw err;
    }
  }

  async updateListing(id: string, updates: any): Promise<ListingRecord | null> {
    if (!isConfigured) {
      logger.debug('Demo mode: updateListing (not persisted)', { id, updates });
      return null;
    }

    try {
      const { data, error } = await supabase
        .from('listings')
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error && error.code === 'PGRST116') {
        return null; // Not found
      }
      if (error) throw error;
      return data;
    } catch (err) {
      logger.error({ err, id }, 'Error updating listing');
      throw err;
    }
  }
}

export const listingRepository = new ListingRepository();
