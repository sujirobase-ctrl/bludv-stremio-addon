const { test } = require('node:test');
const assert = require('node:assert/strict');
const { CookieJar } = require('tough-cookie');
const fetchPath = require.resolve('node-fetch');
require(fetchPath);
const commands = [];
let sourceStatus = 200;
require.cache[fetchPath].exports = async (endpoint, options) => {
    assert.equal(endpoint, 'http://127.0.0.1:8191/v1');
    const payload = JSON.parse(options.body);
    commands.push(payload);
    return { ok: true, json: async () => payload.cmd === 'request.get' ? {
        status: 'ok', solution: {
            url: payload.url, status: sourceStatus, response: '<html>Example</html>', userAgent: 'Test browser',
            cookies: [{ name: 'nonce', value: 'example', domain: 'bludv2.com', path: '/', secure: true, httpOnly: true }],
        },
    } : { status: 'ok' } };
};
process.env.FLARESOLVERR_URL = 'http://127.0.0.1:8191/v1';
const solver = require('../lib/flaresolverr');

test('reuses a browser session within one resolution, transfers cookies and destroys the session', async () => {
    const jar = new CookieJar();
    await jar.setCookie('input=example; Path=/; Secure', 'https://bludv2.com/');
    const result = await solver.fetchSource('https://bludv2.com/example/', jar);
    await solver.fetchSource('https://bludv2.com/gate/callback', jar);
    assert.equal(result.body, '<html>Example</html>');
    assert.equal(solver.userAgent(jar), 'Test browser');
    assert.match(await jar.getCookieString('https://bludv2.com/'), /nonce=example/);
    assert.equal(commands.filter(c => c.cmd === 'sessions.create').length, 1);
    const requests = commands.filter(c => c.cmd === 'request.get');
    assert.equal(requests[0].session, requests[1].session);
    assert.ok(requests[0].cookies.some(c => c.name === 'input'));
    assert.deepEqual(requests[1].cookies, [], 'single-use callback must not navigate twice');
    await solver.closeSession(jar);
    assert.equal(commands.at(-1).cmd, 'sessions.destroy');
    assert.equal(solver.userAgent(jar), undefined);
});

test('does not report a Cloudflare error page as a successful source response', async () => {
    sourceStatus = 403;
    const jar = new CookieJar();
    await assert.rejects(solver.fetchSource('https://bludv2.com/example/', jar), /source HTTP 403/);
    await solver.closeSession(jar);
    assert.equal(commands.at(-1).cmd, 'sessions.destroy');
});
