import { useEffect } from 'react';
import { Link } from 'react-router-dom';

export function NotFound() {
  useEffect(() => {
    document.title = 'Page not found · Hammock';
    const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex'; document.head.appendChild(m);
    return () => { m.remove(); };
  }, []);
  return (
    <main id="main" className="notfound">
      <p className="hud">404 · OUT OF OFFICE</p>
      <h1 className="h2">This page is on <span className="serif">vacation.</span></h1>
      <p>The page you were looking for doesn't exist.</p>
      <Link to="/" className="btn btn--ink">Back to Hammock</Link>
    </main>
  );
}
