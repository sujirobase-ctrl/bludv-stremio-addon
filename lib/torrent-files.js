const fetch = require('node-fetch');
const cache = new Map();
const VIDEO = /\.(mkv|mp4|avi|m4v|ts|webm)$/i;

function selectMovieFile(files, year) {
    const videos = files.map((file, fileIdx) => ({ ...file, fileIdx }))
        .filter(file => VIDEO.test(file.name) && !/\b(sample|trailer)\b/i.test(file.name));
    if (videos.length === 1) return videos[0];
    if (!/^\d{4}$/.test(String(year))) return null;
    const matches = videos.filter(file => new RegExp(`(?:^|[^0-9])${year}(?:[^0-9]|$)`).test(file.name));
    return matches.length === 1 ? matches[0] : null;
}

async function getTorrentFiles(hash) {
    const key = hash.toLowerCase();
    if (!/^[a-f0-9]{40}$/.test(key)) throw new Error('Invalid torrent hash');
    if (cache.has(key)) return cache.get(key);
    const promise = (async () => {
        const response = await fetch(`https://itorrents.org/torrent/${key.toUpperCase()}.torrent`, {
            timeout: 8000, size: 2 * 1024 * 1024,
        });
        if (!response.ok) throw new Error(`Torrent metadata HTTP ${response.status}`);
        const parse = (await import('parse-torrent')).default;
        const torrent = await parse(await response.buffer());
        if (torrent.infoHash !== key) throw new Error('Torrent metadata hash mismatch');
        return torrent.files;
    })();
    cache.set(key, promise);
    if (cache.size > 300) cache.delete(cache.keys().next().value);
    try { return await promise; } catch (error) { cache.delete(key); throw error; }
}

module.exports = { selectMovieFile, getTorrentFiles };
