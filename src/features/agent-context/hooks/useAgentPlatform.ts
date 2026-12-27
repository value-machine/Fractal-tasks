import { useSyncExternalStore } from "react";
import {
  AGENT_PLATFORM_IDS,
  AGENT_PLATFORMS,
  agentChatUrl,
  readAgentPlatform,
  storeAgentPlatform,
  subscribeToAgentPlatform,
} from "@/features/agent-context/services/agentPlatform";
import type { AgentPlatformId } from "@/features/agent-context/types/agentHandoff.types";

interface AgentPlatformState {
  /** Name of the platform the buttons open. */
  label: string;
  /** That platform's new chat with this prompt filled in. */
  chatUrl: (prompt: string) => string;
  choices: { id: AgentPlatformId; label: string; chosen: boolean; choose: () => void }[];
}

/** The person's agent platform, remembered in this browser; every button follows a change. */
export const useAgentPlatform = (): AgentPlatformState => {
  const platform = useSyncExternalStore(subscribeToAgentPlatform, readAgentPlatform);
  return {
    label: AGENT_PLATFORMS[platform].label,
    chatUrl: (prompt: string): string => agentChatUrl(platform, prompt),
    choices: AGENT_PLATFORM_IDS.map((id) => ({
      id,
      label: AGENT_PLATFORMS[id].label,
      chosen: id === platform,
      choose: () => storeAgentPlatform(id),
    })),
  };
};
