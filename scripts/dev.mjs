import { spawn } from 'node:child_process';

const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function launch(name, args) {
  const child = spawn(npmCmd, args, {
    stdio: ['inherit', 'pipe', 'pipe'],
    shell: true,
  });

  child.stdout?.on('data', (chunk) => {
    for (const line of String(chunk).split(/\r?\n/)) {
      if (line) console.log(`[${name}] ${line}`);
    }
  });
  child.stderr?.on('data', (chunk) => {
    for (const line of String(chunk).split(/\r?\n/)) {
      if (line) console.error(`[${name}] ${line}`);
    }
  });

  return child;
}

const backend = launch('backend', ['run', 'dev', '--workspace=@bondiq/backend']);
const frontend = launch('frontend', ['run', 'dev', '--workspace=@bondiq/frontend']);

function shutdown(code = 0) {
  for (const child of [backend, frontend]) {
    if (!child.pid) continue;
    if (process.platform === 'win32') {
      spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      child.kill('SIGTERM');
    }
  }
  setTimeout(() => process.exit(code), 200);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

backend.on('exit', (code) => {
  if (code && code !== 0) {
    console.error(`[dev] backend exited with code ${code}`);
    shutdown(code);
  }
});

frontend.on('exit', (code) => {
  if (code && code !== 0) {
    console.error(`[dev] frontend exited with code ${code}`);
    shutdown(code);
  }
});
