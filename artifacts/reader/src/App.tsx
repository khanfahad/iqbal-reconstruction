import { lazy, Suspense } from "react";
import { Switch, Route, Redirect, Router as WouterRouter, useLocation } from "wouter";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { Home } from "@/pages/Home";

const ConceptGraph = lazy(() => import("@/pages/ConceptGraph").then((m) => ({ default: m.ConceptGraph })));
const LectureReader = lazy(() => import("@/pages/LectureReader").then((m) => ({ default: m.LectureReader })));

function Router() {
  const [location] = useLocation();
  // "/lecture/3/" and "/graph/" should land on the same page as without the slash.
  if (location.length > 1 && location.endsWith("/")) {
    return <Redirect to={location.replace(/\/+$/, "") + window.location.search} replace />;
  }
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/lecture/:id" component={LectureReader} />
        <Route path="/graph" component={ConceptGraph} />
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function App() {
  return (
    <TooltipProvider>
      <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
        <Router />
      </WouterRouter>
      <Toaster />
    </TooltipProvider>
  );
}

export default App;
