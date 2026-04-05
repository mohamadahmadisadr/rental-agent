import { config } from './config';
import { logger } from './config/logger';
import app from './app';
import { testConnection } from './utils/supabase/client';
import { runMigrations } from './db/migrations';
import { telegramBotService } from './services/telegramBotService';
import { runRentalWorker } from './workers/rentalWorker';

async function main(): Promise<void> {
  try {
    logger.info({ env: config.env, port: config.port }, 'Starting AI Rental Backend');

    // Test Supabase connection (non-blocking)
    try {
      await testConnection();
    } catch (err) {
      logger.warn({ err }, 'Supabase connection test failed - continuing in demo mode');
    }

    // Run migrations (non-blocking)
    try {
      await runMigrations();
    } catch (err) {
      logger.warn({ err }, 'Migrations failed - continuing in demo mode');
    }

    // Start Express server
    const server = app.listen(config.port, () => {
      logger.info({ port: config.port }, 'Server started');
    });

    // Initialize Telegram bot command handlers
    if (telegramBotService.isConfigured()) {
      logger.info('Telegram bot command handlers active');
    } else {
      logger.info('Telegram bot not configured - skipping bot initialization');
    }

    // Start automatic rental worker (runs every 5 minutes)
    logger.info('Starting automatic rental analysis worker...');
    runRentalWorker();

    // Graceful shutdown
    process.on('SIGTERM', async () => {
      logger.info('SIGTERM received, shutting down gracefully...');
      server.close(() => {
        logger.info('Server closed');
        process.exit(0);
      });
    });
  } catch (err) {
    logger.error({ err }, 'Fatal error on startup');
    process.exit(1);
  }
}

main();
