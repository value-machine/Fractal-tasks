import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { QueryProvider } from "@/shared/context/QueryProvider";
import { AuthProvider } from "@/shared/context/AuthContext";
import { ColorModeProvider } from "@/shared/context/ColorModeContext";
import { Topbar } from "@/layouts/Topbar";
import { DevTasksFab } from "@/features/tasks/components/DevTasksFab/DevTasksFab";
import { QueryDevtoolsGate } from "@/components/common/QueryDevtoolsGate";
import { MainLayout } from "@/layouts/MainLayout/MainLayout";
import { PageLoadingState } from "@/components/common/PageLoadingState";
import { QueryErrorBoundary } from "@/components/common/QueryErrorBoundary";
import { useAuthCallbackHandler } from "@/features/auth/hooks/useAuthCallbackHandler";
import { reportError } from "@/features/error-reporting/services/errorReportService";
import { whenIdle } from "@/shared/utils/whenIdle";

const GoalTreeHomePage = lazy(() =>
  import("@/pages/goal-tree/GoalTreeHomePage").then((m) => ({ default: m.GoalTreeHomePage }))
);
const importGoalNodePage = () => import("@/pages/goal-tree/GoalNodePage");
const GoalNodePage = lazy(() => importGoalNodePage().then((m) => ({ default: m.GoalNodePage })));
const GoalGraphPage = lazy(() =>
  import("@/pages/goal-tree/GoalGraphPage").then((m) => ({ default: m.GoalGraphPage }))
);
const GoalExplorePage = lazy(() =>
  import("@/pages/goal-tree/GoalExplorePage").then((m) => ({ default: m.GoalExplorePage }))
);
const GoalAgentViewPage = lazy(() =>
  import("@/pages/goal-tree/GoalAgentViewPage").then((m) => ({ default: m.GoalAgentViewPage }))
);
const AgentConnectContextPage = lazy(() =>
  import("@/pages/agents/AgentConnectContextPage").then((m) => ({
    default: m.AgentConnectContextPage,
  }))
);
const MyTasksPage = lazy(() =>
  import("@/pages/goal-tree/MyTasksPage").then((m) => ({ default: m.MyTasksPage }))
);
const GoalRoleViewPage = lazy(() =>
  import("@/pages/goal-tree/GoalRoleViewPage").then((m) => ({ default: m.GoalRoleViewPage }))
);
const GoalSearchPage = lazy(() =>
  import("@/pages/goal-tree/GoalSearchPage").then((m) => ({ default: m.GoalSearchPage }))
);
const TasksPage = lazy(() =>
  import("@/pages/tasks/TasksPage").then((m) => ({ default: m.TasksPage }))
);
const LoginPage = lazy(() => import("@/pages/LoginPage").then((m) => ({ default: m.LoginPage })));
const AgentApprovalPage = lazy(() =>
  import("@/pages/AgentApprovalPage").then((m) => ({ default: m.AgentApprovalPage }))
);
const AgentTokensPage = lazy(() =>
  import("@/pages/agents/AgentTokensPage").then((m) => ({ default: m.AgentTokensPage }))
);
const AuthCallbackPage = lazy(() =>
  import("@/pages/AuthCallbackPage").then((m) => ({ default: m.AuthCallbackPage }))
);

const reportRenderError = (error: Error): void => reportError(error, "react");

function AppContent() {
  const location = useLocation();
  const isTasksRoute = location.pathname === "/tasks";
  // OAuth (PKCE) and recovery redirects land on "/" whatever page renders there.
  useAuthCallbackHandler();
  // Every list leads to a task, so its page's code is ready before the first click. A failed
  // preload stays silent here; opening a task reports it.
  useEffect(() => whenIdle(() => void importGoalNodePage().catch(() => undefined)), []);

  // Remounts when the signed-in person changes; the router and the sign-in callback above do not.
  return (
    <QueryProvider>
      {!isTasksRoute && <Topbar />}
      <div className={isTasksRoute ? undefined : "pt-toolbar"}>
        <QueryErrorBoundary onError={reportRenderError}>
          <Suspense fallback={<PageLoadingState />}>
            <Routes>
              <Route element={<MainLayout />}>
                <Route path="/" element={<GoalTreeHomePage />} />
                <Route path="/nodes/:id" element={<GoalNodePage />} />
                <Route path="/nodes/:id/graph" element={<GoalGraphPage />} />
                <Route path="/nodes/:id/explore" element={<GoalExplorePage />} />
                <Route path="/nodes/:id/agent-view" element={<GoalAgentViewPage />} />
                <Route path="/agents/context" element={<AgentConnectContextPage />} />
                <Route path="/views/:role" element={<GoalRoleViewPage />} />
                <Route path="/search" element={<GoalSearchPage />} />
                <Route path="/me" element={<MyTasksPage />} />
                <Route path="/agents" element={<AgentTokensPage />} />
              </Route>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/auth/callback" element={<AuthCallbackPage />} />
              <Route path="/oauth/consent" element={<AgentApprovalPage />} />
              <Route path="/tasks" element={<TasksPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </QueryErrorBoundary>
      </div>
      <DevTasksFab />
      <QueryDevtoolsGate />
    </QueryProvider>
  );
}

function App() {
  return (
    <ColorModeProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppContent />
        </BrowserRouter>
      </AuthProvider>
    </ColorModeProvider>
  );
}

export default App;
