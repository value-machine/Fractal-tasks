import { fetchPointAtJson } from "@/shared/services/pointAtFunctionService";
import {
  EXPLORER_WINDOW_DEPTH,
  type TaskNeighbourhood,
} from "@/features/task-explorer/types/taskExplorer.types";

/** The window of the task network around one task. */
export const fetchTaskNeighbourhood = (id: string): Promise<TaskNeighbourhood> =>
  fetchPointAtJson<TaskNeighbourhood>(
    `/api/nodes/${encodeURIComponent(id)}/neighbourhood?depth=${EXPLORER_WINDOW_DEPTH}`
  );
