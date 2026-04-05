import { createClient } from '@supabase/supabase-js';
import { logger } from '../../config/logger';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

// Allow running without Supabase in development mode
let supabase: any = null;
let isConfigured = false;

if (supabaseUrl && supabaseServiceKey) {
  try {
    supabase = createClient(supabaseUrl, supabaseServiceKey);
    isConfigured = true;
    logger.info('Supabase client initialized');
  } catch (err) {
    logger.warn({ err }, 'Failed to initialize Supabase client');
  }
} else {
  logger.warn('Supabase credentials not configured - running in demo mode');
  logger.warn('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env to enable');
}

export { supabase, isConfigured };

export async function testConnection(): Promise<void> {
  if (!isConfigured) {
    logger.info('Skipping Supabase connection test (demo mode)');
    return;
  }

  try {
    const { data, error } = await supabase
      .from('listings')
      .select('COUNT(*)', { count: 'exact', head: true });
    
    // Ignore "table not found" error (PGRST116) - tables will be created by migrations
    if (error && error.code !== 'PGRST116') {
      throw error;
    }
    
    logger.info('Supabase connection successful');
  } catch (err) {
    logger.error({ err }, 'Supabase connection failed');
    throw err;
  }
}
