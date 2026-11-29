const { test } = require('node:test');
const assert = require('node:assert/strict');
const { selectMovieFile } = require('../lib/torrent-files');

test('selects the requested film in a collection, preserving subtitle offsets', () => {
    const files = [
        { name: 'Indiana.1981.srt', length: 10 },
        { name: 'Indiana.1981.mp4', length: 100 },
        { name: 'Indiana.1989.mp4', length: 200 },
    ];
    assert.equal(selectMovieFile(files, '1981').fileIdx, 1);
    assert.equal(selectMovieFile(files, '1989').fileIdx, 2);
    assert.equal(selectMovieFile(files, '2008'), null);
    assert.equal(selectMovieFile([...files, { name: 'other.1981.mkv' }], '1981'), null);
});
