interface TopNavProps {
  activePath?: string;
  onNavigate: (to: string) => void;
}

function handleClientNav(
  e: React.MouseEvent<HTMLAnchorElement>,
  to: string,
  onNavigate: (to: string) => void,
): void {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
  e.preventDefault();
  onNavigate(to);
}

export default function TopNav({ activePath = "/", onNavigate }: TopNavProps) {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <a
          href="/"
          className="wordmark"
          onClick={(e) => handleClientNav(e, "/", onNavigate)}
        >
          Glassjaw
        </a>
        <nav className="header-actions" aria-label="Primary">
          <a
            href="/runs"
            className={`nav-text-link${activePath === "/runs" ? " is-active" : ""}`}
            aria-current={activePath === "/runs" ? "page" : undefined}
            onClick={(e) => handleClientNav(e, "/runs", onNavigate)}
          >
            Runs
          </a>
          <a
            href="/methodology"
            className={`nav-text-link${activePath === "/methodology" ? " is-active" : ""}`}
            aria-current={activePath === "/methodology" ? "page" : undefined}
            onClick={(e) => handleClientNav(e, "/methodology", onNavigate)}
          >
            Integrity
          </a>
          <a
            href="/docs"
            className={`nav-text-link${activePath === "/docs" ? " is-active" : ""}`}
            aria-current={activePath === "/docs" ? "page" : undefined}
            onClick={(e) => handleClientNav(e, "/docs", onNavigate)}
          >
            Docs
          </a>
          <a
            href="/pitch"
            className={`nav-text-link${activePath === "/pitch" ? " is-active" : ""}`}
            aria-current={activePath === "/pitch" ? "page" : undefined}
            onClick={(e) => handleClientNav(e, "/pitch", onNavigate)}
          >
            Pitch
          </a>
          <a
            href="https://github.com/toufiqfarhan0/night-s"
            className="nav-text-link"
            target="_blank"
            rel="noreferrer"
          >
            GitHub &#8599;
          </a>
          <a
            href="/ledger"
            className="btn btn-primary btn-sm"
            aria-current={activePath === "/ledger" ? "page" : undefined}
            onClick={(e) => handleClientNav(e, "/ledger", onNavigate)}
          >
            View Ledger
          </a>
        </nav>
      </div>
    </header>
  );
}
