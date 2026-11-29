const { test } = require('node:test');
const assert = require('node:assert/strict');
const { postMatchesSeason, matchesEpisode } = require('../lib/series');

test('selects the requested season and episode without substituting a pack or adjacent episode', () => {
    const post = { title: { rendered: 'Example 3ª Temporada Torrent (2026)' } };
    assert.equal(postMatchesSeason(post, 3), true);
    assert.equal(postMatchesSeason(post, 2), false);
    assert.equal(matchesEpisode({ episode: 1 }, 1), true);
    assert.equal(matchesEpisode({ episode: 2 }, 1), false);
    assert.equal(matchesEpisode({ episode: null }, 1), false);
});
