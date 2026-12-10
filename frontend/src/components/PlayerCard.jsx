import { memo } from 'react';
import { getRankAssetUrl, getRankLabel } from '../utils/ranks';

function PlayerCard({ player, children, className = '' }) {
    const avatarUrl = player.avatar_url || player.avatarUrl;
    const rankIconUrl = getRankAssetUrl(player);
    const rankLabel = getRankLabel(player);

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
