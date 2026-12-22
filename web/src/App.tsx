import { useEffect, useState } from "react";
import Docs from "./pages/Docs";
import Landing from "./pages/Landing";
import LedgerWorkspace from "./pages/LedgerWorkspace";
import Pitch from "./pages/Pitch";

type RoutePath = "/" | "/docs" | "/ledger" | "/runs" | "/methodology" | "/pitch";

function parseRoute(pathname: string): RoutePath {
  if (pathname === "/docs") return "/docs";
  if (pathname === "/ledger") return "/ledger";
  if (pathname === "/runs") return "/runs";
  if (pathname === "/methodology") return "/methodology";
  if (pathname === "/pitch") return "/pitch";
  return "/";
}

export default function App() {
  const [route, setRoute] = useState<RoutePath>(() => parseRoute(window.location.pathname));

  useEffect(() => {
    const onPopState = () => setRoute(parseRoute(window.location.pathname));
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const navigate = (to: string) => {
    if (to === window.location.pathname) return;
    window.history.pushState({}, "", to);
    setRoute(parseRoute(to));
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  if (route === "/pitch") return <Pitch onNavigate={navigate} />;
  if (route === "/docs") return <Docs onNavigate={navigate} />;
  if (route === "/ledger" || route === "/runs" || route === "/methodology") {
    return <LedgerWorkspace activeRoute={route} onNavigate={navigate} />;
  }
  return <Landing onNavigate={navigate} />;
}
