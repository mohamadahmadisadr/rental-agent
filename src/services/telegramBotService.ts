import { config } from '../config';
import { logger } from '../config/logger';
import { subscriptionService } from './subscriptionService';

const TelegramBot = require('node-telegram-bot-api');

type TelegramBotType = any;

export class TelegramBotService {
  private bot: TelegramBotType = null;

  constructor() {
    if (!config.telegram.botToken) {
      logger.warn('Telegram bot token not configured - bot commands disabled');
      return;
    }

    // Create bot with polling enabled for command handling
    this.bot = new TelegramBot(config.telegram.botToken, { polling: true });

    this.setupCommandHandlers();
    logger.info('Telegram bot command handlers initialized');
  }

  private setupCommandHandlers(): void {
    if (!this.bot) return;

    // /start - Welcome message
    this.bot.onText(/\/start/, (msg: any) => {
      this.handleStartCommand(msg);
    });

    // /status - Check subscription status
    this.bot.onText(/\/status/, (msg: any) => {
      this.handleStatusCommand(msg);
    });

    // /quota - Check alert quota
    this.bot.onText(/\/quota/, (msg: any) => {
      this.handleQuotaCommand(msg);
    });

    // /upgrade - Upgrade to premium
    this.bot.onText(/\/upgrade/, (msg: any) => {
      this.handleUpgradeCommand(msg);
    });

    // /downgrade - Downgrade to free
    this.bot.onText(/\/downgrade/, (msg: any) => {
      this.handleDowngradeCommand(msg);
    });

    // /plans - View pricing plans
    this.bot.onText(/\/plans/, (msg: any) => {
      this.handlePlansCommand(msg);
    });

    // /help - Show available commands
    this.bot.onText(/\/help/, (msg: any) => {
      this.handleHelpCommand(msg);
    });

    // Handle any other message
    this.bot.on('message', (msg: any) => {
      // Only respond to direct messages, not command handlers
      if (msg.text && !msg.text.startsWith('/')) {
        this.handleGenericMessage(msg);
      }
    });

    // Error handler
    this.bot.on('polling_error', (error: any) => {
      logger.error({ error }, 'Telegram polling error');
    });
  }

  private async handleStartCommand(msg: any): Promise<void> {
    const chatId = msg.chat.id;
    const telegramId = msg.from.id.toString();

    try {
      // Create user with free tier
      await subscriptionService.getOrCreateUser(telegramId);

      const welcome = `
👋 <b>Welcome to AI Rental Deal Finder!</b>

I'll notify you about great rental deals in your area, analyze scam risks, and help you save money.

<b>Your Account:</b>
🎫 Tier: Free (3 alerts/day)
📊 Instant Alerts: ❌

<b>Available Commands:</b>
/status - Check your subscription
/quota - View today's alert usage
/plans - See pricing plans
/upgrade - Upgrade to Premium for $9.99/month
/help - List all commands

Use /upgrade to get instant alerts!
      `;

      await this.bot.sendMessage(chatId, welcome, { parse_mode: 'HTML' });
      logger.info({ telegramId }, 'Start command processed');
    } catch (err) {
      logger.error({ err, telegramId }, 'Error handling start command');
      await this.bot.sendMessage(chatId, '❌ Error initializing account. Please try again later.');
    }
  }

  private async handleStatusCommand(msg: any): Promise<void> {
    const chatId = msg.chat.id;
    const telegramId = msg.from.id.toString();

    try {
      const user = await subscriptionService.getOrCreateUser(telegramId);
      if (!user) {
        await this.bot.sendMessage(chatId, '❌ Error fetching account. Please try /start');
        return;
      }

      const subscription = subscriptionService.getSubscriptionDetails(user.subscription_tier);
      const usage = await subscriptionService.getTodayUsage(user.id);

      const status = `
📊 <b>Your Subscription Status</b>

<b>Current Plan:</b> ${user.subscription_tier.toUpperCase()}
💰 Price: $${subscription.price_monthly}/month
⚡ Instant Alerts: ${subscription.features.instant_alerts ? '✅' : '❌'}
🔍 Scam Detection: ${subscription.features.scam_detection ? '✅' : '❌'}

<b>Today's Usage:</b>
📈 Alerts Sent: ${usage.count}/${usage.limit}
📍 Remaining: ${Math.max(0, usage.limit - usage.count)}

${
  user.subscription_tier === 'free'
    ? '\n💡 <b>Upgrade to Premium</b> for instant alerts and no limits!\nUse /upgrade'
    : '\n✨ You have premium access! Enjoy your unlimited alerts.'
}
      `;

      await this.bot.sendMessage(chatId, status, { parse_mode: 'HTML' });
      logger.info({ telegramId, tier: user.subscription_tier }, 'Status command processed');
    } catch (err) {
      logger.error({ err, telegramId }, 'Error handling status command');
      await this.bot.sendMessage(chatId, '❌ Error fetching status. Please try again later.');
    }
  }

  private async handleQuotaCommand(msg: any): Promise<void> {
    const chatId = msg.chat.id;
    const telegramId = msg.from.id.toString();

    try {
      const user = await subscriptionService.getOrCreateUser(telegramId);
      if (!user) {
        await this.bot.sendMessage(chatId, '❌ Error fetching account. Please try /start');
        return;
      }

      const usage = await subscriptionService.getTodayUsage(user.id);
      const canSend = await subscriptionService.canSendAlert(user.id);

      const progressEmoji =
        usage.count === 0
          ? '🟩🟩🟩'
          : usage.count === 1
            ? '🟥🟩🟩'
            : usage.count === 2
              ? '🟥🟥🟩'
              : '🟥🟥🟥';

      const quota = `
📈 <b>Today's Alert Quota</b>

Alerts Used: <b>${usage.count}/${usage.limit}</b>
${progressEmoji}

Status: ${canSend ? '✅ Can receive alerts' : '⚠️ Daily limit reached'}

${
  !canSend && user.subscription_tier === 'free'
    ? '\n💡 Premium users get unlimited alerts. Use /upgrade'
    : ''
}
      `;

      await this.bot.sendMessage(chatId, quota, { parse_mode: 'HTML' });
      logger.info({ telegramId, count: usage.count, limit: usage.limit }, 'Quota command processed');
    } catch (err) {
      logger.error({ err, telegramId }, 'Error handling quota command');
      await this.bot.sendMessage(chatId, '❌ Error fetching quota. Please try again later.');
    }
  }

  private async handleUpgradeCommand(msg: any): Promise<void> {
    const chatId = msg.chat.id;
    const telegramId = msg.from.id.toString();

    try {
      const user = await subscriptionService.getOrCreateUser(telegramId);
      if (!user) {
        await this.bot.sendMessage(chatId, '❌ Error fetching account. Please try /start');
        return;
      }

      if (user.subscription_tier === 'premium') {
        await this.bot.sendMessage(
          chatId,
          '✨ You are already a Premium member! Enjoy unlimited alerts.',
          { parse_mode: 'HTML' }
        );
        return;
      }

      // Upgrade the user
      const success = await subscriptionService.upgradeToPremium(user.id);

      if (success) {
        const upgrade = `
🎉 <b>Welcome to Premium!</b>

You now have:
✅ Unlimited instant alerts
✅ Priority notifications
✅ Advanced scam detection
✅ Priority support

Your premium access is active immediately!

<b>Next Steps:</b>
Use /status to view your new plan details.
All new deals will arrive instantly!
        `;

        await this.bot.sendMessage(chatId, upgrade, { parse_mode: 'HTML' });
        logger.info({ telegramId }, 'User upgraded to premium');
      } else {
        await this.bot.sendMessage(chatId, '❌ Error upgrading account. Please try again later.');
      }
    } catch (err) {
      logger.error({ err, telegramId }, 'Error handling upgrade command');
      await this.bot.sendMessage(chatId, '❌ Error processing upgrade. Please try again later.');
    }
  }

  private async handleDowngradeCommand(msg: any): Promise<void> {
    const chatId = msg.chat.id;
    const telegramId = msg.from.id.toString();

    try {
      const user = await subscriptionService.getOrCreateUser(telegramId);
      if (!user) {
        await this.bot.sendMessage(chatId, '❌ Error fetching account. Please try /start');
        return;
      }

      if (user.subscription_tier === 'free') {
        await this.bot.sendMessage(
          chatId,
          '📌 You are already on the Free plan (3 alerts/day).',
          { parse_mode: 'HTML' }
        );
        return;
      }

      // Downgrade the user
      const success = await subscriptionService.downgradeToFree(user.id);

      if (success) {
        const downgrade = `
⬇️ <b>Downgraded to Free Plan</b>

Your new limits:
📌 3 alerts per day
⏱️ Batched in daily digest
💰 Free forever

You can upgrade anytime with /upgrade
        `;

        await this.bot.sendMessage(chatId, downgrade, { parse_mode: 'HTML' });
        logger.info({ telegramId }, 'User downgraded to free');
      } else {
        await this.bot.sendMessage(chatId, '❌ Error downgrading account. Please try again later.');
      }
    } catch (err) {
      logger.error({ err, telegramId }, 'Error handling downgrade command');
      await this.bot.sendMessage(chatId, '❌ Error processing downgrade. Please try again later.');
    }
  }

  private async handlePlansCommand(msg: any): Promise<void> {
    const chatId = msg.chat.id;

    try {
      const plans = `
💰 <b>Pricing Plans</b>

<b>🆓 FREE TIER</b>
Price: $0/month
Alerts: 3 per day
Type: Daily digest
✅ Scam detection
✅ Deal ranking
❌ Instant alerts

<b>⭐ PREMIUM TIER</b>
Price: $9.99/month
Alerts: Unlimited
Type: Instant delivery
✅ Scam detection
✅ Deal ranking
✅ Instant alerts
✅ Priority support

<b>Ready to upgrade?</b>
Use /upgrade to start your premium membership!
      `;

      await this.bot.sendMessage(chatId, plans, { parse_mode: 'HTML' });
      logger.info({}, 'Plans command processed');
    } catch (err) {
      logger.error({ err }, 'Error handling plans command');
      await this.bot.sendMessage(chatId, '❌ Error fetching plans. Please try again later.');
    }
  }

  private async handleHelpCommand(msg: any): Promise<void> {
    const chatId = msg.chat.id;

    try {
      const help = `
❓ <b>Available Commands</b>

/start - Welcome & setup
/status - Check subscription & usage
/quota - View today's alert limit
/plans - Show pricing plans
/upgrade - Upgrade to Premium ($9.99/mo)
/downgrade - Switch to Free plan
/help - Show this help message

<b>Subscription Plans:</b>
🆓 Free: 3 alerts/day
⭐ Premium: Unlimited alerts

<b>How it works:</b>
1️⃣ We find great rental deals
2️⃣ We analyze scam risk
3️⃣ We send you instant alerts (Premium) or daily digest (Free)
4️⃣ You save time and money!

Need support? Check /status for your account details.
      `;

      await this.bot.sendMessage(chatId, help, { parse_mode: 'HTML' });
      logger.info({}, 'Help command processed');
    } catch (err) {
      logger.error({ err }, 'Error handling help command');
      await this.bot.sendMessage(chatId, '❌ Error fetching help. Please try again later.');
    }
  }

  private async handleGenericMessage(msg: any): Promise<void> {
    const chatId = msg.chat.id;
    const text = msg.text || '';

    // Only respond if message looks like it needs a response
    if (text.length < 100) {
      const response = `
👋 I didn't understand that command.

Here are the commands I recognize:
/start - Get started
/status - Check your subscription
/quota - View alert usage
/plans - See pricing
/upgrade - Go Premium!
/help - Show all commands

What would you like to do?
      `;

      try {
        await this.bot.sendMessage(chatId, response, { parse_mode: 'HTML' });
      } catch (err) {
        logger.error({ err }, 'Error sending help message');
      }
    }
  }

  /**
   * Send a message to user (for alerts, etc)
   */
  async sendUserMessage(telegramId: string, message: string, parseMode: string = 'HTML'): Promise<boolean> {
    if (!this.bot) {
      logger.warn('Telegram bot not configured');
      return false;
    }

    try {
      await this.bot.sendMessage(telegramId, message, { parse_mode: parseMode });
      return true;
    } catch (err) {
      logger.error({ err, telegramId }, 'Error sending user message');
      return false;
    }
  }

  /**
   * Check if bot is configured
   */
  isConfigured(): boolean {
    return this.bot !== null;
  }
}

// Export singleton instance
export const telegramBotService = new TelegramBotService();
