import { logger } from '../config/logger';
import { listingRepository } from '../services/listingRepository';
import { analyzerService } from '../services/analyzerService';
import { rankingService } from '../services/rankingService';
import { telegramAlertService } from '../services/telegramAlertService';
import { subscriptionService } from '../services/subscriptionService';
import { config } from '../config';
import { supabase, isConfigured } from '../utils/supabase/client';

export async function runRentalWorker(): Promise<void> {
  logger.info('🚀 Rental worker started - Running every 5 minutes automatically');

  // Run every 5 minutes (300,000 ms)
  const INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

  async function processListings(): Promise<void> {
    try {
      logger.info('⏰ Running automatic rental listing analysis and alerts...');

      // Get ONLY unanalyzed listings from database (ones that don't have analysis_id yet)
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
      
      let newListings = [];
      
      if (isConfigured) {
        try {
          const { data, error } = await supabase
            .from('listings')
            .select('*')
            .gte('created_at', oneHourAgo)
            .is('analysis_id', null) // Only get listings with NO analysis yet
            .order('created_at', { ascending: false })
            .limit(20);

          if (!error && data) {
            newListings = data;
            logger.info({ count: newListings.length }, '📊 Fetched NEW unanalyzed listings from database');
          }
        } catch (err) {
          logger.warn({ err }, 'Could not fetch from database, using demo listings');
        }
      }

      // If no database listings, use demo listings for testing
      if (newListings.length === 0) {
        logger.info('No new unanalyzed listings found. Skipping this cycle.');
        return;
      }

      // Analyze all listings
      logger.info({ count: newListings.length }, '🔍 Analyzing listings...');
      const analyses = await analyzerService.analyzeListings(newListings);

      // Rank the listings
      const ranking = await rankingService.rankListings(newListings, analyses, 5);

      logger.info(
        { topDeals: ranking.top_deals.length, filtered: ranking.high_risk_filtered },
        '✅ Ranking completed'
      );

      // Save analyses to database and mark listings as analyzed
      if (isConfigured) {
        try {
          for (let i = 0; i < newListings.length; i++) {
            const analysis = analyses[i];
            if (analysis) {
              try {
                // Create analysis record
                const savedAnalysis = await listingRepository.createAnalysis({
                  listing_id: newListings[i].id,
                  ...analysis,
                });

                // Update listing to point to the analysis
                await listingRepository.updateListing(newListings[i].id, {
                  analysis_id: savedAnalysis.id,
                  updated_at: new Date().toISOString(),
                });

                logger.debug(
                  { listingId: newListings[i].id, analysisId: savedAnalysis.id },
                  'Marked listing as analyzed'
                );
              } catch (err) {
                logger.warn({ err, listingId: newListings[i].id }, 'Could not save analysis to database');
              }
            }
          }
        } catch (err) {
          logger.warn({ err }, 'Error saving analyses to database');
        }
      }

      // Get all users to send alerts
      if (isConfigured) {
        try {
          const { data: users, error: usersError } = await supabase
            .from('users')
            .select('id, subscription_tier, telegram_id')
            .limit(100);

          if (!usersError && users && users.length > 0) {
            logger.info({ count: users.length }, '📢 Sending alerts to users...');
            logger.info({ topDealsCount: ranking.top_deals.length }, '🎯 Top deals to send:');
            
            // Log each deal with priority
            for (const deal of ranking.top_deals) {
              logger.info(
                { rank: deal.rank, id: deal.id, title: deal.title, priority: deal.alert_priority },
                `  Deal: ${deal.title} | Priority: ${deal.alert_priority}`
              );
            }

            for (const user of users) {
              try {
                // For each user, send alerts respecting their quota
                logger.debug({ userId: user.id, dealsToCheck: ranking.top_deals.length }, 'Processing deals for user');
                
                for (const deal of ranking.top_deals) {
                  // Find original listing and analysis
                  const originalIdx = newListings.findIndex((l: any) => l.id === deal.id);
                  const originalListing = newListings[originalIdx];
                  const analysis = analyses[originalIdx];

                  logger.debug(
                    { userId: user.id, dealId: deal.id, found: !!originalListing },
                    'Looking up listing'
                  );

                  if (originalListing && analysis) {
                    // Check if user has quota available
                    const canSend = await subscriptionService.canSendAlert(user.id);

                    logger.info(
                      { userId: user.id, dealId: deal.id, title: originalListing.title, canSend, dealPriority: deal.alert_priority },
                      `Alert eligibility check: canSend=${canSend}, priority=${deal.alert_priority}`
                    );

                    if (canSend && (deal.alert_priority === 'High' || deal.alert_priority === 'Medium')) {
                      logger.info(
                        { userId: user.id, dealId: deal.id },
                        '🚀 Conditions met - SENDING ALERT NOW'
                      );

                      const result = await telegramAlertService.sendDealAlert(
                        originalListing,
                        analysis,
                        user.id
                      );

                      if (result.sent) {
                        logger.info(
                          { userId: user.id, dealId: deal.id, title: originalListing.title },
                          '✉️ Alert sent to user'
                        );
                      } else {
                        logger.warn(
                          { userId: user.id, dealId: deal.id, reason: result.reason },
                          '❌ Alert failed to send'
                        );
                      }
                    } else {
                      logger.info(
                        { 
                          userId: user.id, 
                          dealId: deal.id, 
                          reason: !canSend ? 'quota_exceeded' : 'low_priority',
                          canSend,
                          dealPriority: deal.alert_priority
                        },
                        'Alert not sent - conditions not met'
                      );
                    }
                  } else {
                    logger.warn(
                      { dealId: deal.id, found: !!originalListing },
                      'Could not find listing or analysis'
                    );
                  }
                }
              } catch (err) {
                logger.warn({ err, userId: user.id }, 'Error sending alerts to user');
              }
            }
          }
        } catch (err) {
          logger.warn({ err }, 'Could not fetch users from database');
        }
      }

      logger.info(
        { timestamp: new Date().toISOString(), processedCount: newListings.length },
        '✨ Rental analysis cycle completed successfully - marked listings as analyzed'
      );
    } catch (err) {
      logger.error({ err }, '❌ Error in rental processing');
    }
  }

  // Run immediately, then every 5 minutes
  await processListings();
  setInterval(processListings, INTERVAL_MS);
}

if (require.main === module) {
  runRentalWorker().catch((err) => {
    logger.error({ err }, 'Fatal error in worker');
    process.exit(1);
  });
}
