function postMatchesSeason(post, season) {
    const match = post.title.rendered.match(/(\d+)[ªaºo]?\s*Temporada/i);
    return !season || (match ? Number(match[1]) === season : season === 1);
}

function matchesEpisode(link, episode) {
    return !episode || link.episode === episode;
}

module.exports = { postMatchesSeason, matchesEpisode };
