import { Link } from 'react-router-dom';
import { Logo } from './Logo';

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer__inner">
        <div>
          <Link to="/" className="nav__brand" aria-label="Hammock home"><Logo /> <span>Hammock</span></Link>
          <p className="footer__note">Inspired by <a href="https://vacay.live/" rel="noopener">Vacay</a>, found on <a href="https://betalist.com/startups/vacay-live" rel="noopener">BetaList</a>. An educational clone with original code and copy. Not affiliated.</p>
        </div>
        <div className="footer__links">
          <Link to="/app">Planner</Link><Link to="/app/stretch">Stretch my days</Link>
          <a href="https://github.com/payaswini126/vacay-clone" rel="noopener">Source on GitHub</a>
          <a href="https://payaswini-portfolio-seven.vercel.app/" rel="noopener">Built by Payaswini N</a>
        </div>
      </div>
      <p className="hud footer__hud">HAMMOCK · 2026 EDITION · CLONE NO.20 · REST IS A FEATURE</p>
    </footer>
  );
}
