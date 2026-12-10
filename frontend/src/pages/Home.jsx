import { Link } from 'react-router-dom'

function Home() {
  return (
    <main className="home-page">
      <section className="home-hero dl-panel">
        <p className="dl-eyebrow">Deadlock Custom Matches</p>
        <h1>Tourney Seeder</h1>
        <p className="home-tagline">
          Sign in, join the queue, and get placed on evenly matched teams.
        </p>

        <div className="home-actions">
          <Link to="/register" className="dl-button">Join the Queue</Link>
          <Link to="/queue" className="dl-button dl-button-secondary">View the Queue</Link>
        </div>
      </section>

      <section className="home-steps" aria-labelledby="how-it-works">
        <h2 id="how-it-works">How it works</h2>
        <ol>
          <li>
            <h3>Sign in with Steam</h3>
            <p>We look up your rank automatically, with no forms to fill in.</p>
          </li>
          <li>
            <h3>Wait in the queue</h3>
            <p>Players who've played the least get priority for the next match.</p>
          </li>
          <li>
            <h3>Get seeded</h3>
            <p>Teams are balanced by rank so every match is a fair fight.</p>
          </li>
        </ol>
      </section>
    </main>
  )
}

export default Home