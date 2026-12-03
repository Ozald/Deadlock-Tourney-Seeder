
import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';

const handleSteamLogin = () => {
  const returnToUrl = encodeURIComponent('https://7ezegvpsd34npvs6r7v7crkbne0psley.lambda-url.us-east-1.on.aws/auth/callback')
  const realmUrl = encodeURIComponent(`https://7ezegvpsd34npvs6r7v7crkbne0psley.lambda-url.us-east-1.on.aws`)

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