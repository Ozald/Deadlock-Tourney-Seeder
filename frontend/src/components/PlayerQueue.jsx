import PlayerCard from './PlayerCard';

function PlayerQueue({ queue, handleRemovePlayerFromQueue }) {

        return (
        <section className="manager-queue" aria-labelledby="manager-queue-title">
            <h2 id="manager-queue-title">
                Player Queue <span className="manager-queue-count">({queue.players.length})</span>
            </h2>

            {queue.errorMessage && <p role="alert" className="dl-error">{queue.errorMessage}</p>}

            {queue.players.length === 0 ? (
                <p className="queue-empty">The queue is currently empty.</p>
            ) : (
                <ul className="player-card-grid">
                    {queue.players.map((player) => (
                        <PlayerCard key={player.account_id} player={player}>
                            <button
                                type="button"
                                className="dl-button dl-button-danger manager-remove"
                                onClick={() => handleRemovePlayerFromQueue(player.account_id)}
                                aria-label={`Remove ${player.username} from the queue`}
                            >
                                Remove
                            </button>
                        </PlayerCard>
                    ))}
                </ul>
            )}
        </section>
    )
}

export default PlayerQueue;