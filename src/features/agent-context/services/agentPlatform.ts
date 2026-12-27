import type { AgentPlatformId } from "@/features/agent-context/types/agentHandoff.types";

/**
 * Both links fill in the prompt and wait for the person to send it, and open the phone app when
 * it is installed. Neither vendor documents its link (tested by a third party, November 2026:
 * https://dev.to/davidgomezdev/how-to-open-chatgpt-claude-gemini-perplexity-and-mistral-with-a-prompt-from-a-link-tested-5db),
 * so the menu also offers the prompt as text.
 */
export const AGENT_PLATFORMS: Record<AgentPlatformId, { label: string; newChatUrl: string }> = {
  claude: { label: "Claude", newChatUrl: "https://claude.ai/new" },
  chatgpt: { label: "ChatGPT", newChatUrl: "https://chatgpt.com/" },
};
export const AGENT_PLATFORM_IDS = Object.keys(AGENT_PLATFORMS) as AgentPlatformId[];

export const DEFAULT_AGENT_PLATFORM: AgentPlatformId = "claude";
export const AGENT_PLATFORM_STORAGE_KEY = "agent-platform";

const isAgentPlatform = (value: unknown): value is AgentPlatformId =>
  AGENT_PLATFORM_IDS.some((id) => id === value);

/** The platform's new chat with this prompt filled in. */
export const agentChatUrl = (platform: AgentPlatformId, prompt: string): string =>
  `${AGENT_PLATFORMS[platform].newChatUrl}?q=${encodeURIComponent(prompt)}`;

// Second copy of a remembered choice that follows other tabs (first: colorMode.ts and
// ColorModeContext.tsx); extract the shared part at the third.
const listeners = new Set<() => void>();
/** Holds the choice for this page when storage is unavailable (private mode). */
let unsaved: AgentPlatformId | null = null;

/** Stored choice, or the default when nothing valid is stored. */
export const readAgentPlatform = (): AgentPlatformId => {
  if (unsaved) return unsaved;
  try {
    const stored = window.localStorage.getItem(AGENT_PLATFORM_STORAGE_KEY);
    return isAgentPlatform(stored) ? stored : DEFAULT_AGENT_PLATFORM;
  } catch {
    return DEFAULT_AGENT_PLATFORM;
  }
};

/** Remembers the choice and updates every button on the page. */
export const storeAgentPlatform = (platform: AgentPlatformId): void => {
  try {
    window.localStorage.setItem(AGENT_PLATFORM_STORAGE_KEY, platform);
    unsaved = null;
  } catch {
    unsaved = platform;
  }
  listeners.forEach((listener) => listener());
};

/** Calls back when the choice changes, on this page or in another tab. */
export const subscribeToAgentPlatform = (listener: () => void): (() => void) => {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
};
