import axios from 'axios';
import { config } from '../config';
import { logger } from '../config/logger';
import { RentalListing, RentalAnalysis } from '../types';

export class RentalAnalyzerService {
  async analyzeListings(listings: RentalListing[]): Promise<(RentalAnalysis | null)[]> {
    try {
      const results = await Promise.all(
        listings.map((listing) => this.analyzeSingleListing(listing))
      );
      return results;
    } catch (err) {
      logger.error({ err }, 'Error analyzing listings');
      throw err;
    }
  }

  private async analyzeSingleListing(listing: RentalListing): Promise<RentalAnalysis | null> {
    try {
      // Format listing for the Rental Deal Analyzer agent
      const listingData = {
        title: listing.title,
        price: listing.price,
        location: listing.location,
        bedrooms: listing.bedrooms,
        bathrooms: listing.bathrooms || 0,
        sqft: listing.sqft || 0,
        description: listing.description,
        link: listing.link,
      };

      // Call the Rental Deal Analyzer agent endpoint
      // In production, this would call the actual agent API
      // For now, we'll use a local analysis function
      const analysis = await this.localAnalysis(listingData);
      
      return analysis;
    } catch (err) {
      logger.error({ err, listing: listing.id }, 'Error analyzing single listing');
      return null;
    }
  }

  // Deterministic analysis function applying rule-based logic
  private async localAnalysis(listing: any): Promise<RentalAnalysis> {
    // Simulate analysis delay
    await new Promise(resolve => setTimeout(resolve, 100));

    // STEP 1: Determine location tier
    const location = listing.location?.toLowerCase() || '';
    const isManhattan = location.includes('manhattan') || location.includes('downtown');
    const isMidtown = location.includes('midtown') || location.includes('central');
    const isOuter = !isManhattan && !isMidtown;

    // STEP 2: Apply price evaluation rules by location
    let priceEval = 'Fair';
    const pricePerBr = listing.price / Math.max(listing.bedrooms, 1);

    if (isManhattan) {
      if (listing.bedrooms === 1) {
        if (pricePerBr < 2000) priceEval = 'Underpriced';
        else if (pricePerBr > 3000) priceEval = 'Overpriced';
      } else {
        const baseline = 2500 + (listing.bedrooms - 1) * 700;
        if (pricePerBr < baseline * 0.8) priceEval = 'Underpriced';
        else if (pricePerBr > baseline * 1.2) priceEval = 'Overpriced';
      }
    } else if (isMidtown) {
      if (listing.bedrooms === 1) {
        if (pricePerBr < 1500) priceEval = 'Underpriced';
        else if (pricePerBr > 2500) priceEval = 'Overpriced';
      } else {
        const baseline = 2000 + (listing.bedrooms - 1) * 600;
        if (pricePerBr < baseline * 0.8) priceEval = 'Underpriced';
        else if (pricePerBr > baseline * 1.2) priceEval = 'Overpriced';
      }
    } else {
      // Outer areas
      if (listing.bedrooms === 1) {
        if (pricePerBr < 1000) priceEval = 'Underpriced';
        else if (pricePerBr > 1800) priceEval = 'Overpriced';
      } else {
        const baseline = 1400 + (listing.bedrooms - 1) * 500;
        if (pricePerBr < baseline * 0.8) priceEval = 'Underpriced';
        else if (pricePerBr > baseline * 1.2) priceEval = 'Overpriced';
      }
    }

    // STEP 3: Check scam risk rules - ONLY for real fraud signals
    let scamLevel = 'Low Risk';
    let scamReason = 'No fraud signals detected';
    const descLower = (listing.description || '').toLowerCase();
    const hasDetailedDesc = listing.description && listing.description.length >= 100;
    const hasSqft = listing.sqft && listing.sqft > 0;
    const hasContact = listing.contact?.name || listing.contact?.phone;
    const hasPhone = listing.contact?.phone;

    // Real fraud signals only
    const hasUrgentPayment = descLower.includes('deposit required immediately') || descLower.includes('pay before viewing');
    const noVisits = descLower.includes('no visits') || descLower.includes('no showings');
    const noContact = !listing.contact?.name && !listing.contact?.phone;
    const multipleRedFlags = !hasDetailedDesc && !hasSqft && !hasContact;

    // HIGH RISK: only real fraud signals
    if (hasUrgentPayment || noVisits || (noContact && multipleRedFlags)) {
      scamLevel = 'High Risk';
      scamReason = 'Real fraud signals: missing contact info, pressure to pay, or no viewing allowed';
    }
    // MEDIUM RISK: incomplete info but no fraud urgency
    else if (
      (!hasDetailedDesc && !hasSqft) ||
      (noContact && (hasUrgentPayment || !hasDetailedDesc)) ||
      (!hasPhone && noContact === false) // only email, no phone
    ) {
      scamLevel = 'Medium Risk';
      scamReason = 'Missing information: incomplete contact or vague description';
    }

    // STEP 4: Calculate deal score
    let score = 75; // Neutral baseline

    // Deductions
    if (priceEval === 'Overpriced') score -= 40;
    if (scamLevel === 'High Risk') score -= 50;
    if (scamLevel === 'Medium Risk') score -= 15;
    if (!hasDetailedDesc) score -= 15;
    if (noContact) score -= 10;

    // Bonuses
    if (priceEval === 'Underpriced') score += 15; // Good deal bonus
    if (isManhattan || isMidtown) score += 10; // Location bonus
    if (hasDetailedDesc && hasSqft && hasContact) score += 15; // Completeness bonus
    if (listing.description && listing.description.length > 200) score += 10; // Excellent description

    // Clamp between 0-100
    score = Math.max(0, Math.min(100, score));

    // STEP 5: Build pros/cons
    const pros: string[] = [];
    const cons: string[] = [];

    if (priceEval === 'Underpriced') pros.push('Excellent price value');
    if (isManhattan || isMidtown) pros.push('Desirable location');
    if (listing.bedrooms >= 2) pros.push(`Spacious ${listing.bedrooms}BR layout`);
    if (listing.amenities && listing.amenities.length > 0) pros.push(`${listing.amenities.length} amenities included`);
    if (hasDetailedDesc) pros.push('Detailed listing description');

    if (priceEval === 'Overpriced') cons.push('Price above market baseline');
    if (!hasSqft) cons.push('Square footage not provided');
    if (!hasDetailedDesc) cons.push('Limited listing description');
    if (noContact) cons.push('No contact information provided');
    if (scamLevel !== 'Low Risk') cons.push(`⚠️ ${scamLevel}: ${scamReason}`);

    if (cons.length === 0) cons.push('None identified');
    if (pros.length === 0) pros.push('Meets basic rental criteria');

    // STEP 6: Determine alert priority
    let alertPriority = 'Low';
    if (scamLevel === 'High Risk') alertPriority = 'High'; // Real fraud
    else if (score >= 80) alertPriority = 'High'; // Excellent deal
    else if (score >= 60 || scamLevel === 'Medium Risk') alertPriority = 'Medium';

    // STEP 7: Return JSON response
    return {
      summary: `${priceEval} ${listing.bedrooms}BR deal in ${listing.location}. Deal score: ${score}/100.`,
      deal_score: score,
      price_evaluation: priceEval as any,
      pros,
      cons,
      scam_risk: {
        level: scamLevel as any,
        reason: scamReason,
      },
      best_for: scamLevel === 'High Risk' ? 'DO NOT CONTACT - Real fraud signals detected' : `Renters seeking ${listing.bedrooms || '1'}-bedroom in ${listing.location}`,
      alert_priority: alertPriority as any,
    };
  }
}

export const analyzerService = new RentalAnalyzerService();
