import { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '../services/supabaseClient'
import PlayerCard from '../components/PlayerCard';

const PINNED_QUEUE_CARD_COUNT = 12;
const QUEUE_TOP_PLAYER_HIGHLIGHT_COUNT = 12;
const QUEUE_SCROLL_SPEED_DEVICE_PIXELS_PER_SECOND = 24;
const QUEUE_REFRESH_MS = 10_000;

function Queue() {
    const [players, setPlayers] = useState([])
    const [loading, setLoading] = useState(true)
    const [shouldAutoScroll, setShouldAutoScroll] = useState(false)
    const [scrollViewportHeight, setScrollViewportHeight] = useState(0)
    const [scrollDistance, setScrollDistance] = useState(0)
    const [scrollDurationSeconds, setScrollDurationSeconds] = useState(24)
    const [searchParams, setSearchParams] = useSearchParams()
    const isDisplayMode = searchParams.get('display') === 'true'
    const pinnedQueueRef = useRef(null)
    const scrollViewportRef = useRef(null)
    const scrollSequenceRef = useRef(null)
    const pinnedPlayerCards = useMemo(
        () => players.slice(0, PINNED_QUEUE_CARD_COUNT).map((player, index) => (
            <PlayerCard
                key={player.account_id}
                player={player}
                className={index < QUEUE_TOP_PLAYER_HIGHLIGHT_COUNT ? 'queue-top-player' : ''}
            />
        )),
        [players]
    )
    const scrollingPlayerCards = useMemo(
        () => players.slice(PINNED_QUEUE_CARD_COUNT).map((player, index) => (
            <PlayerCard
                key={player.account_id}
                player={player}
                className={
                    index < QUEUE_TOP_PLAYER_HIGHLIGHT_COUNT - PINNED_QUEUE_CARD_COUNT
                        ? 'queue-top-player'
                        : ''
                }
            />
        )),
        [players]
    )
    function toggleDisplayMode() {
        setSearchParams(isDisplayMode ? {} : { display: 'true' })
    }

    useEffect(() => {
        async function fetchPlayer() {
            try {
                if (import.meta.env.DEV && import.meta.env.VITE_MOCK_QUEUE === 'true') {
                    setPlayers(Array.from({ length: 20 }, (_, i) => ({
                        account_id: i,
                        username: `Player${i + 1}`,
                        rank: 'Oracle',
                        subrank: 3,
                        times_played: i % 3,
                        login_at: new Date().toISOString(),
                    })))
                    return
                }
                const { data, error } = await supabase
                    .from('player_queue')
                    .select('*')
                    .order('times_played', { ascending: true })
                    .order('login_at', { ascending: true });

                if (error) {
                    console.error('Error fetching player queue:', error);
                } else {
                    setPlayers(data || []);
                }
            } catch (err) {
                console.error('Unexpected error:', err);
            } finally {
                setLoading(false);
            }
        }

        fetchPlayer();
        const intervalId = setInterval(fetchPlayer, QUEUE_REFRESH_MS);

        return () => clearInterval(intervalId);
    }, [])

    useLayoutEffect(() => {
        const pinnedQueue = pinnedQueueRef.current;
        const viewport = scrollViewportRef.current;
        const sequence = scrollSequenceRef.current;

        if (!pinnedQueue || !viewport || !sequence) {
            setShouldAutoScroll(false);
            return;
        }

        function updateScrollState() {
            const viewportHeight = Math.max(0, Math.floor(
                window.innerHeight - viewport.getBoundingClientRect().top
            ));
            const distance = Math.max(0, sequence.scrollHeight - viewportHeight);
            const effectivePixelRatio = window.devicePixelRatio || 1;
            const durationSeconds = distance * effectivePixelRatio
                / QUEUE_SCROLL_SPEED_DEVICE_PIXELS_PER_SECOND;

            setScrollViewportHeight(viewportHeight);
            setScrollDistance(-distance);
            setScrollDurationSeconds(durationSeconds);
            setShouldAutoScroll(distance > 1);
        }

        let scrollStateFrame;

        function scheduleScrollStateUpdate() {
            cancelAnimationFrame(scrollStateFrame);
            scrollStateFrame = requestAnimationFrame(updateScrollState);
        }

        function handleWindowResize() {
            scheduleScrollStateUpdate();
        }

        scheduleScrollStateUpdate();
        window.addEventListener('resize', handleWindowResize);

        return () => {
            cancelAnimationFrame(scrollStateFrame);
            window.removeEventListener('resize', handleWindowResize);
        };
    }, [players.length, isDisplayMode])

    if (loading) {
        return (
            <main className="queue-page">
                <p role="status">Loading queue...</p>
            </main>
        )
    }

    return (
                <main className={isDisplayMode ? 'queue-page is-display-mode' : 'queue-page'}>
                <header className="queue-header">
                <div>
                    <p className="dl-eyebrow">Tournament Queue</p>
                    <h1>Player Queue</h1>
                </div>
                <div className="queue-header-actions">
                    <p className="queue-count">
                        <span className="queue-count-number">{players.length}</span>
                        {players.length === 1 ? ' player' : ' players'} waiting
                    </p>
                    <button
                        type="button"
                        className="dl-button dl-button-secondary queue-display-toggle"
                        onClick={toggleDisplayMode}
                    >
                        {isDisplayMode ? 'Exit display mode' : 'Display mode'}
                    </button>
                </div>
            </header>
            {players.length === 0 ? (
                <p className="queue-empty">The queue is currently empty.</p>
            ) : (
                <>
                    <ul
                        className="player-card-grid"
                        aria-label="Pinned players"
                        ref={pinnedQueueRef}
                    >
                        {pinnedPlayerCards}
                    </ul>
                    {players.length > PINNED_QUEUE_CARD_COUNT && (
                        <div
                            className="queue-scroll-viewport"
                            ref={scrollViewportRef}
                            style={{ height: `${scrollViewportHeight}px` }}
                            role="region"
                            aria-label="Remaining players in the queue"
                            tabIndex={0}
                        >
                            <div
                                className={`queue-scroll-track${shouldAutoScroll ? ' is-auto-scrolling' : ''}`}
                                style={{
                                    '--queue-scroll-duration': `${scrollDurationSeconds}s`,
                                    '--queue-scroll-distance': `${scrollDistance}px`,
                                }}
                            >
                                <ul className="player-card-grid queue-scroll-sequence" ref={scrollSequenceRef}>
                                    {scrollingPlayerCards}
                                </ul>
                            </div>
                        </div>
                    )}
                </>
            )}
        </main>
        
    )
}

export default Queue