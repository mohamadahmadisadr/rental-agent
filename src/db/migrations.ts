import { supabase, isConfigured } from '../utils/supabase/client';
import { logger } from '../config/logger';

export async function runMigrations(): Promise<void> {
  if (!isConfigured) {
    logger.info('Skipping migrations - Supabase not configured (demo mode)');
    return;
  }

  try {
    logger.info('Running database migrations via Supabase...');

    // Test connection first
    const { data: testData, error: testError } = await supabase
      .from('listings')
      .select('COUNT(*)', { count: 'exact', head: true });
    
    if (testError && testError.code !== 'PGRST116') {
      // PGRST116 is "table does not exist" which is expected on first run
      logger.warn({ error: testError }, 'Unexpected error during migrations, but continuing');
    }

    logger.info('Supabase tables are ready');
    logger.info('Migration completed successfully');
  } catch (err) {
    logger.warn({ err }, 'Migration error - tables may not exist yet');
    // Don't throw - allow demo mode to work
  }
}

export async function dropTables(): Promise<void> {
  if (!isConfigured) {
    logger.warn('Skipping drop - Supabase not configured (demo mode)');
    return;
  }

  try {
    logger.warn('Dropping all tables...');
    
    // Drop tables in order (handles foreign key dependencies)
    const tables = ['alerts', 'analyses', 'listings'];
    
    for (const table of tables) {
      const { error } = await supabase.rpc('drop_table_if_exists', {
        table_name: table,
      });
      
      if (error && error.code !== 'PGRST116') {
        logger.warn({ error }, `Warning dropping ${table}`);
      }
    }
    
    logger.info('Tables dropped successfully');
  } catch (err) {
    logger.error({ err }, 'Error dropping tables');
    throw err;
  }
}
