import PlayerCard from './PlayerCard';

function PlayerQueue({ queue, handleRemovePlayerFromQueue }) {

    return (
        <>
            <h2>Player Queue</h2>
            {queue.errorMessage && <p role="alert">{queue.errorMessage}</p>}
            {queue.players.length === 0 ? (
                <p>The queue is currently empty.</p>
            ) : (
                <ul className="player-card-grid">
                    {queue.players.map((player) => (
                        <PlayerCard key={player.account_id} player={player}>
                            <button type="button" onClick={() => handleRemovePlayerFromQueue(player.account_id)}>
                                Remove
                            </button>
                        </PlayerCard>
                    ))}
                </ul>
            )}
        </>
    )
}

export default PlayerQueue;