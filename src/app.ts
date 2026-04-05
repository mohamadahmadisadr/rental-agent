import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { httpLogger } from './config/logger';
import apiRoutes from './routes/api';
import { errorHandler } from './utils/errorHandler';

const app = express();

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(httpLogger);

// Routes
app.use('/api', apiRoutes);

// 404 handler
app.use((req: express.Request, res: express.Response) => {
  res.status(404).json({ success: false, error: 'Route not found' });
});

// Error handler (must be last)
app.use(errorHandler);

export default app;
