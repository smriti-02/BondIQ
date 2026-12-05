import fs from 'node:fs';

if (fs.existsSync('frontend/dist/index.html')) {
  fs.rmSync('dist', { recursive: true, force: true });
  fs.cpSync('frontend/dist', 'dist', { recursive: true });
}
