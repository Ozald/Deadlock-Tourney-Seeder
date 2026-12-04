import { useManagerStore } from '../hooks/useManagerStore';

import ManualPlayerAdder from '../components/ManualPlayerAdder';
import MatchGenerator from '../components/MatchGenerator';
import PlayerQueue from '../components/PlayerQueue';

function Manager() {

    const {
        activeModal, setActiveModal,
        auth, updateAuth,
        queue, updateQueue,
        match, updateMatch,
        inputPlayer, updateInputPlayer,
        handleSignIn, handleSignOut,
        handleManualPlayerAdd,
        handleOpenMatchModal, handlePlayerCountChange, handleExcludedPlayerToggle, handleGenerateMatch,
        handleQueueClear, handlePlayCountIncrement, handleRemovePlayerFromQueue,
        ActiveModal, AuthState, MatchGenerationState, QueueState
    } = useManagerStore();

    if (auth.state === AuthState.CHECKING_SESSION) {
        return <p>Checking sign-in status...</p>;
    }

    if (auth.session) {
        return (
            <main>
                <h1>Manager</h1>
                <p>Signed in as {auth.session.user.email || auth.session.user.id}.</p>

                <div>
                    <button
                        type="button"
                        onClick={handleOpenMatchModal}
                        disabled={match.state === MatchGenerationState.GENERATING
                            || match.state === MatchGenerationState.REQUESTING}
                    >
                        Generate a New Match
                    </button>
                    <button
                        type="button"
                        onClick={handleQueueClear}
                        disabled={queue.state !== QueueState.IDLE}
                    >
                        {queue.state === QueueState.LOADING ? 'Clearing...' : 'Clear Queue'}
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            updateInputPlayer('errorMessage', '');
                            setActiveModal(ActiveModal.ADD_PLAYER);
                        }}
                    >
                        Manually add a player
                    </button>
                </div>

                <ManualPlayerAdder
                    isOpen={activeModal === ActiveModal.ADD_PLAYER}
                    onClose={() => setActiveModal(ActiveModal.NONE)}
                    inputPlayer={inputPlayer}
                    onInputPlayerChange={updateInputPlayer}
                    onSubmit={handleManualPlayerAdd}
                />

                <MatchGenerator
                    isOpen={activeModal === ActiveModal.GENERATE_MATCH}
                    onClose={() => setActiveModal(ActiveModal.NONE)}
                    queue={queue}
                    match={match}
                    matchGenerationState={MatchGenerationState}
                    queueState={QueueState}
                    onPlayerCountChange={handlePlayerCountChange}
                    onExcludedPlayerToggle={handleExcludedPlayerToggle}
                    onGenerateMatch={handleGenerateMatch}
                    onPlayCountIncrement={handlePlayCountIncrement}
                />

                <div>
                    <PlayerQueue queue={queue} handleRemovePlayerFromQueue={handleRemovePlayerFromQueue} />
                </div>

                <button
                    type="button"
                    onClick={handleSignOut}
                    disabled={auth.state === AuthState.SIGNING_IN}
                >
                    {auth.state === AuthState.SIGNING_IN ? 'Signing out...' : 'Sign out'}
                </button>
                {auth.errorMessage && <p role="alert">{auth.errorMessage}</p>}
            </main>
        );
    }

    return (
        <main>
            <h1>Manager sign in</h1>
            <form onSubmit={handleSignIn}>
                <label>
                    Email
                    <input
                        type="email"
                        autoComplete="email"
                        value={auth.email}
                        onChange={(event) => updateAuth('email', event.target.value)}
                        required
                    />
                </label>
                <label>
                    Password
                    <input
                        type="password"
                        autoComplete="current-password"
                        value={auth.password}
                        onChange={(event) => updateAuth('password', event.target.value)}
                        required
                    />
                </label>
                <button type="submit" disabled={auth.state === AuthState.SIGNING_IN}>
                    {auth.state === AuthState.SIGNING_IN ? 'Signing in...' : 'Sign in'}
                </button>
            </form>
            {auth.errorMessage && <p role="alert">{auth.errorMessage}</p>}
        </main>
    );
}

export default Manager;
