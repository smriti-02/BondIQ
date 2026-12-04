import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDatabase, disconnectDatabase } from '../backend/dist/config/db.js';
import { createApp } from '../backend/dist/server.js';
import { seedDatabaseIfEmpty } from '../backend/dist/seed/syntheticData.js';

const BACKEND_PORT = 4010;
const FRONTEND_PORT = 5183;
const SCREENSHOT_DIR =
  'C:/Users/Harsh/.gemini/antigravity/brain/5259851b-efc1-4b4f-afbe-b89da50c1a54/screenshots';

async function waitForUrl(url, timeoutMs = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function main() {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const mongod = await MongoMemoryServer.create();
  await connectDatabase(mongod.getUri());
  await seedDatabaseIfEmpty(true);

  const app = createApp();
  const server = app.listen(BACKEND_PORT);
  await waitForUrl(`http://localhost:${BACKEND_PORT}/api/health`);

  const vite = spawn(
    process.platform === 'win32' ? 'npm.cmd' : 'npm',
    ['run', 'dev', '--workspace=@bondiq/frontend', '--', '--port', String(FRONTEND_PORT), '--strictPort'],
    {
      stdio: 'pipe',
      shell: true,
      env: {
        ...process.env,
        VITE_BACKEND_URL: `http://localhost:${BACKEND_PORT}`,
      },
    }
  );

  let code = 1;
  try {
    await waitForUrl(`http://localhost:${FRONTEND_PORT}`);
    const pw = spawn(
      process.platform === 'win32' ? 'npx.cmd' : 'npx',
      ['playwright', 'test', '--config', 'frontend/playwright.config.ts'],
      {
        stdio: 'inherit',
        shell: true,
        env: {
          ...process.env,
          PLAYWRIGHT_BASE_URL: `http://localhost:${FRONTEND_PORT}`,
          QA_SCREENSHOT_DIR: SCREENSHOT_DIR,
        },
      }
    );
    code = (await new Promise((resolve) => pw.on('exit', resolve))) ?? 1;
  } finally {
    if (process.platform === 'win32' && vite.pid) {
      spawn('taskkill', ['/pid', String(vite.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      vite.kill('SIGKILL');
    }
    server.closeAllConnections?.();
    server.close();
    await disconnectDatabase();
    await mongod.stop();
  }
  process.exit(code);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
