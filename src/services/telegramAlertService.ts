import { notificationService } from './notificationService';
import { subscriptionService } from './subscriptionService';
import { config } from '../config';
import { logger } from '../config/logger';
import { RentalListing, RentalAnalysis } from '../types';

export class TelegramAlertService {
  /**
   * Send alert for high deal score (respects user subscription tier)
   */
  async sendDealAlert(
    listing: RentalListing,
    analysis: RentalAnalysis,
    userId: string = 'system-user'
  ): Promise<{ sent: boolean; reason: string }> {
    if (!config.telegram.botToken || !config.telegram.chatId) {
      logger.warn(
        { 
          hasBotToken: !!config.telegram.botToken, 
          hasChatId: !!config.telegram.chatId,
          botToken: config.telegram.botToken ? `${config.telegram.botToken.substring(0, 10)}...` : 'NOT SET',
          chatId: config.telegram.chatId || 'NOT SET'
        },
        '⚠️ Telegram not configured - cannot send alerts. Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in .env'
      );
      return { sent: false, reason: 'Telegram not configured' };
    }

    try {
      const message = this.formatDealAlert(listing, analysis);
      logger.debug({ userId, listingId: listing.id }, 'Sending deal alert via notificationService...');
      
      const result = await notificationService.sendDealAlertWithQuota(userId, listing, analysis, message);

      if (result.sent) {
        logger.info(
          { id: listing.id, score: analysis.deal_score, userId, reason: result.reason },
          '🎉 Deal alert sent via Telegram'
        );
      } else {
        logger.info(
          { id: listing.id, score: analysis.deal_score, userId, reason: result.reason },
          'Deal alert could not be sent'
        );
      }

      return result;
    } catch (err) {
      logger.error({ err, id: listing.id, userId }, 'Error sending deal alert');
      return { sent: false, reason: 'Error sending alert' };
    }
  }

  /**
   * Send alert for high scam risk (respects user subscription tier)
   */
  async sendScamAlert(
    listing: RentalListing,
    analysis: RentalAnalysis,
    userId: string = 'system-user'
  ): Promise<{ sent: boolean; reason: string }> {
    if (!config.telegram.botToken || !config.telegram.chatId) {
      logger.warn('Telegram not configured - skipping alert');
      return { sent: false, reason: 'Telegram not configured' };
    }

    try {
      const message = this.formatScamAlert(listing, analysis);
      const result = await notificationService.sendDealAlertWithQuota(userId, listing, analysis, message);

      if (result.sent) {
        logger.warn(
          { id: listing.id, userId, reason: result.reason },
          'Scam alert sent via Telegram'
        );
      } else {
        logger.info(
          { id: listing.id, userId, reason: result.reason },
          'Scam alert queued for digest'
        );
      }

      return result;
    } catch (err) {
      logger.error({ err, id: listing.id, userId }, 'Error sending scam alert');
      return { sent: false, reason: 'Error sending alert' };
    }
  }

  /**
   * Format beautiful deal alert with emoji
   */
  private formatDealAlert(listing: RentalListing, analysis: RentalAnalysis): string {
    const riskColor = analysis.scam_risk.level === 'Low Risk' ? '✅' : '⚠️';
    const priceEmoji = analysis.price_evaluation === 'Underpriced' ? '💎' : 
                      analysis.price_evaluation === 'Overpriced' ? '❌' : '📊';

    const message = `<b>🔥 New Deal Found!</b>

<b>${listing.title}</b>
💰 $${listing.price.toLocaleString()}
📍 ${listing.location}
🛏️  ${listing.bedrooms} BR${listing.bathrooms ? ` / ${listing.bathrooms} BA` : ''}

⭐ Score: ${analysis.deal_score}/100
${priceEmoji} ${analysis.price_evaluation}
${riskColor} ${analysis.scam_risk.level}

<b>Highlights:</b>
${analysis.pros.slice(0, 2).map(pro => `✓ ${pro}`).join('\n')}

<a href="${listing.link}">🔗 View Listing</a>`;

    return message;
  }

  /**
   * Format scam alert with warning emoji
   */
  private formatScamAlert(listing: RentalListing, analysis: RentalAnalysis): string {
    const message = `<b>⚠️ HIGH RISK - POTENTIAL SCAM</b>

<b>${listing.title}</b>
💰 $${listing.price.toLocaleString()}
📍 ${listing.location}

🚨 <b>Risk Level:</b> ${analysis.scam_risk.level}

<b>Warning Signs:</b>
${analysis.cons.map(con => `❌ ${con}`).join('\n')}

⛔ <b>Recommendation:</b> Avoid this listing

<a href="${listing.link}">🔗 View Listing</a>`;

    return message;
  }

  /**
   * Send bulk ranking alert for top deals (respects user subscription tier)
   */
  async sendRankingAlert(
    topDeals: any[],
    userId: string = 'system-user'
  ): Promise<{ sent: boolean; reason: string }> {
    if (!config.telegram.botToken || !config.telegram.chatId) {
      logger.warn('Telegram not configured - skipping alert');
      return { sent: false, reason: 'Telegram not configured' };
    }

    if (topDeals.length === 0) {
      return { sent: false, reason: 'No deals to send' };
    }

    try {
      const dealList = topDeals
        .slice(0, 3)
        .map(
          (deal, idx) =>
            `${idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉'} <b>#${deal.rank}</b> - ${deal.title}\n💰 $${deal.price.toLocaleString()} | ⭐ ${deal.deal_score}`
        )
        .join('\n\n');

      const message = `<b>🎯 TOP DEALS THIS WEEK</b>

${dealList}

✨ All listings verified and scam-free

Use the ranking API to compare more deals!`;

      // For ranking alerts, directly send (don't apply quota since it's a summary)
      const sent = await notificationService.sendTelegramAlert(message);
      const reason = sent ? `Ranking alert sent (${topDeals.length} deals)` : 'Failed to send ranking alert';

      if (sent) {
        logger.info({ topDealsCount: topDeals.length, userId }, 'Ranking alert sent via Telegram');
      }

      return { sent, reason };
    } catch (err) {
      logger.error({ err, userId }, 'Error sending ranking alert');
      return { sent: false, reason: 'Error sending ranking alert' };
    }
  }
}

export const telegramAlertService = new TelegramAlertService();
