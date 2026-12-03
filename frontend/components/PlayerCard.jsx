import { memo } from 'react';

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

function getRankAssetUrl(player) {
    const rank = player.tier_name || player.rank;
    const tier = RANK_TIERS[rank];
    const subrank = typeof player.subrank === 'number' ? player.subrank : SUBRANKS[player.subrank];

    if (
        !rank
        || rank === 'Unranked'
        || rank === 'Obscurus'
        || tier === undefined
        || !Object.values(SUBRANKS).includes(subrank)
    ) {
        return OBSCURUS_RANK_ASSET_URL;
    }

    return `${RANK_ASSET_URL}/${tier}/${subrank}/image`;
}

function PlayerCard({ player, children, className = '' }) {
    const avatarUrl = player.avatar_url || player.avatarUrl;
    const rankIconUrl = getRankAssetUrl(player);
    const rankName = player.tier_name || player.rank;
    const hasRankedProfile = RANK_TIERS[rankName] !== undefined
        && Object.values(SUBRANKS).includes(
            typeof player.subrank === 'number' ? player.subrank : SUBRANKS[player.subrank]
        );
    const rankLabel = hasRankedProfile ? `${rankName} ${player.subrank}` : 'Obscurus';

    return (
        <li className={className ? `player-card ${className}` : 'player-card'}>
            <div className="player-card-identity">
                {rankIconUrl && (
                    <img
                        className="player-card-rank-icon"
                        src={rankIconUrl}
                        alt={`${rankLabel} rank`}
                        loading="lazy"
                    />
                )}
                {avatarUrl && (
                    <img
                        className="player-card-avatar"
                        src={avatarUrl}
                        alt=""
                        loading="lazy"
                    />
                )}
                <h3>{player.username}</h3>
            </div>
            <p>
                <span className="player-card-label">Times played</span>
                {player.times_played}
            </p>
            <p>
                <span className="player-card-label">Joined</span>
                {new Date(player.login_at).toLocaleTimeString()}
            </p>
            {children && <div className="player-card-actions">{children}</div>}
        </li>
    );
}

export default memo(PlayerCard);
