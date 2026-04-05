import pino from 'pino';
import { config } from './index';

const logLevel = config.logLevel || 'info';

const pinoConfig: any = {
  level: logLevel,
};

// Only use pino-pretty in development
if (config.env === 'development') {
  pinoConfig.transport = {
    target: 'pino-pretty',
    options: {
      colorize: true,
      singleLine: false,
      translateTime: 'SYS:standard',
    },
  };
}

export const logger = pino(pinoConfig);

export const pinoHttp = require('pino-http');

export const httpLogger = pinoHttp({
  logger,
  useLevel: logLevel,
});
