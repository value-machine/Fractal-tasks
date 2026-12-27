import { useState } from "react";
import { useAgentPlatform } from "@/features/agent-context/hooks/useAgentPlatform";
import { newTaskHandoffPrompt } from "@/features/agent-context/services/agentHandoffPrompt";
import type { AgentHandoffTask } from "@/features/agent-context/types/agentHandoff.types";

/** The title limits of the create_root tool (`mcpServer.ts`), so the agent is not refused later. */
const MIN_TITLE = 3;
export const MAX_TITLE = 300;

const isTask = (title: string): boolean => title.trim().length >= MIN_TITLE;

interface NewTaskHandoff {
  title: string;
  setTitle: (title: string) => void;
  visibility: AgentHandoffTask["visibility"];
  setVisibility: (visibility: AgentHandoffTask["visibility"]) => void;
  /** Long enough to be a task. */
  ready: boolean;
  prompt: string;
  /** Name of the platform that gets the text. */
  platform: string;
  /** Opens the platform with the prompt; only from a tap or key press, or browsers block it. */
  open: () => void;
}

/** A task being written down, and the prompt that asks the person's agent to add it. */
export const useNewTaskHandoff = (): NewTaskHandoff => {
  const { label, chatUrl } = useAgentPlatform();
  const [title, setTitleText] = useState("");
  const [visibility, setVisibility] = useState<AgentHandoffTask["visibility"]>("private");
  const ready = isTask(title);
  // "Public" was chosen for the task that was there: the next one starts private again.
  const setTitle = (next: string): void => {
    setTitleText(next);
    if (!isTask(next)) setVisibility("private");
  };
  const prompt = newTaskHandoffPrompt({ title, visibility });
  const open = (): void => {
    if (ready) window.open(chatUrl(prompt), "_blank", "noopener,noreferrer");
  };
  return { title, setTitle, visibility, setVisibility, ready, prompt, platform: label, open };
};
