import { lazy, Suspense } from "react";
import { DemoApp } from "./demo/DemoApp";
import { isFirebaseHostEnabled } from "./integrations/firebase/mode";

const FirebaseDashboardApp = lazy(() => import("./integrations/firebase/FirebaseDashboardApp"));

export function App() {
  if (isFirebaseHostEnabled()) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-background" />}>
        <FirebaseDashboardApp />
      </Suspense>
    );
  }
  return <DemoApp />;
}

export default App;
