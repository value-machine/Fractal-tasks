/** Agent platforms that open with a prompt filled in and leave sending it to the person. */
export type AgentPlatformId = "claude" | "chatgpt";

/** What a hand-off prompt needs to know about a task. */
export interface AgentHandoffTask {
  id: string;
  title: string;
  visibility: "public" | "private";
}
