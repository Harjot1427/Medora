import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import auth from './routes/auth.js';
import resources from './routes/resources.js';
import dashboard from './routes/dashboard.js';
import { authenticate, errorHandler } from './middleware/auth.js';

export function makeApp() {
  const app = express();
  const origin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin, credentials: true }));
  app.use(express.json({ limit: '200kb' }));
  app.use(cookieParser());

  // Allow mutations from the approved frontend.
  app.use((req, res, next) => {
    const safeMethods = ['GET', 'HEAD', 'OPTIONS'];

    if (safeMethods.includes(req.method)) {
      return next();
    }

    const requestOrigin = req.headers.origin;

    if (requestOrigin && requestOrigin !== origin) {
      return res.status(403).json({
        message: 'Unapproved request origin.'
      });
    }

    if (
      req.headers['sec-fetch-site'] === 'cross-site' &&
      requestOrigin !== origin
    ) {
      return res.status(403).json({
        message: 'Cross-site mutation rejected.'
      });
    }

    next();
  });

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/auth', auth);
  app.use('/api', authenticate, dashboard, resources);

  app.use((req, res) => {
    res.status(404).json({ message: 'Route not found.' });
  });

  app.use(errorHandler);

  return app;
}