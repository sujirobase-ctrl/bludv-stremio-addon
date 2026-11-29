const cheerio = require('cheerio');
const fetch = require('node-fetch');
const { CookieJar } = require('tough-cookie');

const cache = new Map();
const TTL = 30 * 60 * 1000;
const HEADERS = {
    'User-Agent': 'Mozilla/5.0',
    Accept: '*/*',
};

function allowedUrl(value, baseUrl) {
    const url = new URL(value, baseUrl);
    const allowed = new Set([new URL(baseUrl).hostname, 'promobr.online', 'valedesconto.shop', 'x.gd', 'bludvfilmes2.xyz']);
    if (url.protocol !== 'https:' || url.port || url.username || url.password || !allowed.has(url.hostname)) {
        throw new Error('Unsupported download redirect host');
    }
    return url.href;
}

async function request(url, jar) {
    const sourceHost = new URL(process.env.BLUDV_BASE_URL || 'https://bludv2.com').hostname;
    if (process.env.FLARESOLVERR_URL && new URL(url).hostname === sourceHost) {
        const result = await require('./flaresolverr').fetchSource(url, jar);
        allowedUrl(result.finalUrl, url);
        return result;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
        const response = await fetch(url, {
            headers: { ...HEADERS, 'User-Agent': require('./flaresolverr').userAgent(jar) || HEADERS['User-Agent'], Cookie: await jar.getCookieString(url) },
            redirect: 'manual', signal: controller.signal, size: 2 * 1024 * 1024,
        });
        const cookies = response.headers.raw ? response.headers.raw()['set-cookie'] || [] : response.headers.getSetCookie();
        for (const cookie of cookies) {
            await jar.setCookie(cookie, url);
        }
        const body = await response.text();
        if (!response.ok && !(response.status >= 300 && response.status < 400)) {
            throw new Error(`Download source returned ${response.status} (${new URL(url).hostname}; ${body.match(/<title>([^<]+)/i)?.[1] || response.headers.get('cf-mitigated') || 'no title'})`);
        }
        return { body, location: response.headers.get('location') };
    } finally {
        clearTimeout(timer);
    }
}

function parseDownloads(html, baseUrl) {
    const $ = cheerio.load(html);
    const downloads = [];
    $('.bp-dl-grupo').each((_, group) => {
        const version = $(group).find('.bp-dl-cab').first().text().trim();
        $(group).find('.bp-dl-linha').each((_, row) => {
            const label = $(row).find('.bp-dl-q').text().trim();
            const size = $(row).find('.bp-dl-d').text().trim();
            $(row).find('a[href]').each((_, anchor) => {
                const href = $(anchor).attr('href');
                if (!href.startsWith('magnet:') && !/\/gate\/go\//.test(href)) return;
                const episode = label.match(/EPIS[ÓO]DIO\s*(\d+)/i);
                downloads.push({
                    url: href.startsWith('magnet:') ? href : allowedUrl(href, baseUrl),
                    version, servidor: [label, $(anchor).text().trim(), size].filter(Boolean).join(' | '),
                    episode: episode ? Number(episode[1]) : null,
                });
            });
        });
    });
    // Older pages still expose magnets directly.
    if (!downloads.length) {
        $('a[href^="magnet:"]').each((_, a) => downloads.push({ url: $(a).attr('href'), version: '', servidor: $(a).text().trim(), episode: null }));
    }
    return downloads;
}

async function resolveUncached(gateUrl, baseUrl) {
    const jar = new CookieJar();
    let gateReadyAt = 0;
    let url = allowedUrl(gateUrl, baseUrl);
    try {
        for (let step = 0; step < 16; step++) {
            // The source rejects a callback reached too soon by sending it back to the post.
            // Honor its minimum wait; no busy retry or browser/ad execution is needed.
            if (new URL(url).hostname === new URL(baseUrl).hostname && new URL(url).pathname === '/gate/callback') {
                const remaining = gateReadyAt - Date.now();
                if (remaining > 0) await new Promise(resolve => setTimeout(resolve, remaining));
            }
            const { body, location } = await request(url, jar);
            // Start after the gate has actually issued its nonce, including browser queue/startup.
            if (new URL(url).pathname.startsWith('/gate/go/')) gateReadyAt = Date.now() + 12000;
            if (process.env.BLUDV_DEBUG) console.error('BLUDV resolve step', step, new URL(url).hostname + new URL(url).pathname, body.match(/<title>([^<]+)/i)?.[1], location ? new URL(location, url).pathname : '');
            if (location) {
                if (location.startsWith('magnet:')) return location;
                url = allowedUrl(new URL(location, url).href, baseUrl);
                continue;
            }
            const magnet = body.match(/magnet:\?xt=urn:btih:[^"'<>\s]+/i);
            if (magnet) return cheerio.load('')('<textarea>').html(magnet[0]).text();
            const $ = cheerio.load(body);
            const next = $('#lib-btn[href], a.btn--principal[href]').first().attr('href');
            if (next) {
                url = allowedUrl(new URL(next, url).href, baseUrl);
                continue;
            }
            // ui.js asks this API only on the partner page selected by its session cookie.
            if (new URL(url).hostname === 'valedesconto.shop') {
                const slug = decodeURIComponent(new URL(url).pathname.replace(/^\/+|\/+$/g, ''));
                const configResponse = await request(`https://valedesconto.shop/api/destaques?p=${encodeURIComponent(slug)}`, jar);
                const config = JSON.parse(configResponse.body);
                if (!config.code || config.hub !== 'https://promobr.online') throw new Error('Unsupported partner configuration');
                const endResponse = await request(`https://promobr.online/api/end?code=${encodeURIComponent(config.code)}`, jar);
                const end = JSON.parse(endResponse.body);
                url = allowedUrl(end.url, baseUrl);
                continue;
            }
            throw new Error('Download destination was not found');
        }
        throw new Error('Download redirect limit reached');
    } finally {
        if (process.env.FLARESOLVERR_URL) await require('./flaresolverr').closeSession(jar);
    }
}

async function resolveDownload(url, baseUrl) {
    if (url.startsWith('magnet:')) return url;
    const prior = cache.get(url);
    if (prior && prior.expires > Date.now()) return prior.promise;
    const promise = resolveUncached(url, baseUrl);
    cache.set(url, { promise, expires: Date.now() + TTL });
    if (cache.size > 300) cache.delete(cache.keys().next().value);
    try { return await promise; } catch (error) { cache.delete(url); throw error; }
}

async function getDownloads(post, baseUrl) {
    const url = new URL(post.link);
    // Posts can retain the old domain after a migration; use the configured origin.
    const pageUrl = allowedUrl(new URL(url.pathname, baseUrl).href, baseUrl);
    const jar = new CookieJar();
    try {
        const { body } = await request(pageUrl, jar);
        return parseDownloads(body, baseUrl);
    } finally {
        if (process.env.FLARESOLVERR_URL) await require('./flaresolverr').closeSession(jar);
    }
}

module.exports = { parseDownloads, getDownloads, resolveDownload, allowedUrl };
