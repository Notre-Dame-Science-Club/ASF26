import PageHead from '../components/PageHead.jsx'

export default function PhoneSignup() {
  return (
    <>
      <PageHead kicker="Sign up" title="Sign up with your phone number" noindex />
      <section className="wrap panel narrow">
        <p className="muted">Sign up in the fest bot on Telegram, then log in here with your phone number.</p>
        <div
          className="panel"
          role="link"
          tabIndex={0}
          aria-label="Open @annualfestbot on Telegram to sign up"
          style={{ cursor: 'pointer' }}
          onClick={(e) => {
            // Whole preview card launches the bot; inner links keep their own click.
            if (e.target.closest('a')) return
            window.location.href = 'https://t.me/annualfestbot'
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              window.location.href = 'https://t.me/annualfestbot'
            }
          }}
        >
          <div className="row">
            <img src="/img/fest-logo.svg" alt="" width="48" height="48" />
            <p>
              <b>Annual Science Fest 2026</b><br />
              <span className="muted">@annualfestbot</span><br />
              <a href="https://t.me/annualfestbot">t.me/annualfestbot</a>
            </p>
          </div>
          <div className="row">
            <a className="btn" href="https://t.me/annualfestbot">Start</a>
            <a className="btn btn--ghost" href="https://t.me/annualfestbot">Open Telegram App</a>
          </div>
        </div>
      </section>
    </>
  )
}
