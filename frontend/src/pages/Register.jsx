
import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { API_BASE_URL } from '../services/api';
import { supabase } from '../services/supabaseClient'


const registrationEnabled = import.meta.env.VITE_REGISTRATION_ENABLED?.trim().toLowerCase() !== 'false';

const handleSteamLogin = () => {
  const returnToUrl = encodeURIComponent(`${API_BASE_URL}/auth/callback`)
  const realmUrl = encodeURIComponent(API_BASE_URL)

  const steamOpenIdUrl =
    `https://steamcommunity.com/openid/login?` +
    `openid.ns=http://specs.openid.net/auth/2.0&` +
    `openid.mode=checkid_setup&` +
    `openid.return_to=${returnToUrl}&` +
    `openid.realm=${realmUrl}&` +
    `openid.identity=http://specs.openid.net/auth/2.0/identifier_select&` +
    `openid.claimed_id=http://specs.openid.net/auth/2.0/identifier_select`;

    window.location.href = steamOpenIdUrl
}

const STEAM_ID64_BASE = 76561197960265728n
const QUEUE_REFRESH_MS = 10_000
const NEXT_MATCH_SIZE = 12
const STEAM_ID_STORAGE_KEY = 'tourneySeeder.steamId'
function steamId64ToAccountId(steamId64) {
  if(!steamId64 || !/^\d+$/.test(steamId64)) {
    return null
  }
  const accountId = BigInt(steamId64) - STEAM_ID64_BASE
  return Number(accountId)
}
function Register() {
const [searchParams, setSearchParams] = useSearchParams()
  const [queuePosition, setQueuePosition] = useState(null)
  const [queueStatus, setQueueStatus] = useState('idle')
  const [savedSteamId, setSavedSteamId] = useState(
    () => localStorage.getItem(STEAM_ID_STORAGE_KEY)
  )

  const loginFailed = searchParams.get('success') === 'false'
  const savedAccountId = steamId64ToAccountId(savedSteamId)
  const isRegistered = savedAccountId !== null

  useEffect(() => {
      const urlSteamId = searchParams.get('steam_id')
      const loginSucceeded = searchParams.get('success') === 'true'

      if (loginSucceeded && steamId64ToAccountId(urlSteamId) !== null) {
        localStorage.setItem(STEAM_ID_STORAGE_KEY, urlSteamId)
        setSavedSteamId(urlSteamId)
        setSearchParams({}, { replace: true })
      }
    }, [searchParams, setSearchParams])


  useEffect(() => {
     if (savedAccountId === null) {
      return
    }

    async function fetchQueuePosition() {
      

      if (import.meta.env.DEV && import.meta.env.VITE_MOCK_QUEUE === 'true') {
        setQueuePosition(3)
        setQueueStatus('found')
        return
      }

      const { data, error } = await supabase
        .from('player_queue')
        .select('account_id')
        .order('times_played')
        .order('login_at')

        if (error) {
        console.error('Error fetching queue position:', error)
        setQueueStatus('error')
        return
      }

      const index = data.findIndex(player => player.account_id === savedAccountId)
      if (index !== -1) {
        setQueuePosition(index + 1)
        setQueueStatus('found')
      } else {
        console.warn('Account ID not found in the queue.')
        setQueueStatus('not_found')
      }
    }
    setQueueStatus('loading')
    fetchQueuePosition()
    const intervalId = setInterval(fetchQueuePosition, QUEUE_REFRESH_MS)
    return () => clearInterval(intervalId)

  }, [savedAccountId])

  function handleSignOut() {
    localStorage.removeItem(STEAM_ID_STORAGE_KEY)
    setSavedSteamId(null)
    setQueuePosition(null)
    setQueueStatus('idle')
  }


  function renderQueueMessage() {
    if (queueStatus === 'loading') {
      return <p className="register-loading">Finding your spot in the queue...</p>
    }

    if (queueStatus === 'found') {
      const isUpNext = queuePosition <= NEXT_MATCH_SIZE

      return (
        <div className={isUpNext ? 'register-queue is-up-next' : 'register-queue'}>
          {isUpNext && <span className="register-up-next">You're up next, get ready!</span>}
          <span className="register-queue-label">Your position</span>
          <span className="register-queue-number">#{queuePosition}</span>
        </div>
      )
    }

    if (queueStatus === 'not_found') {
      return (
        <p className="register-warning">
          You're signed in, but we couldn't find you in the queue. Please contact the organizer.
        </p>
      )
    }

    if (queueStatus === 'error') {
      return <p className="register-error">Couldn't load the queue right now. Retrying...</p>
    }

    return null
  }

  if (!registrationEnabled) {
    return (
      <main className="register-page">
        <section className="dl-panel register-card">
          <h1>Registration unavailable</h1>
          <p>Registration is currently disabled.</p>
        </section>
      </main>
    )
  }


  return (
    <main className="register-page">
      <section className="dl-panel register-card">
        <h1>Join the FIU Deadlock Queue!</h1>
        <p className="register-intro">
          Sign in with Steam so we can look up your rank and add you to the queue.
        </p>

        {isRegistered ? (
          <div className="register-status" aria-live="polite">
            <p className="register-success">You're registered to play.</p>
            {renderQueueMessage()}
            <button type="button" className="register-signout" onClick={handleSignOut}>
              Not you? Switch account
            </button>
          </div>
        ) : (
          <>
            <button type="button" className="dl-button register-button" onClick={handleSteamLogin}>
              Sign in with Steam
            </button>
            {loginFailed && (
              <div className="register-status" aria-live="polite">
                <p className="register-error">Steam sign-in failed. Please try again.</p>
              </div>
            )}
          </>
        )}
      </section>
    </main>
  )
}

export default Register