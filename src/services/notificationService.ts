import nodemailer from 'nodemailer';
const TelegramBot = require('node-telegram-bot-api');
import { config } from '../config';
import { logger } from '../config/logger';
import { subscriptionService } from './subscriptionService';

type TelegramBotType = any; // node-telegram-bot-api doesn't export types

export class NotificationService {
  private telegramBot: TelegramBotType = null;
  private emailTransporter: any = null;

  constructor() {
    if (config.telegram.botToken) {
      this.telegramBot = new TelegramBot(config.telegram.botToken, { polling: false });
    }

    if (config.email.smtpUser && config.email.smtpPassword) {
      this.emailTransporter = nodemailer.createTransport({
        host: config.email.smtpHost,
        port: config.email.smtpPort,
        secure: config.email.smtpPort === 465,
        auth: {
          user: config.email.smtpUser,
          pass: config.email.smtpPassword,
        },
      });
    }
  }

  async sendTelegramAlert(message: string): Promise<boolean> {
    if (!this.telegramBot || !config.telegram.chatId) {
      logger.warn(
        { hasBotToken: !!config.telegram.botToken, hasChatId: !!config.telegram.chatId, botExists: !!this.telegramBot },
        'Telegram bot not configured - check TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in .env'
      );
      return false;
    }

    try {
      logger.debug({ chatId: config.telegram.chatId }, 'Sending Telegram message...');
      
      await this.telegramBot.sendMessage(config.telegram.chatId, message, {
        parse_mode: 'HTML',
      });
      
      logger.info({ chatId: config.telegram.chatId }, '✅ Telegram message sent successfully');
      return true;
    } catch (err) {
      logger.error({ err, chatId: config.telegram.chatId }, '❌ Error sending Telegram message');
      return false;
    }
  }

  async sendEmailAlert(to: string, subject: string, html: string): Promise<boolean> {
    if (!this.emailTransporter) {
      logger.warn('Email not configured');
      return false;
    }

    try {
      await this.emailTransporter.sendMail({
        from: config.email.emailFrom,
        to,
        subject,
        html,
      });
      logger.info({ to }, 'Email sent');
      return true;
    } catch (err) {
      logger.error({ err }, 'Error sending email');
      return false;
    }
  }

  formatDealAlert(listing: any, analysis: any): string {
    return `
<b>🎯 Great Deal Found!</b>

<b>${listing.title}</b>
💰 Price: $${listing.price}
📍 Location: ${listing.location}
🛏️ Bedrooms: ${listing.bedrooms}

<b>Analysis:</b>
⭐ Deal Score: ${analysis.deal_score}/100
📊 Price Evaluation: ${analysis.price_evaluation}
⚠️ Scam Risk: ${analysis.scam_risk.level}
🎯 Alert Priority: ${analysis.alert_priority}

<b>Summary:</b> ${analysis.summary}

<a href="${listing.link}">View Listing</a>
    `;
  }

  formatScamAlert(listing: any, analysis: any): string {
    return `
<b>⚠️ High Scam Risk Alert!</b>

<b>${listing.title}</b>
💰 Price: $${listing.price}
📍 Location: ${listing.location}

<b>Risk Assessment:</b>
⚠️ Level: ${analysis.scam_risk.level}
📝 Reason: ${analysis.scam_risk.reason}

<b>Recommendation:</b> Be cautious with this listing.

<a href="${listing.link}">View Listing</a>
    `;
  }

  /**
   * Send a deal alert respecting user's subscription tier
   * Free: 3 alerts/day (delayed), Premium: instant alerts
   */
  async sendDealAlertWithQuota(
    userId: string,
    listing: any,
    analysis: any,
    message: string
  ): Promise<{ sent: boolean; reason: string }> {
    try {
      // Check if user can send alert based on quota
      const canSend = await subscriptionService.canSendAlert(userId);

      if (!canSend) {
        const { count, limit } = await subscriptionService.getTodayUsage(userId);
        logger.info(
          { userId, count, limit },
          'Alert quota exceeded for free tier user - will be batched in daily digest'
        );
        return {
          sent: false,
          reason: `Alert quota exceeded (${count}/${limit}). Upgrade to Premium for instant alerts.`,
        };
      }

      // Send the alert
      logger.debug({ userId, listingId: listing.id }, 'Calling sendTelegramAlert...');
      const sent = await this.sendTelegramAlert(message);
      logger.debug({ userId, listingId: listing.id, sent }, 'sendTelegramAlert result');

      if (sent) {
        // Increment usage counter
        await subscriptionService.incrementAlertUsage(userId);
        const { count, limit } = await subscriptionService.getTodayUsage(userId);

        logger.info(
          { userId, listingId: listing.id, count, limit },
          '📨 Alert delivered successfully'
        );

        return {
          sent: true,
          reason: `Alert sent (${count}/${limit})`,
        };
      }

      logger.warn({ userId, listingId: listing.id }, '❌ Failed to send notification via Telegram');
      return { sent: false, reason: 'Failed to send notification' };
    } catch (err: any) {
      logger.error({ err, userId }, 'Error in sendDealAlertWithQuota');
      return { sent: false, reason: 'System error sending alert' };
    }
  }

  /**
   * Queue an alert for batch digest (used when free tier quota is exceeded)
   */
  async queueAlertForDigest(userId: string, listing: any, analysis: any): Promise<boolean> {
    logger.info({ userId, listingId: listing.id }, 'Queuing alert for daily digest');
    // TODO: Implement batch digest queue in Redis/database
    return true;
  }

  /**
   * Send daily digest of queued alerts for free tier users
   */
  async sendDailyDigest(userId: string, queuedAlerts: any[]): Promise<boolean> {
    if (!this.telegramBot || !config.telegram.chatId) {
      logger.warn('Telegram bot not configured');
      return false;
    }

    try {
      const digest = `
<b>📨 Daily Deal Digest</b>

You have ${queuedAlerts.length} new deals today:

${queuedAlerts
  .map(
    (alert, idx) =>
      `${idx + 1}. <b>${alert.listing.title}</b> - $${alert.listing.price}
   Score: ${alert.analysis.deal_score}/100
   <a href="${alert.listing.link}">View</a>`
  )
  .join('\n\n')}

<b>Upgrade to Premium</b> for instant alerts: /upgrade
      `;

      await this.telegramBot.sendMessage(config.telegram.chatId, digest, {
        parse_mode: 'HTML',
      });

      logger.info({ userId, count: queuedAlerts.length }, 'Daily digest sent');
      return true;
    } catch (err) {
      logger.error({ err }, 'Error sending daily digest');
      return false;
    }
  }
}

export const notificationService = new NotificationService();
