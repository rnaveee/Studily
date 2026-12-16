import { useEffect, useRef, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { rememberRoom } from "../lib/next";
import FullScreenSpinner from "./FullScreenSpinner";
import OfflineRetry from "./OfflineRetry";

export default function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, guest, loading, expired, bootFailed, retry } = useAuth();
  const { pathname } = useLocation();
  const wasSignedIn = useRef(false);

  useEffect(() => {
    if (user) wasSignedIn.current = true;
    else if (!loading && !bootFailed && !wasSignedIn.current) rememberRoom(pathname);
  }, [user, loading, bootFailed, pathname]);

  if (loading) return <FullScreenSpinner />;

  if (bootFailed && !user) return <OfflineRetry onRetry={retry} />;

  if (!user && !guest) {
    return <Navigate to={expired ? "/login?expired=1" : "/login"} replace />;
  }
  return <>{children}</>;
}
