import express from 'express';
import { listingRepository } from '../services/listingRepository';
import { analyzerService } from '../services/analyzerService';
import { rankingService } from '../services/rankingService';
import { telegramAlertService } from '../services/telegramAlertService';
import { subscriptionService } from '../services/subscriptionService';
import { logger } from '../config/logger';

const router = express.Router();

// Health check
router.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Get all listings
router.get('/listings', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 100;
    const offset = parseInt(req.query.offset as string) || 0;
    const listings = await listingRepository.getAllListings(limit, offset);
    res.json({ success: true, data: listings, count: listings.length });
  } catch (err) {
    logger.error({ err }, 'Error fetching listings');
    res.status(500).json({ success: false, error: 'Failed to fetch listings' });
  }
});

// Get single listing
router.get('/listings/:id', async (req, res) => {
  try {
    const listing = await listingRepository.getListing(req.params.id);
    if (!listing) {
      return res.status(404).json({ success: false, error: 'Listing not found' });
    }
    res.json({ success: true, data: listing });
  } catch (err) {
    logger.error({ err }, 'Error fetching listing');
    res.status(500).json({ success: false, error: 'Failed to fetch listing' });
  }
});

// Get top deals
router.get('/deals', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 10;
    const deals = await listingRepository.getTopDeals(limit);
    res.json({ success: true, data: deals, count: deals.length });
  } catch (err) {
    logger.error({ err }, 'Error fetching top deals');
    res.status(500).json({ success: false, error: 'Failed to fetch deals' });
  }
});

// Create a listing
router.post('/listings', async (req, res) => {
  try {
    const listing = await listingRepository.createListing(req.body);
    res.status(201).json({ success: true, data: listing });
  } catch (err) {
    logger.error({ err }, 'Error creating listing');
    res.status(500).json({ success: false, error: 'Failed to create listing' });
  }
});

// Get analysis for listing
router.get('/listings/:id/analysis', async (req, res) => {
  try {
    const analysis = await listingRepository.getAnalysis(req.params.id);
    if (!analysis) {
      return res.status(404).json({ success: false, error: 'Analysis not found' });
    }
    res.json({ success: true, data: analysis });
  } catch (err) {
    logger.error({ err }, 'Error fetching analysis');
    res.status(500).json({ success: false, error: 'Failed to fetch analysis' });
  }
});

// 🚀 NEW: Rank multiple listings and return top deals
router.post('/rank', async (req, res) => {
  try {
    const { listings, limit, send_alerts, user_id } = req.body;
    const userId = user_id || req.query.user_id || 'system-user';

    // Validate input
    if (!listings || !Array.isArray(listings) || listings.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Invalid input: must provide listings array with at least 1 listing',
      });
    }

    if (listings.length > 100) {
      return res.status(400).json({
        success: false,
        error: 'Too many listings: maximum 100 listings per request',
      });
    }

    // Analyze all listings
    logger.info({ count: listings.length, userId }, 'Analyzing listings for ranking');
    const analyses = await analyzerService.analyzeListings(listings);

    // Rank the listings
    const ranking = await rankingService.rankListings(listings, analyses, limit);

    // 🔥 Send Telegram alerts for top deals (respecting subscription tier)
    if (send_alerts !== false && ranking.top_deals.length > 0) {
      logger.info({ topDealsCount: ranking.top_deals.length, userId }, 'Sending Telegram alerts for top deals');
      
      for (const deal of ranking.top_deals) {
        // Find the original listing and analysis
        const originalListing = listings.find(l => l.id === deal.id);
        const originalAnalysis = analyses[listings.findIndex(l => l.id === deal.id)];
        
        if (originalListing && originalAnalysis) {
          // Send deal alert only if High priority
          if (deal.alert_priority === 'High') {
            const result = await telegramAlertService.sendDealAlert(originalListing, originalAnalysis, userId);
            logger.info({ listingId: originalListing.id, result }, 'Deal alert result');
          }
        }
      }

      // Send ranking summary alert if multiple deals (system user - no quota)
      if (ranking.top_deals.length > 1) {
        await telegramAlertService.sendRankingAlert(ranking.top_deals, userId);
      }
    }

    res.json({ success: true, data: ranking, user_id: userId });
  } catch (err) {
    logger.error({ err }, 'Error ranking listings');
    res.status(500).json({ success: false, error: 'Failed to rank listings' });
  }
});

// ========== MONETIZATION / SUBSCRIPTION ENDPOINTS ==========

/**
 * Get user subscription status
 * GET /api/subscription/status/:userId
 */
router.get('/subscription/status/:userId', async (req, res) => {
  try {
    const { userId } = req.params;

    const user = await subscriptionService.getOrCreateUser(userId);
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    const subscription = subscriptionService.getSubscriptionDetails(user.subscription_tier);
    const usage = await subscriptionService.getTodayUsage(userId);

    res.json({
      success: true,
      data: {
        user_id: user.id,
        tier: user.subscription_tier,
        subscription,
        today_usage: usage,
        premium_activated_at: user.premium_activated_at,
        created_at: user.created_at,
      },
    });
  } catch (err) {
    logger.error({ err }, 'Error fetching subscription status');
    res.status(500).json({ success: false, error: 'Failed to fetch subscription status' });
  }
});

/**
 * Upgrade user to premium
 * POST /api/subscription/upgrade/:userId
 */
router.post('/subscription/upgrade/:userId', async (req, res) => {
  try {
    const { userId } = req.params;

    const success = await subscriptionService.upgradeToPremium(userId);

    if (!success) {
      return res.status(400).json({ success: false, error: 'Failed to upgrade subscription' });
    }

    const user = await subscriptionService.getOrCreateUser(userId);
    const subscription = subscriptionService.getSubscriptionDetails('premium');

    res.json({
      success: true,
      message: 'Upgraded to Premium! You now have instant alerts.',
      data: {
        tier: 'premium',
        subscription,
        features: subscription.features,
      },
    });
  } catch (err) {
    logger.error({ err }, 'Error upgrading subscription');
    res.status(500).json({ success: false, error: 'Failed to upgrade subscription' });
  }
});

/**
 * Downgrade user to free tier
 * POST /api/subscription/downgrade/:userId
 */
router.post('/subscription/downgrade/:userId', async (req, res) => {
  try {
    const { userId } = req.params;

    const success = await subscriptionService.downgradeToFree(userId);

    if (!success) {
      return res.status(400).json({ success: false, error: 'Failed to downgrade subscription' });
    }

    const subscription = subscriptionService.getSubscriptionDetails('free');

    res.json({
      success: true,
      message: 'Downgraded to Free tier. You have 3 alerts per day.',
      data: {
        tier: 'free',
        subscription,
      },
    });
  } catch (err) {
    logger.error({ err }, 'Error downgrading subscription');
    res.status(500).json({ success: false, error: 'Failed to downgrade subscription' });
  }
});

/**
 * Get pricing plans
 * GET /api/subscription/plans
 */
router.get('/subscription/plans', (req, res) => {
  try {
    const plans = {
      free: subscriptionService.getSubscriptionDetails('free'),
      premium: subscriptionService.getSubscriptionDetails('premium'),
    };

    res.json({
      success: true,
      data: plans,
    });
  } catch (err) {
    logger.error({ err }, 'Error fetching pricing plans');
    res.status(500).json({ success: false, error: 'Failed to fetch pricing plans' });
  }
});

/**
 * Check alert quota for user
 * GET /api/subscription/quota/:userId
 */
router.get('/subscription/quota/:userId', async (req, res) => {
  try {
    const { userId } = req.params;

    const usage = await subscriptionService.getTodayUsage(userId);
    const canSend = await subscriptionService.canSendAlert(userId);

    res.json({
      success: true,
      data: {
        user_id: userId,
        today_usage: usage.count,
        today_limit: usage.limit,
        can_send_alert: canSend,
        alerts_remaining: Math.max(0, usage.limit - usage.count),
      },
    });
  } catch (err) {
    logger.error({ err }, 'Error checking quota');
    res.status(500).json({ success: false, error: 'Failed to check quota' });
  }
});

export default router;
