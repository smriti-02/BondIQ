import { pathToFileURL } from 'node:url';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { apiRouter } from './routes/apiRoutes.js';
import { seedDatabaseIfEmpty } from './seed/syntheticData.js';

export function createApp(): express.Express {
  const app = express();
  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigin === '*' ? true : env.corsOrigin,
      credentials: true,
    })
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  if (env.nodeEnv !== 'test') {
    app.use(morgan('short'));
  }

  app.use('/api', apiRouter);
  app.use(errorHandler);
  return app;
}

async function startServer(): Promise<void> {
  try {
    await connectDatabase(env.mongodbUri, {
      serverSelectionTimeoutMS: env.nodeEnv === 'production' ? 30000 : 3000,
    });
    console.log('Connected to MongoDB');
  } catch (err) {
    if (env.nodeEnv === 'production') {
      throw err;
    }
    console.warn(
      `MongoDB unavailable at "${env.mongodbUri}". Starting in-memory MongoDB for local development...`
    );
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const mongod = await MongoMemoryServer.create();
    await connectDatabase(mongod.getUri());
    console.log('Connected to in-memory MongoDB (development fallback)');
  }

  if (env.autoSeed) {
    const seedResult = await seedDatabaseIfEmpty(false);
    console.log('Auto-seed check:', JSON.stringify(seedResult));
  }

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`BondIQ backend listening on port ${env.port}`);
  });
}

const isDirectRun =
  typeof process.argv[1] === 'string' &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun && env.nodeEnv !== 'test' && !process.env['VITEST']) {
  startServer().catch((err) => {
    console.error('Failed to start BondIQ backend:', err);
    process.exit(1);
  });
}
