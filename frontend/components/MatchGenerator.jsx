import Modal from './Modal';

function MatchGenerator({
    isOpen,
    onClose,
    queue,
    match,
    matchGenerationState,
    queueState,
    onPlayerCountChange,
    onGenerateMatch,
    onPlayCountIncrement,
}) {
    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
        >
            <h2>Generate a Match</h2>
            <label>
                Number of players
                <select
                    value={match.selectedPlayerCount}
                    onChange={(event) => onPlayerCountChange(Number(event.target.value))}
                    disabled={match.state === matchGenerationState.GENERATING
                        || match.state === matchGenerationState.REQUESTING}
                >
                    {[4, 6, 8, 10, 12].map((count) => (
                        <option key={count} value={count} disabled={count > queue.players.length}>
                            {count} players
                        </option>
                    ))}
                </select>
            </label>
            <p>Select the top players in the queue, ordered by times played.</p>
            {queue.players.length < 4 && (
                <p role="status">At least 4 players are required to generate a match.</p>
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
                disabled={match.state === matchGenerationState.GENERATING
                    || match.state === matchGenerationState.REQUESTING
                    || queue.players.length < match.selectedPlayerCount}
            >
                {match.state === matchGenerationState.GENERATING
                    || match.state === matchGenerationState.REQUESTING
                    ? 'Generating...'
                    : 'Generate match'}
            </button>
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
            <button type="button" onClick={onClose}>
                Close
            </button>
        </Modal>
    )
}

export default MatchGenerator;
