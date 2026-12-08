
import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { API_BASE_URL } from '../services/api';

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


function Register() {
  const [searchParams] = useSearchParams()

  const [loginStatus, setLoginStatus] = useState(null)
  const [steamID, setSteamID] = useState(null)

  useEffect(() => {
    const success = searchParams.get('success')
    const id = searchParams.get('steam_id')

    setLoginStatus(success)
    setSteamID(id)
  }, [searchParams])

  if (!registrationEnabled) {
    return (
      <main>
        <h1>Registration unavailable</h1>
        <p>Registration is currently disabled.</p>
      </main>
    )
  }

  return (
    <div>
      <button type="button" onClick={handleSteamLogin}>Register</button>

      {loginStatus === 'true' && steamID ? (
        <p>Successfully logged into Steam. You are registered to play! Your position in the queue is: #PLACEHOLDER</p>
      ) : loginStatus === 'false' ? (
        <p>Failed to log into Steam.</p>
      ) : (
        <p/>
      )}
    </div>
  )
}

export default Register