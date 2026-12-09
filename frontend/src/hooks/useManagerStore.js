import { useState, useEffect } from 'react';
import { API_BASE_URL } from '../services/api';
import { supabase } from '../services/supabaseClient';

const MATCH_GENERATION_URL = `${API_BASE_URL}/generate_match`;
const MANUAL_PLAYER_URL = `${API_BASE_URL}/manager/player-profile`;
const MOCK_MANAGER = import.meta.env.DEV && import.meta.env.VITE_MOCK_MANAGER === 'true';

const ActiveModal = Object.freeze({
    NONE: 'none',
    ADD_PLAYER: 'add_player',
    GENERATE_MATCH: 'generate_match',
});

const AuthState = Object.freeze({
    IDLE: 'idle',
    CHECKING_SESSION: 'checking_session',
    SIGNING_IN: 'signing_in',
});

const MatchGenerationState = Object.freeze({
    SETUP: 'setup',
    GENERATING: 'generating',
    REQUESTING: 'requesting',
    GENERATED: 'generated',
});

const QueueState = Object.freeze({
    IDLE: 'idle',
    LOADING: 'loading',
    INCREMENTING: 'incrementing',
});

export function useManagerStore() {
    
    const [activeModal, setActiveModal] = useState(ActiveModal.NONE);

    const [auth, setAuth] = useState({
        state: AuthState.CHECKING_SESSION,
        email: '',
        password: '',
        session: null,
        errorMessage: '',
    });

    const [queue, setQueue] = useState({
        state: QueueState.IDLE,
        players: [],
        errorMessage: '',
    });

    const [match, setMatch] = useState({
        state: MatchGenerationState.SETUP,
        selectedPlayerCount: 4,
        excludedAccountIds: [],
        generatedMatch: null,
        errorMessage: '',
    });

    const [inputPlayer, setInputPlayer] = useState({
        isAddingPlayer: false,
        accountIdInput: '',
        errorMessage: '',
    });

    function updateAuth(field, value) {
        setAuth((prevAuth) => ({ ...prevAuth, [field]: value }));
    }
    function updateQueue(field, value) {
        setQueue((prevQueue) => ({ ...prevQueue, [field]: value }));
    }
    function updateMatch(field, value) {
        setMatch((prevMatch) => ({ ...prevMatch, [field]: value }));
    }
    function updateInputPlayer(field, value) {
        setInputPlayer((prevInputPlayer) => ({ ...prevInputPlayer, [field]: value }));
    }

        // Session restoration
    useEffect(() => {
        if (MOCK_MANAGER) {
            updateAuth('session', { user: { id: 'mock-manager', email: 'organizer@example.com' } });
            updateAuth('state', AuthState.IDLE);
            return;
        }
        // 'isMounted' is true when a component is first added
        let isMounted = true;

        // Checks if you're already signed in
        async function restoreSession() {
            try {
                const { data, error } = await supabase.auth.getSession();
                if (error) {
                    throw error;
                }

                if (isMounted) {
                    updateAuth('session', data.session);
                }
            } catch (error) {
                if (isMounted) {
                    updateAuth('errorMessage', error instanceof Error ? error.message : 'Unable to check sign-in status.');
                }
            } finally {
                if (isMounted) {
                    updateAuth('state', AuthState.IDLE);
                }
            }
        }

        // Subscribes a function whenever supabase changes authentication state
        // Whenever the state changes, change the session to the current one
        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, currentSession) => {
            updateAuth('session', currentSession);
        });

        restoreSession();

        // Cleanup
        return () => {
            isMounted = false;
            subscription.unsubscribe();
        };
    }, []);

    // Queue loading
    useEffect(() => {
        if (!auth.session) {
            updateQueue('players', []);
            updateQueue('state', QueueState.IDLE);
            return;
        }

        let cancelled = false;

        async function fetchPlayers() {
            updateQueue('state', QueueState.LOADING);
            updateQueue('errorMessage', '');

            try {
                if (MOCK_MANAGER) {
                    if (!cancelled) {
                        updateQueue('players', Array.from({ length: 14 }, (_, i) => ({
                            account_id: i,
                            username: `Player${i + 1}`,
                            rank: 'Oracle',
                            subrank: 3,
                            times_played: i % 3,
                            login_at: new Date().toISOString(),
                        })));
                    }
                    return;
                }
                const { data, error } = await supabase
                    .from('player_queue')
                    .select('*')
                    .order('times_played', { ascending: true })
                    .order('login_at', { ascending: true})
                    
                if (error) {
                    throw error;
                }

                if (!cancelled) {
                    updateQueue('players', data ?? []);
                }
            } catch (error) {
                if (!cancelled) {
                    updateQueue('errorMessage', error instanceof Error ? error.message : 'Unable to load the queue.');
                }
            } finally {
                if (!cancelled) {
                    updateQueue('state', QueueState.IDLE);
                }
            }
        }

        fetchPlayers();

        return () => {
            cancelled = true;
        };
    }, [auth.session])

    async function handleSignIn(event) {
        event.preventDefault();
        updateAuth('errorMessage', '');
        updateAuth('state', AuthState.SIGNING_IN);

        try {
            const { data, error } = await supabase.auth.signInWithPassword({
                email: auth.email.trim(),
                password: auth.password,
            });

            if (error) {
                throw error;
            }

            updateAuth('session', data.session);
            updateAuth('password', '');
        } catch (error) {
            updateAuth('errorMessage', error instanceof Error ? error.message : 'Unable to sign in.');
        } finally {
            updateAuth('state', AuthState.IDLE);
        }
    }

    async function handleSignOut() {
        updateAuth('errorMessage', '');
        updateAuth('state', AuthState.SIGNING_IN);

        try {
            const { error } = await supabase.auth.signOut();
            if (error) {
                throw error;
            }

            updateAuth('session', null);
        } catch (error) {
            updateAuth('errorMessage', error instanceof Error ? error.message : 'Unable to sign out.');
        } finally {
            updateAuth('state', AuthState.IDLE);
        }
    }

    async function handleManualPlayerAdd(event) {
        event.preventDefault();
        updateInputPlayer('errorMessage', '');
        updateInputPlayer('isAddingPlayer', true);

        try {
            const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
            if (sessionError) {
                throw sessionError;
            }
            if (!sessionData.session) {
                throw new Error('Sign in before adding a player.');
            }

            const response = await fetch(MANUAL_PLAYER_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${sessionData.session.access_token}`,
                },
                body: JSON.stringify({ account_id: inputPlayer.accountIdInput.trim() }),
            });
            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.detail || `Player lookup failed (${response.status}).`);
            }
            if (result.status !== 'success' || !result.data) {
                throw new Error(result.message || 'The API returned an invalid player response.');
            }

            const { error: insertError } = await supabase
                .from('player_queue')
                .insert(result.data);

            if (insertError) {
                throw insertError;
            }

            // Update the queue state with the new player, sorted by times played first, login time second
            setQueue((currentQueue) => ({
                ...currentQueue,
                players: [...currentQueue.players, result.data].sort((first, second) => (
                    (first.times_played ?? 0) - (second.times_played ?? 0)
                    || new Date(first.login_at).getTime() - new Date(second.login_at).getTime()
                ))
            }));
            updateInputPlayer('accountIdInput', '');
            setActiveModal(ActiveModal.NONE);
        } catch (error) {
            updateInputPlayer('errorMessage', error instanceof Error ? error.message : 'Unable to add this player.');
        } finally {
            updateInputPlayer('isAddingPlayer', false);
        }
    }

    function handleOpenMatchModal() {
        setActiveModal(ActiveModal.GENERATE_MATCH);

        updateMatch('generatedMatch', null);
        updateMatch('errorMessage', '');
        updateMatch('state', MatchGenerationState.SETUP);
        updateMatch('selectedPlayerCount', 4);
        updateMatch('excludedAccountIds', []);

        if (queue.players.length === 0) {
            updateMatch('errorMessage', 'The queue is empty. Add players before generating a match.');
        }
    }

    function handlePlayerCountChange(playerCount) {
        updateMatch('selectedPlayerCount', playerCount);
        updateMatch('generatedMatch', null);
        updateMatch('errorMessage', '');
        updateMatch('state', MatchGenerationState.SETUP);
    }

    function handleExcludedPlayerToggle(accountId) {
        setMatch((currentMatch) => {
            const isExcluded = currentMatch.excludedAccountIds.includes(accountId);
            return {
                ...currentMatch,
                excludedAccountIds: isExcluded
                    ? currentMatch.excludedAccountIds.filter((excludedId) => excludedId !== accountId)
                    : [...currentMatch.excludedAccountIds, accountId],
                generatedMatch: null,
                errorMessage: '',
                state: MatchGenerationState.SETUP,
            };
        });
    }

    async function handleGenerateMatch() {
        updateMatch('generatedMatch', null);
        updateMatch('errorMessage', '');
        updateMatch('state', MatchGenerationState.SETUP);

        const availablePlayers = queue.players.filter(
            (player) => !match.excludedAccountIds.includes(player.account_id)
        );
        if (availablePlayers.length < match.selectedPlayerCount) {
            updateMatch('errorMessage', `At least ${match.selectedPlayerCount} available players are required to generate a match.`);
            return;
        }

        try {
            const playerList = availablePlayers.slice(0, match.selectedPlayerCount);
            if (MOCK_MANAGER) {
                const withMmr = playerList.map((player, i) => ({
                    ...player,
                    tier_name: player.rank,
                    weighted_mmr: 900 + ((i * 137) % 400) + 0.37,
                }));
                const team_A = withMmr.filter((_, i) => i % 2 === 0);
                const team_B = withMmr.filter((_, i) => i % 2 === 1);
                const total = (team) => team.reduce((sum, player) => sum + player.weighted_mmr, 0);

                updateMatch('generatedMatch', {
                    team_A,
                    team_B,
                    total_mmr_A: total(team_A),
                    total_mmr_B: total(team_B),
                    diff: Math.abs(total(team_A) - total(team_B)),
                });
                updateMatch('state', MatchGenerationState.GENERATED);
                return;
            }
            updateMatch('state', MatchGenerationState.REQUESTING);

            const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
            if (sessionError) {
                throw sessionError;
            }
            if (!sessionData.session) {
                throw new Error('Sign in before generating a match.');
            }

            const response = await fetch(MATCH_GENERATION_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${sessionData.session.access_token}`,
                },
                body: JSON.stringify({ player_list: playerList }),
            });
            updateMatch('state', MatchGenerationState.GENERATING);
            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.detail || `Match generation failed (${response.status}).`);
            }

            if (result.status !== 'success' || !result.data) {
                throw new Error(result.message || 'The API returned an invalid match response.');
            }

            updateMatch('generatedMatch', result.data);
            updateMatch('state', MatchGenerationState.GENERATED);
        } catch (error) {
            updateMatch('errorMessage', error instanceof Error ? error.message : 'Unable to generate a match.');
            updateMatch('state', MatchGenerationState.SETUP);
        }
    }

    async function handleQueueClear() {
        updateQueue('errorMessage', '');
        updateQueue('state', QueueState.LOADING);

        try {
            const { data, error } = await supabase
                .from('player_queue')
                .delete()
                .not('account_id', 'is', null)
                .select('account_id');

            if (error) {
                throw error;
            }

            if (queue.players.length > 0 && (data?.length ?? 0) === 0) {
                throw new Error('No queue rows were deleted. Check the manager DELETE policy in Supabase.');
            }

            updateQueue('players', []);
        } catch (error) {
            updateQueue('errorMessage', error instanceof Error ? error.message : 'Unable to clear the queue.');
        } finally {
            updateQueue('state', QueueState.IDLE);
        }
    }

    async function handleRemovePlayerFromQueue(accountId) {
        updateQueue('errorMessage', '');
        updateQueue('state', QueueState.LOADING);

        try {
            const { data, error } = await supabase
                .from('player_queue')
                .delete()
                .eq('account_id', accountId)
                .select('account_id');

            if (error) {
                throw error;
            }

            if (data?.length === 0) {
                throw new Error('No queue row was deleted for the specified account ID.');
            }

            updateQueue('players', queue.players.filter((player) => player.account_id !== accountId));
        } catch (error) {
            updateQueue('errorMessage', error instanceof Error ? error.message : 'Unable to remove player from the queue.');
        } finally {
            updateQueue('state', QueueState.IDLE);
        }
    }

    async function handlePlayCountIncrement() {
        const matchPlayers = [
            ...(match.generatedMatch?.team_A ?? []),
            ...(match.generatedMatch?.team_B ?? []),
        ];
        const participatingAccountIds = new Set(matchPlayers.map((player) => player.account_id));
        const participatingPlayers = queue.players.filter((player) => (
            participatingAccountIds.has(player.account_id)
        ));

        if (participatingPlayers.length === 0) {
            updateQueue('errorMessage', 'No generated-match players are currently in the queue.');
            return;
        }

        updateQueue('errorMessage', '');
        updateQueue('state', QueueState.INCREMENTING);

        try {
            const results = await Promise.allSettled(participatingPlayers.map(async (player) => {
                const { data, error } = await supabase
                    .from('player_queue')
                    .update({ times_played: (player.times_played ?? 0) + 1 })
                    .eq('account_id', player.account_id)
                    .select()
                    .single();

                if (error) {
                    throw error;
                }

                return data;
            }));
            const failedUpdate = results.find((result) => result.status === 'rejected');

            if (failedUpdate) {
                throw failedUpdate.reason;
            }

            const updatedPlayersById = new Map(
                results.map((result) => [result.value.account_id, result.value])
            );
            updateQueue('players', queue.players
                .map((player) => updatedPlayersById.get(player.account_id) ?? player)
                .sort((first, second) => (
                    (first.times_played ?? 0) - (second.times_played ?? 0)
                    || new Date(first.login_at).getTime() - new Date(second.login_at).getTime()
                )));
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Unable to update the queue.';

            try {
                const { data, error: refreshError } = await supabase
                    .from('player_queue')
                    .select('*')
                    .order('times_played', { ascending: true })
                    .order('login_at', { ascending: true });

                if (refreshError) {
                    throw refreshError;
                }

                updateQueue('players', data ?? []);
                updateQueue('errorMessage', `${message} The queue may have been partially updated; it has been refreshed.`);
            } catch (refreshError) {
                const refreshMessage = refreshError instanceof Error
                    ? refreshError.message
                    : 'Unable to refresh the queue.';
                updateQueue('errorMessage', `${message} Also, ${refreshMessage}`);
            }
        } finally {
            updateQueue('state', QueueState.IDLE);
            setActiveModal(ActiveModal.NONE);
        }
    }

    return {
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
    }
}