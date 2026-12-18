import express from 'express'; //expres creates the backend application
import helmet from 'helmet'; //adds security headers to the backend application
import cors from 'cors'; // controls which frontend applications can access the backend application
import cookieParser from 'cookie-parser'; //reads cookies sent by the browser 
import { env } from './config/env.js';
import apiRoutes from './routes/index.js';
import { apiLimiter } from './middleware/rateLimit.middleware.js';
import { notFound, errorHandler } from './middleware/error.middleware.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 'loopback'); // the Vite dev proxy forwards requests from localhost
  app.use(helmet());
  app.use(cors({ origin: env.clientOrigin, credentials: true }));
  // JSON bodies up to 100 KB, except a business logo upload (an image, checked again in its validator)
  const smallJson = express.json({ limit: '100kb' });
  const logoJson = express.json({ limit: '800kb' });
  app.use((req, res, next) => (req.path === '/api/providers/me/logo' ? logoJson : smallJson)(req, res, next));
  app.use(cookieParser());

  app.use('/api', apiLimiter, apiRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
