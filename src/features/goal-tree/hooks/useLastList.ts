import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import {
  ALL_GOALS,
  lastList,
  rememberList,
  type TaskListPlace,
} from "@/features/goal-tree/services/lastList";
import { useAuthContext } from "@/shared/context/AuthContext";

/** Notes the list being shown, so the arrow on a task can lead back to it. */
export const useRememberList = (): void => {
  const { pathname, search } = useLocation();
  useEffect(() => rememberList(pathname, search), [pathname, search]);
};

/** The list to go back to from a task; "My tasks" only while someone is signed in. */
export const useLastList = (): TaskListPlace => {
  const { user } = useAuthContext();
  const last = lastList();
  return last.to === "/me" && !user ? ALL_GOALS : last;
};
