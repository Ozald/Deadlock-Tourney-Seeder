import { useManagerStore } from '../hooks/useManagerStore';
import { useState } from 'react';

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

    const [isConfirmingClear, setIsConfirmingClear] = useState(false);

    async function handleConfirmClear() {
        setIsConfirmingClear(false);
        await handleQueueClear();
    }

    if (auth.state === AuthState.CHECKING_SESSION) {
        return (
            <main className="manager-auth">
                <p className="register-loading">Checking sign-in status...</p>
            </main>
        );
    }

    if (auth.session) {
        return (
            <main className="manager-page">
                <header className="manager-header">
                    <div>
                        <p className="dl-eyebrow">Organizer dashboard</p>
                        <h1>Manager</h1>
                    </div>
                    <div className="manager-account">
                        <span>
                            Signed in as <strong>{auth.session.user.email || auth.session.user.id}</strong>
                        </span>
                        <button
                            type="button"
                            className="dl-link-button"
                            onClick={handleSignOut}
                            disabled={auth.state === AuthState.SIGNING_IN}
                        >
                            {auth.state === AuthState.SIGNING_IN ? 'Signing out...' : 'Sign out'}
                        </button>
                    </div>
                </header>

                <div className="manager-toolbar">
                    <button
                        type="button"
                        className="dl-button"
                        onClick={handleOpenMatchModal}
                        disabled={match.state === MatchGenerationState.GENERATING
                            || match.state === MatchGenerationState.REQUESTING}
                    >
                        Generate a New Match
                    </button>
                    <button
                        type="button"
                        className="dl-button dl-button-secondary"
                        onClick={() => {
                            updateInputPlayer('errorMessage', '');
                            setActiveModal(ActiveModal.ADD_PLAYER);
                        }}
                    >
                        Add a player
                    </button>

                    {isConfirmingClear ? (
                        <div className="manager-confirm" role="group" aria-label="Confirm clearing the queue">
                            <span>Remove all {queue.players.length} players?</span>
                            <button type="button" className="dl-button dl-button-danger" onClick={handleConfirmClear}>
                                Yes, clear queue
                            </button>
                            <button
                                type="button"
                                className="dl-button dl-button-secondary"
                                onClick={() => setIsConfirmingClear(false)}
                                autoFocus
                            >
                                Cancel
                            </button>
                        </div>
                    ) : (
                        <button
                            type="button"
                            className="dl-button dl-button-danger"
                            onClick={() => setIsConfirmingClear(true)}
                            disabled={queue.state !== QueueState.IDLE || queue.players.length === 0}
                        >
                            {queue.state === QueueState.LOADING ? 'Clearing...' : 'Clear Queue'}
                        </button>
                    )}
                </div>

                {auth.errorMessage && <p role="alert" className="dl-error">{auth.errorMessage}</p>}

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

                <PlayerQueue queue={queue} handleRemovePlayerFromQueue={handleRemovePlayerFromQueue} />
            </main>
        );
    }

    return (
        <main className="manager-auth">
            <section className="dl-panel manager-signin-card">
                <p className="dl-eyebrow">Organizers only</p>
                <h1>Manager Sign In</h1>

                <form className="dl-form" onSubmit={handleSignIn}>
                    <label className="dl-field">
                        <span className="dl-field-label">Email</span>
                        <input
                            className="dl-input"
                            type="email"
                            autoComplete="email"
                            value={auth.email}
                            onChange={(event) => updateAuth('email', event.target.value)}
                            required
                        />
                    </label>
                    <label className="dl-field">
                        <span className="dl-field-label">Password</span>
                        <input
                            className="dl-input"
                            type="password"
                            autoComplete="current-password"
                            value={auth.password}
                            onChange={(event) => updateAuth('password', event.target.value)}
                            required
                        />
                    </label>
                    <button type="submit" className="dl-button" disabled={auth.state === AuthState.SIGNING_IN}>
                        {auth.state === AuthState.SIGNING_IN ? 'Signing in...' : 'Sign in'}
                    </button>
                </form>

                {auth.errorMessage && <p role="alert" className="dl-error">{auth.errorMessage}</p>}
            </section>
        </main>
    );
}

export default Manager;
