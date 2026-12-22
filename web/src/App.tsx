import { useEffect, useState } from "react";
import Docs from "./pages/Docs";
import Landing from "./pages/Landing";
import LedgerWorkspace from "./pages/LedgerWorkspace";
import Pitch from "./pages/Pitch";

type RoutePath = "/" | "/docs" | "/ledger" | "/runs" | "/methodology" | "/pitch";

function parseRoute(pathname: string): RoutePath {
  const clean = pathname.split("?")[0]?.split("#")[0] ?? "/";
  if (clean === "/docs") return "/docs";
  if (clean === "/ledger") return "/ledger";
  if (clean === "/runs") return "/runs";
  if (clean === "/methodology") return "/methodology";
  if (clean === "/pitch") return "/pitch";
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
    const current = window.location.pathname + window.location.search;
    if (to === current) return;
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
