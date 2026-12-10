import { Link, NavLink, useLocation, useSearchParams } from 'react-router-dom'
import deadlockLogo from '../assets/deadlock-logo.png'

function Navbar() {
    const location = useLocation()
    const [searchParams] = useSearchParams()
    const isDisplayMode = location.pathname === '/queue' && searchParams.get('display') === 'true'
  return (
        <header className={isDisplayMode ? 'site-nav is-display-hidden' : 'site-nav'}>
      <Link to="/" className="site-nav-logo" aria-label="Tourney Seeder home">
        <img src={deadlockLogo} alt="" className="site-nav-logo-mark" />
        <span className="site-nav-logo-text">Deadlock Tourney Seeder</span>
      </Link>

      <nav aria-label="Main">
        <ul className="site-nav-links">
          <li><NavLink to="/" end className="site-nav-link">Home</NavLink></li>
          <li><NavLink to="/register" className="site-nav-link">Join</NavLink></li>
          <li><NavLink to="/queue" className="site-nav-link">Queue</NavLink></li>
        </ul>
      </nav>
    </header>
  )
}

export default Navbar