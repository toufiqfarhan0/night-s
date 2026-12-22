import { useEffect, useState } from "react";
import Landing from "./pages/Landing";
import LedgerWorkspace from "./pages/LedgerWorkspace";
import Pitch from "./pages/Pitch";

function currentPath(): string {
  return window.location.pathname || "/";
}

export default function App() {
  const [path, setPath] = useState(currentPath);

  useEffect(() => {
    const onPop = () => setPath(currentPath());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const navigate = (to: string) => {
    if (to === path) return;
    window.history.pushState({}, "", to);
    setPath(to);
    window.scrollTo({ top: 0 });
  };

  if (path === "/pitch") {
    return <Pitch onNavigate={navigate} />;
  }

  if (path === "/ledger" || path === "/runs" || path === "/methodology") {
    return <LedgerWorkspace activeRoute={path} onNavigate={navigate} />;
  }

  return <Landing onNavigate={navigate} />;
}
