const { spawn } = require('child_process');
const path = require('path');

const rootDir = __dirname;
const serverDir = path.join(rootDir, 'server');
const clientDir = path.join(rootDir, 'client');
const isProd = process.env.NODE_ENV === 'production' || process.env.RENDER === 'true';

if (isProd) {
  console.log('Starting AuctionHub in production mode (Backend + built Frontend)...');
  const serverProc = spawn(process.execPath, [path.join(serverDir, 'src', 'server.js')], {
    cwd: serverDir,
    stdio: 'inherit',
    env: { ...process.env, SERVE_CLIENT: 'true' },
  });

  serverProc.on('exit', (code) => {
    process.exit(code ?? 0);
  });
} else {
  console.log('Starting AuctionHub (Backend + Frontend)...');

  const serverProc = spawn(process.execPath, [path.join(serverDir, 'src', 'server.js')], {
    cwd: serverDir,
    stdio: 'inherit',
  });

  const viteBin = path.join(clientDir, 'node_modules', 'vite', 'bin', 'vite.js');
  const clientProc = spawn(process.execPath, [viteBin], {
    cwd: clientDir,
    stdio: 'inherit',
  });

  function shutdown() {
    serverProc.kill();
    clientProc.kill();
    process.exit(0);
  }

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  serverProc.on('exit', (code) => {
    if (code !== 0 && code !== null) {
      console.error(`[Launcher] Backend exited with code ${code}`);
      clientProc.kill();
      process.exit(code);
    }
  });

  clientProc.on('exit', (code) => {
    if (code !== 0 && code !== null) {
      console.error(`[Launcher] Frontend exited with code ${code}`);
      serverProc.kill();
      process.exit(code);
    }
  });
}
