const { test } = require('node:test');
const assert = require('node:assert/strict');

// Exercise the real resolver against a deterministic version of the observed HTTP flow.
const fetchPath = require.resolve('node-fetch');
require(fetchPath);
const calls = [];
let fail = false;
let issuedAt = 0;
const magnet = 'magnet:?xt=urn:btih:' + 'a'.repeat(40) + '&dn=Example&tr=udp%3A%2F%2Ftracker.example%3A80';
require.cache[fetchPath].exports = async (url, options) => {
    calls.push({ url, cookie: options.headers.Cookie });
    const u = new URL(url);
    let body = '', location = null, cookies = [];
    if (fail) throw new Error('temporary source outage');
    if (u.pathname.startsWith('/gate/go/')) {
        // Browser startup/queue time must not count toward the gate's minimum wait.
        await new Promise(resolve => setTimeout(resolve, 80));
        issuedAt = Date.now();
        location = 'https://promobr.online/jump/example'; cookies = ['ag_n=nonce; Path=/; Secure; HttpOnly'];
    }
    else if (u.pathname === '/jump/example') body = '<a class="btn--principal" href="https://valedesconto.shop/r/example">Start</a>';
    else if (u.pathname === '/r/example') { location = '/sample-post'; cookies = ['ag_c=code; Path=/; Secure']; }
    else if (u.pathname === '/sample-post') body = '<html>Partner</html>';
    else if (u.pathname === '/api/destaques') { assert.match(options.headers.Cookie, /ag_c=code/); body = JSON.stringify({ code: 'code', hub: 'https://promobr.online' }); }
    else if (u.pathname === '/api/end') body = JSON.stringify({ url: 'https://promobr.online/hop/code' });
    else if (u.pathname === '/hop/code') body = '<a id="lib-btn" href="https://promobr.online/go/code">Download</a>';
    else if (u.pathname === '/go/code') location = 'https://bludvfilmes2.xyz/gate/callback?token=example';
    else if (u.hostname === 'bludvfilmes2.xyz') location = 'https://bludv2.com/gate/callback?token=example';
    else if (u.pathname === '/gate/callback') {
        assert.ok(Date.now() - issuedAt >= 11995, 'wait starts when the nonce is issued');
        assert.match(options.headers.Cookie, /ag_n=nonce/);
        assert.doesNotMatch(options.headers.Cookie, /ag_c=/);
        body = `<script>var u="${magnet}";</script>`;
    } else throw new Error('Unexpected test URL: ' + url);
    return { ok: !location, status: location ? 302 : 200,
        headers: { raw: () => ({ 'set-cookie': cookies }), get: name => name === 'location' ? location : null },
        text: async () => body };
};
const { parseDownloads, allowedUrl, resolveDownload } = require('../lib/downloads');
const base = 'https://bludv2.com';

test('reads episode labels, quality and version from the new download layout', () => {
    const html = `<div class="bp-dl-grupo"><div class="bp-dl-cab">DUAL ÁUDIO</div>
      <div class="bp-dl-linha"><span class="bp-dl-q">EPISÓDIO 02</span><span class="bp-dl-d">1 GB</span>
      <a href="/gate/go/example?p=1&amp;x=2">1080p</a></div></div>`;
    const [link] = parseDownloads(html, base);
    assert.equal(link.episode, 2);
    assert.equal(link.version, 'DUAL ÁUDIO');
    assert.equal(link.url, base + '/gate/go/example?p=1&x=2');
    assert.match(link.servidor, /1080p.*1 GB/);
});

test('retains legacy magnets and does not treat unrelated advertisements as streams', () => {
    assert.equal(parseDownloads(`<a href="${magnet.replaceAll('&', '&amp;')}">Download</a>`, base)[0].url, magnet);
    assert.deepEqual(parseDownloads('<a href="https://ads.example/">Download</a>', base), []);
});

test('rejects redirects to unrelated hosts and local services', () => {
    for (const url of ['http://127.0.0.1/', 'https://attacker.example/', 'https://bludv2.com:1234/', 'https://user:pass@bludv2.com/']) {
        assert.throws(() => allowedUrl(url, base));
    }
});

test('resolves the migration redirect with scoped cookies, caches success and retries failure', async () => {
    const url = base + '/gate/go/example?p=1';
    assert.equal(await resolveDownload(url, base), magnet);
    const count = calls.length;
    assert.equal(await resolveDownload(url, base), magnet);
    assert.equal(calls.length, count);
    assert.ok(calls.filter(c => new URL(c.url).hostname === 'promobr.online').every(c => !c.cookie.includes('ag_n=')));
    fail = true;
    const bad = base + '/gate/go/temporary';
    await assert.rejects(resolveDownload(bad, base), /temporary source outage/);
    await assert.rejects(resolveDownload(bad, base), /temporary source outage/);
    assert.equal(calls.filter(c => c.url === bad).length, 2);
});
