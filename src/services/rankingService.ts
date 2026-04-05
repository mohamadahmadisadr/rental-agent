import { RentalListing, RentalAnalysis } from '../types';
import { logger } from '../config/logger';

export interface RankedDeal {
  rank: number;
  id: string;
  title: string;
  price: number;
  location: string;
  bedrooms: number;
  deal_score: number;
  price_evaluation: string;
  scam_risk_level: string;
  alert_priority: string;
  summary: string;
  pros: string[];
  cons: string[];
}

export interface RankingResult {
  total_analyzed: number;
  high_risk_filtered: number;
  top_deals: RankedDeal[];
  ranking_timestamp: string;
}

export class RankingService {
  /**
   * Rank listings by deal score, filter out high risk, and return top deals
   * @param listings - Array of listings to rank
   * @param analyses - Array of analyses corresponding to listings
   * @param limit - Number of top deals to return (default 5, max 10)
   * @returns Ranked deals with metadata
   */
  async rankListings(
    listings: RentalListing[],
    analyses: (RentalAnalysis | null)[],
    limit: number = 5
  ): Promise<RankingResult> {
    try {
      // Validate inputs
      if (!listings || !Array.isArray(listings) || listings.length === 0) {
        throw new Error('No listings provided');
      }

      if (!analyses || !Array.isArray(analyses) || analyses.length !== listings.length) {
        throw new Error('Analyses count must match listings count');
      }

      // Enforce max limit
      const maxLimit = 10;
      const normalizedLimit = Math.min(Math.max(limit || 5, 1), maxLimit);

      // Combine listings with analyses
      const combined = listings.map((listing, idx) => ({
        listing,
        analysis: analyses[idx],
      }));

      // Filter out:
      // 1. Listings without analysis
      // 2. High risk scams
      const filtered = combined.filter(({ listing, analysis }) => {
        if (!analysis) {
          logger.debug({ id: listing.id }, 'Skipped: No analysis available');
          return false;
        }

        if (analysis.scam_risk.level === 'High Risk') {
          logger.debug({ id: listing.id }, 'Filtered: High Risk scam detected');
          return false;
        }

        return true;
      });

      const highRiskCount = combined.length - filtered.length;

      // Sort by deal_score (highest first)
      const sorted = filtered.sort((a, b) => {
        const scoreA = a.analysis?.deal_score ?? 0;
        const scoreB = b.analysis?.deal_score ?? 0;
        return scoreB - scoreA;
      });

      // Take top N results
      const topDeals = sorted.slice(0, normalizedLimit);

      // Build ranked results with ranking info
      const rankedDeals: RankedDeal[] = topDeals.map((item, idx) => ({
        rank: idx + 1,
        id: item.listing.id,
        title: item.listing.title,
        price: item.listing.price,
        location: item.listing.location,
        bedrooms: item.listing.bedrooms,
        deal_score: item.analysis!.deal_score,
        price_evaluation: item.analysis!.price_evaluation,
        scam_risk_level: item.analysis!.scam_risk.level,
        alert_priority: item.analysis!.alert_priority,
        summary: item.analysis!.summary,
        pros: item.analysis!.pros,
        cons: item.analysis!.cons,
      }));

      logger.info(
        { total: listings.length, filtered: filtered.length, highRisk: highRiskCount, returned: rankedDeals.length },
        'Ranking completed successfully'
      );

      return {
        total_analyzed: listings.length,
        high_risk_filtered: highRiskCount,
        top_deals: rankedDeals,
        ranking_timestamp: new Date().toISOString(),
      };
    } catch (err) {
      logger.error({ err }, 'Error ranking listings');
      throw err;
    }
  }
}

export const rankingService = new RankingService();
