import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { seedDatabaseIfEmpty } from './syntheticData.js';

async function main() {
  const force = process.argv.includes('--force');
  await connectDatabase(env.mongodbUri);
  const result = await seedDatabaseIfEmpty(force);
  console.log('Wrappit seed result:', JSON.stringify(result));
  await disconnectDatabase();
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
