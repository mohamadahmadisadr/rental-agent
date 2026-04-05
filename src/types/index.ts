// Rental Listing Type
export interface RentalListing {
  id: string;
  title: string;
  price: number;
  location: string;
  bedrooms: number;
  bathrooms?: number;
  sqft?: number;
  description: string;
  link: string;
  contact?: {
    name?: string;
    phone?: string;
    email?: string;
  };
  amenities?: string[];
  postedDate?: string;
  lastUpdated?: string;
}

// Analysis Response from Rental Deal Analyzer Agent
export interface RentalAnalysis {
  summary: string;
  deal_score: number;
  price_evaluation: 'Underpriced' | 'Fair' | 'Overpriced';
  pros: string[];
  cons: string[];
  scam_risk: {
    level: 'Low Risk' | 'Medium Risk' | 'High Risk';
    reason: string;
  };
  best_for: string;
  alert_priority: 'High' | 'Medium' | 'Low';
}

// Database Listing Record
export interface ListingRecord {
  id: string;
  title: string;
  price: number;
  location: string;
  bedrooms: number;
  bathrooms: number | null;
  sqft: number | null;
  description: string;
  link: string;
  contact_name: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  amenities: string | null;
  posted_date: string | null;
  last_updated: string;
  analysis_id: string | null;
  created_at: string;
  updated_at: string;
}

// Database Analysis Record
export interface AnalysisRecord {
  id: string;
  listing_id: string;
  summary: string;
  deal_score: number;
  price_evaluation: string;
  pros: string;
  cons: string;
  scam_risk_level: string;
  scam_risk_reason: string;
  best_for: string;
  alert_priority: string;
  alert_sent: boolean;
  alert_sent_at: string | null;
  created_at: string;
  updated_at: string;
}

// Alert/Notification Record
export interface AlertRecord {
  id: string;
  listing_id: string;
  analysis_id: string | null;
  alert_type: 'deal' | 'scam' | 'price_drop';
  message: string;
  channels: ('telegram' | 'email' | 'dashboard')[];
  sent: boolean;
  created_at: string;
  sent_at: string | null;
}

// Subscription Tier Types
export type SubscriptionTier = 'free' | 'premium';

// User Record
export interface User {
  id: string;
  telegram_id?: string;
  email?: string;
  subscription_tier: SubscriptionTier;
  alerts_quota_per_day: number; // 3 for free, unlimited for premium
  premium_activated_at?: string;
  created_at: string;
  updated_at: string;
}

// Alert Usage Tracking
export interface AlertUsageRecord {
  id: string;
  user_id: string;
  date: string; // YYYY-MM-DD format
  alert_count: number;
  created_at: string;
  updated_at: string;
}

// Subscription Model
export interface Subscription {
  tier: SubscriptionTier;
  daily_alert_limit: number;
  features: {
    instant_alerts: boolean;
    daily_digest: boolean;
    scam_detection: boolean;
  };
  price_monthly?: number;
}
