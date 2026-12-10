const RANK_TIERS = {
    Initiate: 1,
    Seeker: 2,
    Acolyte: 3,
    Sentinel: 4,
    Mystic: 5,
    Ritualist: 6,
    Emissary: 7,
    Oracle: 8,
    Phantom: 9,
    Ascendant: 10,
    Eternus: 11,
};

const SUBRANKS = {
    I: 1,
    II: 2,
    III: 3,
    IV: 4,
    V: 5,
    VI: 6,
};

const RANK_ASSET_URL = 'https://api.deadlock-api.com/v1/assets/ranks';
const OBSCURUS_RANK_ASSET_URL = 'https://assets-bucket.deadlock-api.com/assets-api-res/images/ranks/rank00_lg.webp';

function getSubrankNumber(player) {
    return typeof player.subrank === 'number' ? player.subrank : SUBRANKS[player.subrank];
}

function hasRankedProfile(player) {
    const rank = player.tier_name || player.rank;
    return RANK_TIERS[rank] !== undefined
        && Object.values(SUBRANKS).includes(getSubrankNumber(player));
}

export function getRankAssetUrl(player) {
    if (!hasRankedProfile(player)) {
        return OBSCURUS_RANK_ASSET_URL;
    }
    const rank = player.tier_name || player.rank;
    return `${RANK_ASSET_URL}/${RANK_TIERS[rank]}/${getSubrankNumber(player)}/image`;
}

export function getRankLabel(player) {
    return hasRankedProfile(player)
        ? `${player.tier_name || player.rank} ${player.subrank}`
        : 'Obscurus';
}