import { Link, NavLink, useLocation } from 'react-router-dom';
import { Logo } from './Logo';
import { useMagnetic, useScrolled } from '../motion';

export function Nav() {
  const small = useScrolled();
  const inApp = useLocation().pathname.startsWith('/app');
  const cta = useMagnetic<HTMLAnchorElement>(0.2);
  return (
    <header className={`nav ${small || inApp ? 'nav--small' : ''} ${inApp ? 'nav--app' : ''}`}>
      <nav className="nav__inner" aria-label="Main">
        <Link to="/" className="nav__brand" aria-label="Hammock home"><Logo /> <span>Hammock</span></Link>
        {!inApp ? (
          <ul className="nav__links">
            <li><a href="#book">Book</a></li><li><a href="#forecast">Forecast</a></li><li><a href="#stretch">Stretch</a></li>
          </ul>
        ) : (
          <ul className="nav__links">
            <li><NavLink to="/app" end>Planner</NavLink></li><li><NavLink to="/app/stretch">Stretch</NavLink></li><li><NavLink to="/app/settings">Policy</NavLink></li>
          </ul>
        )}
        {!inApp && <Link ref={cta} to="/app" className="btn btn--ink nav__cta">Plan my year <span aria-hidden="true">↗</span></Link>}
      </nav>
    </header>
  );
}
