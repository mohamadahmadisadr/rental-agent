import { supabase, isConfigured } from '../utils/supabase/client';
import { logger } from '../config/logger';
import { User, SubscriptionTier, AlertUsageRecord, Subscription } from '../types';
import { v4 as uuidv4 } from 'uuid';

export class SubscriptionService {
  // Default quotas
  private readonly FREE_TIER_DAILY_QUOTA = 3;
  private readonly PREMIUM_TIER_DAILY_QUOTA = 999; // Effectively unlimited

  /**
   * Get or create a user with default free tier
   */
  async getOrCreateUser(telegramId?: string, email?: string): Promise<User | null> {
    if (!isConfigured) {
      logger.warn('Supabase not configured - returning demo user');
      return this.getDemoUser();
    }

    try {
      // Try to find existing user by telegram_id or email
      let query = supabase.from('users').select('*');

      if (telegramId) {
        query = query.eq('telegram_id', telegramId);
      } else if (email) {
        query = query.eq('email', email);
      } else {
        return null;
      }

      const { data: users, error } = await query;

      if (error) {
        logger.error({ error }, 'Error fetching user');
        return null;
      }

      if (users && users.length > 0) {
        return users[0] as User;
      }

      // Create new user with free tier
      const newUser: User = {
        id: uuidv4(),
        telegram_id: telegramId,
        email: email,
        subscription_tier: 'free',
        alerts_quota_per_day: this.FREE_TIER_DAILY_QUOTA,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const { error: createError } = await supabase.from('users').insert([newUser]);

      if (createError) {
        logger.error({ error: createError }, 'Error creating user');
        return null;
      }

      logger.info({ userId: newUser.id }, 'New user created with free tier');
      return newUser;
    } catch (err) {
      logger.error({ err }, 'Error in getOrCreateUser');
      return null;
    }
  }

  /**
   * Check if user can send an alert (hasn't exceeded daily quota)
   */
  async canSendAlert(userId: string): Promise<boolean> {
    if (!isConfigured) {
      return true; // Demo mode - allow all alerts
    }

    try {
      // Get user's subscription tier
      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('subscription_tier, alerts_quota_per_day')
        .eq('id', userId)
        .single();

      if (userError || !userData) {
        logger.error({ error: userError }, 'Error fetching user for alert check');
        return false;
      }

      const quotaLimit = userData.alerts_quota_per_day;

      // Premium users get unlimited alerts
      if (userData.subscription_tier === 'premium') {
        return true;
      }

      // Check today's usage
      const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD format
      const { data: usage, error: usageError } = await supabase
        .from('alert_usage')
        .select('alert_count')
        .eq('user_id', userId)
        .eq('date', today)
        .single();

      if (usageError && usageError.code !== 'PGRST116') {
        // PGRST116 = not found (first alert of the day)
        logger.error({ error: usageError }, 'Error checking alert usage');
        return false;
      }

      const currentCount = usage?.alert_count || 0;
      const canSend = currentCount < quotaLimit;

      logger.info(
        { userId, tier: userData.subscription_tier, currentCount, quotaLimit, canSend },
        'Alert quota check'
      );

      return canSend;
    } catch (err) {
      logger.error({ err }, 'Error in canSendAlert');
      return false;
    }
  }

  /**
   * Increment alert usage for today
   */
  async incrementAlertUsage(userId: string): Promise<boolean> {
    if (!isConfigured) {
      return true; // Demo mode
    }

    try {
      const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD format

      // Check if usage record exists for today
      const { data: existingUsage, error: fetchError } = await supabase
        .from('alert_usage')
        .select('id, alert_count')
        .eq('user_id', userId)
        .eq('date', today)
        .single();

      if (fetchError && fetchError.code !== 'PGRST116') {
        logger.error({ error: fetchError }, 'Error fetching alert usage');
        return false;
      }

      if (existingUsage) {
        // Increment existing record
        const { error: updateError } = await supabase
          .from('alert_usage')
          .update({
            alert_count: existingUsage.alert_count + 1,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existingUsage.id);

        if (updateError) {
          logger.error({ error: updateError }, 'Error updating alert usage');
          return false;
        }
      } else {
        // Create new usage record
        const usageRecord: AlertUsageRecord = {
          id: uuidv4(),
          user_id: userId,
          date: today,
          alert_count: 1,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };

        const { error: insertError } = await supabase.from('alert_usage').insert([usageRecord]);

        if (insertError) {
          logger.error({ error: insertError }, 'Error creating alert usage record');
          return false;
        }
      }

      return true;
    } catch (err) {
      logger.error({ err }, 'Error in incrementAlertUsage');
      return false;
    }
  }

  /**
   * Get today's alert usage for a user
   */
  async getTodayUsage(userId: string): Promise<{ count: number; limit: number }> {
    if (!isConfigured) {
      return { count: 0, limit: this.FREE_TIER_DAILY_QUOTA };
    }

    try {
      const today = new Date().toISOString().split('T')[0];

      // Get user's quota
      const { data: userData } = await supabase
        .from('users')
        .select('alerts_quota_per_day')
        .eq('id', userId)
        .single();

      const limit = userData?.alerts_quota_per_day || this.FREE_TIER_DAILY_QUOTA;

      // Get today's usage
      const { data: usage } = await supabase
        .from('alert_usage')
        .select('alert_count')
        .eq('user_id', userId)
        .eq('date', today)
        .single();

      const count = usage?.alert_count || 0;

      return { count, limit };
    } catch (err) {
      logger.error({ err }, 'Error in getTodayUsage');
      return { count: 0, limit: this.FREE_TIER_DAILY_QUOTA };
    }
  }

  /**
   * Upgrade user to premium tier
   */
  async upgradeToPremium(userId: string): Promise<boolean> {
    if (!isConfigured) {
      return true;
    }

    try {
      const { error } = await supabase
        .from('users')
        .update({
          subscription_tier: 'premium',
          alerts_quota_per_day: this.PREMIUM_TIER_DAILY_QUOTA,
          premium_activated_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId);

      if (error) {
        logger.error({ error }, 'Error upgrading to premium');
        return false;
      }

      logger.info({ userId }, 'User upgraded to premium');
      return true;
    } catch (err) {
      logger.error({ err }, 'Error in upgradeToPremium');
      return false;
    }
  }

  /**
   * Downgrade user to free tier
   */
  async downgradeToFree(userId: string): Promise<boolean> {
    if (!isConfigured) {
      return true;
    }

    try {
      const { error } = await supabase
        .from('users')
        .update({
          subscription_tier: 'free',
          alerts_quota_per_day: this.FREE_TIER_DAILY_QUOTA,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId);

      if (error) {
        logger.error({ error }, 'Error downgrading to free');
        return false;
      }

      logger.info({ userId }, 'User downgraded to free tier');
      return true;
    } catch (err) {
      logger.error({ err }, 'Error in downgradeToFree');
      return false;
    }
  }

  /**
   * Get subscription details for a tier
   */
  getSubscriptionDetails(tier: SubscriptionTier): Subscription {
    const plans: Record<SubscriptionTier, Subscription> = {
      free: {
        tier: 'free',
        daily_alert_limit: this.FREE_TIER_DAILY_QUOTA,
        features: {
          instant_alerts: false,
          daily_digest: true,
          scam_detection: true,
        },
        price_monthly: 0,
      },
      premium: {
        tier: 'premium',
        daily_alert_limit: this.PREMIUM_TIER_DAILY_QUOTA,
        features: {
          instant_alerts: true,
          daily_digest: true,
          scam_detection: true,
        },
        price_monthly: 9.99,
      },
    };

    return plans[tier];
  }

  /**
   * Demo user when Supabase is not configured
   */
  private getDemoUser(): User {
    return {
      id: 'demo-user',
      subscription_tier: 'premium',
      alerts_quota_per_day: this.PREMIUM_TIER_DAILY_QUOTA,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
  }
}

// Export singleton instance
export const subscriptionService = new SubscriptionService();
