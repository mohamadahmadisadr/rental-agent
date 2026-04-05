// This file is deprecated - using Supabase instead of direct PostgreSQL connections
// See src/utils/supabase/client.ts for database client configuration

import { logger } from '../config/logger';

// Kept for backwards compatibility only
export async function testConnection(): Promise<void> {
  logger.info('Using Supabase for database connections');
}

export async function closePool(): Promise<void> {
  logger.info('Supabase connections managed automatically');
}

export function getPool(): any {
  throw new Error('PostgreSQL pool is deprecated. Use Supabase client instead.');
}
