interface TopNavProps {
  onNavigate: (to: string) => void;
}

export default function TopNav({ onNavigate }: TopNavProps) {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <a
          href="/"
          className="wordmark"
          onClick={(e) => {
            e.preventDefault();
            onNavigate("/");
          }}
        >
          Glassjaw
        </a>
        <div className="header-actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate("/pitch")}>
            Pitch Deck
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => onNavigate("/ledger")}>
            View Ledger
          </button>
        </div>
      </div>
    </header>
  );
}
