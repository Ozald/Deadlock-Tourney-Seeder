import { useState } from 'react';
import Modal from './Modal';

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

            {/* Match generation controls */}
            <h2>Generate a Match</h2>
            <label>
                Number of players
                <select
                    value={match.selectedPlayerCount}
                    onChange={(event) => onPlayerCountChange(Number(event.target.value))}
                    disabled={isGenerating}
                >
                    {[4, 6, 8, 10, 12].map((count) => (
                        <option key={count} value={count} disabled={count > availablePlayers.length}>
                            {count} players
                        </option>
                    ))}
                </select>
            </label>

            {/* Search bar for players so you can exclude them from match generation */}
            <p>{availablePlayers.length} of {queue.players.length} players available</p>
            <details className="match-exclusion">
                <summary>Exclude players ({match.excludedAccountIds.length})</summary>
                <fieldset disabled={isGenerating}>
                    <label>
                        Search players
                        <input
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

            {availablePlayers.length < 4 && (
                <p role="status">At least 4 available players are required to generate a match.</p>
            )}
                
            {match.state === matchGenerationState.GENERATING && (
                <p role="status">Processing the generated teams...</p>
            )}
            {match.state === matchGenerationState.REQUESTING && (
                <p role="status">Requesting match generation...</p>
            )}

            {match.errorMessage && <p role="alert">{match.errorMessage}</p>}
            <button
                type="button"
                onClick={onGenerateMatch}
                disabled={isGenerating || availablePlayers.length < match.selectedPlayerCount}
            >
                {isGenerating ? 'Generating...'
                    : match.state === matchGenerationState.GENERATED ? 'Regenerate match' : 'Generate match'}
            </button>

            {/* Display generated match teams */}
            {match.generatedMatch && (
                <div className="match-teams">
                    <section>
                        <h3>Team A</h3>
                        <ul>
                            {match.generatedMatch.team_A.map((player) => (
                                <li key={player.account_id}>
                                    {player.username} - {player.tier_name} {player.subrank}
                                </li>
                            ))}
                        </ul>
                        <p>Total weighted MMR: {match.generatedMatch.total_mmr_A}</p>
                    </section>
                    <section>
                        <h3>Team B</h3>
                        <ul>
                            {match.generatedMatch.team_B.map((player) => (
                                <li key={player.account_id}>
                                    {player.username} - {player.tier_name} {player.subrank}
                                </li>
                            ))}
                        </ul>
                        <p>Total weighted MMR: {match.generatedMatch.total_mmr_B}</p>
                    </section>
                    <p>Team difference: {match.generatedMatch.diff}</p>
                </div>
            )}

            {/* Additional controls for the generated match */}
            {match.state === matchGenerationState.GENERATED && match.generatedMatch && (
                <button
                    type="button"
                    onClick={onPlayCountIncrement}
                    disabled={queue.state !== queueState.IDLE || queue.players.length === 0}
                >
                    {queue.state === queueState.INCREMENTING
                        ? 'Moving participants back...'
                        : 'Move participants to the back of the queue'}
                </button>
            )}
        </Modal>
    )
}

export default MatchGenerator;
