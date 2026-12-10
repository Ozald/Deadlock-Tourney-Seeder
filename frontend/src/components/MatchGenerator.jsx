import { useState } from 'react';
import Modal from './Modal';
import { getRankAssetUrl, getRankLabel } from '../utils/ranks';
import hiddenKingIcon from '../assets/hidden-king.png';
import archmotherIcon from '../assets/archmother.png';

function formatMmr(value) {
    return Math.round(value).toLocaleString();
}

function getBalance(match) {
    const ratio = match.diff / Math.max(match.total_mmr_A, match.total_mmr_B, 1);
    if (ratio < 0.02) return { label: 'Very even', className: 'is-very-even' };
    if (ratio < 0.05) return { label: 'Even', className: 'is-even' };
    return { label: 'Uneven', className: 'is-uneven' };
}

const TEAM_ICONS = {
    'hidden-king': hiddenKingIcon,
    'archmother' : archmotherIcon,
};

function renderTeam(name, teamKey, players, totalMmr) {
    return (
        <section className={`match-team is-${teamKey}`}>
            <header className="match-team-header">
                <span
                    className="match-team-icon"
                    style={{ '--team-icon': `url(${TEAM_ICONS[teamKey]})` }}
                    aria-hidden="true"
                />
                <h3>{name}</h3>
                <span className="match-team-total">
                    {formatMmr(totalMmr)} <small>MMR</small>
                </span>
            </header>
            <ul className="match-team-list">
                {players.map((player) => (
                                        <li key={player.account_id}>
                        <span className="match-team-identity">
                            <img
                                className="match-team-rank-icon"
                                src={getRankAssetUrl(player)}
                                alt=""
                                width="28"
                                height="28"
                                loading="lazy"
                            />
                            <span className="match-team-player">{player.username}</span>
                        </span>
                        <span className="match-team-rank">{getRankLabel(player)}</span>
                    </li>
                ))}
            </ul>
        </section>
    );
}

function MatchGenerator({
    isOpen,
    onClose,
    queue,
    match,
    matchGenerationState,
    queueState,
    onPlayerCountChange,
    onExcludedPlayerToggle,
    onGenerateMatch,
    onPlayCountIncrement,
}) {
    const [playerSearch, setPlayerSearch] = useState('');

    const availablePlayers = queue.players.filter(
        (player) => !match.excludedAccountIds.includes(player.account_id)
    );
    const filteredPlayers = queue.players.filter((player) => (
        player.username.toLowerCase().includes(playerSearch.trim().toLowerCase())
    ));
    const isGenerating = match.state === matchGenerationState.GENERATING
        || match.state === matchGenerationState.REQUESTING;

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
        >

                        <h2>Generate a Match</h2>

            <div className="match-setup">
                <label className="dl-field">
                    <span className="dl-field-label">Number of players</span>
                    <select
                        className="dl-input dl-select"
                        value={match.selectedPlayerCount}
                        onChange={(event) => onPlayerCountChange(Number(event.target.value))}
                        disabled={isGenerating}
                    >
                        {[4, 6, 8, 10, 12].map((count) => (
                            <option key={count} value={count} disabled={count > availablePlayers.length}>
                                {count} players ({count / 2}v{count / 2})
                            </option>
                        ))}
                    </select>
                </label>
                <p className="match-availability">
                    <strong>{availablePlayers.length}</strong> of {queue.players.length} players available
                </p>
            </div>

            <details className="match-exclusion">
                <summary>
                    Exclude players
                    <span className="match-exclusion-count">{match.excludedAccountIds.length}</span>
                </summary>
                <fieldset disabled={isGenerating}>
                    <label className="dl-field">
                        <span className="dl-field-label">Search players</span>
                        <input
                            className="dl-input"
                            type="search"
                            value={playerSearch}
                            onChange={(event) => setPlayerSearch(event.target.value)}
                        />
                    </label>
                    {filteredPlayers.length === 0 ? (
                        <p>No players match your search.</p>
                    ) : (
                        <ul className="match-player-list">
                            {filteredPlayers.map((player) => (
                                <li key={player.account_id}>
                                    <label>
                                        <input
                                            type="checkbox"
                                            checked={match.excludedAccountIds.includes(player.account_id)}
                                            onChange={() => onExcludedPlayerToggle(player.account_id)}
                                        />
                                        <span>{player.username}</span>
                                    </label>
                                </li>
                            ))}
                        </ul>
                    )}
                </fieldset>
            </details>

            <div className="match-actions">
                {availablePlayers.length < 4 && (
                    <p role="status" className="dl-warning">
                        At least 4 available players are required to generate a match.
                    </p>
                )}
                {match.state === matchGenerationState.REQUESTING && (
                    <p role="status" className="register-loading">Requesting match generation...</p>
                )}
                {match.state === matchGenerationState.GENERATING && (
                    <p role="status" className="register-loading">Processing the generated teams...</p>
                )}
                {match.errorMessage && <p role="alert" className="dl-error">{match.errorMessage}</p>}

                <button
                    type="button"
                    className="dl-button"
                    onClick={onGenerateMatch}
                    disabled={isGenerating || availablePlayers.length < match.selectedPlayerCount}
                >
                    {isGenerating ? 'Generating...'
                        : match.state === matchGenerationState.GENERATED ? 'Regenerate match' : 'Generate match'}
                </button>
            </div>

                        {match.state === matchGenerationState.GENERATED && match.generatedMatch && (() => {
                const balance = getBalance(match.generatedMatch);

                return (
                    <section className="match-results" aria-label="Generated teams">
                        <div className="match-teams">
                            {renderTeam('Hidden King', 'hidden-king', match.generatedMatch.team_A, match.generatedMatch.total_mmr_A)}
                                <span className="match-vs" aria-hidden="true">VS</span>
                            {renderTeam('Archmother', 'archmother', match.generatedMatch.team_B, match.generatedMatch.total_mmr_B)}
                        </div>

                        <p className={`match-balance ${balance.className}`}>
                            Difference: <strong>{formatMmr(match.generatedMatch.diff)} MMR</strong> · {balance.label}
                        </p>

                        <button
                            type="button"
                            className="dl-button dl-button-secondary"
                            onClick={onPlayCountIncrement}
                            disabled={queue.state !== queueState.IDLE || queue.players.length === 0}
                        >
                            {queue.state === queueState.INCREMENTING
                                ? 'Moving participants back...'
                                : 'Move participants to the back of the queue'}
                        </button>
                    </section>
                );
            })()}
        </Modal>
    )
}

export default MatchGenerator;
