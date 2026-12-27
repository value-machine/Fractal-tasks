import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AGENT_PLATFORM_STORAGE_KEY,
  agentChatUrl,
  readAgentPlatform,
  storeAgentPlatform,
  subscribeToAgentPlatform,
} from "@/features/agent-context/services/agentPlatform";

describe("agentPlatform", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it("should encode the whole prompt when it builds a platform's link", () => {
    expect(agentChatUrl("claude", "a & b\n?c=#1")).toBe(
      "https://claude.ai/new?q=a%20%26%20b%0A%3Fc%3D%231"
    );
    expect(agentChatUrl("chatgpt", "a b")).toBe("https://chatgpt.com/?q=a%20b");
  });

  it("should fall back to Claude when nothing valid is stored", () => {
    expect(readAgentPlatform()).toBe("claude");
    window.localStorage.setItem(AGENT_PLATFORM_STORAGE_KEY, "other");
    expect(readAgentPlatform()).toBe("claude");
  });

  it("should keep the choice for this page and notify when storage is unavailable", () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const listener = vi.fn();
    const unsubscribe = subscribeToAgentPlatform(listener);

    storeAgentPlatform("chatgpt");
    expect(readAgentPlatform()).toBe("chatgpt");
    expect(listener).toHaveBeenCalledOnce();

    unsubscribe();
    setItem.mockRestore();
    storeAgentPlatform("claude");
    expect(readAgentPlatform()).toBe("claude");
    expect(listener).toHaveBeenCalledOnce();
  });
});
