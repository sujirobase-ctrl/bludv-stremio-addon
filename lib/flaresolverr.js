const fetch = require('node-fetch');
const { randomUUID } = require('node:crypto');
const sessions = new WeakMap();
let activeSessions = 0;
const waiting = [];
async function acquire() {
    if (activeSessions >= 2) await new Promise(resolve => waiting.push(resolve));
    activeSessions++;
}
function release() {
    activeSessions--;
    waiting.shift()?.();
}

async function command(payload) {
    const endpoint = process.env.FLARESOLVERR_URL;
    if (!endpoint) throw new Error('FLARESOLVERR_URL is not configured');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 40000);
    try {
        let response;
        for (let attempt = 0; ; attempt++) {
            try {
                response = await fetch(endpoint, {
                    method: 'POST', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload), signal: controller.signal,
                });
                break;
            } catch (error) {
                // A cold container starts the private solver alongside the HTTP server.
                if (error.code !== 'ECONNREFUSED' || attempt >= 30) throw error;
                await new Promise(resolve => setTimeout(resolve, 500));
            }
        }
        if (!response.ok) throw new Error(`FlareSolverr HTTP ${response.status}`);
        const data = await response.json();
        if (data.status !== 'ok') throw new Error(data.message || 'FlareSolverr failed');
        return data;
    } finally { clearTimeout(timer); }
}

async function fetchSource(url, jar) {
    let session = sessions.get(jar);
    if (!session) {
        session = { id: randomUUID(), ready: null, userAgent: null, acquired: false };
        session.ready = (async () => {
            await acquire();
            session.acquired = true;
            return command({ cmd: 'sessions.create', session: session.id });
        })();
        sessions.set(jar, session);
    }
    await session.ready;
    const existing = session.initialized;
    // FlareSolverr navigates twice when cookies are supplied. Signed callbacks are single-use;
    // subsequent requests must use the cookies already held by this browser session.
    const cookies = existing ? [] : (await jar.getCookies(url)).map(c => ({ name: c.key, value: c.value, domain: c.domain, path: c.path }));
    const result = await command({ cmd: 'request.get', url, session: session.id, maxTimeout: 30000, cookies, disableMedia: true });
    const solution = result.solution;
    session.initialized = true;
    if (!solution || solution.status >= 400) throw new Error(`FlareSolverr source HTTP ${solution?.status || 'unknown'}`);
    session.userAgent = solution.userAgent;
    for (const cookie of solution.cookies || []) {
        const cookieHost = cookie.domain?.replace(/^\./, '') || new URL(solution.url || url).hostname;
        await jar.setCookie(`${cookie.name}=${cookie.value}; Path=${cookie.path || '/'}${cookie.secure ? '; Secure' : ''}${cookie.httpOnly ? '; HttpOnly' : ''}`, `https://${cookieHost}/`);
    }
    return { body: solution.response, location: null, finalUrl: solution.url || url };
}

function userAgent(jar) { return sessions.get(jar)?.userAgent; }
async function closeSession(jar) {
    const session = sessions.get(jar);
    sessions.delete(jar);
    if (session) {
        try {
            await session.ready;
            await command({ cmd: 'sessions.destroy', session: session.id });
        } catch (error) { console.error('FlareSolverr session cleanup failed:', error.message); }
        finally { if (session.acquired) release(); }
    }
}
module.exports = { fetchSource, closeSession, userAgent };
