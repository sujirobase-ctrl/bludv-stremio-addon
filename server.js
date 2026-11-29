const http = require('node:http');
const { spawn } = require('node:child_process');
const handler = require('./api');

// Only the addon port is exposed. The solver is private to this container.
let stopping = false;
const solver = spawn('/usr/local/bin/python', ['-u', '/app/flaresolverr.py'], {
    env: { ...process.env, PORT: '8191', HOST: '127.0.0.1', LOG_LEVEL: 'warning', TEST_URL: 'https://www.google.com/' },
    stdio: 'inherit',
});
solver.on('error', error => console.error('FlareSolverr startup failed:', error.message));
solver.on('exit', code => { console.error('FlareSolverr exited:', code); if (!stopping) process.exit(1); });
const server = http.createServer(handler);
server.listen(Number(process.env.PORT) || 80, '0.0.0.0');
function shutdown() {
    stopping = true;
    server.close();
    solver.kill('SIGTERM');
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
