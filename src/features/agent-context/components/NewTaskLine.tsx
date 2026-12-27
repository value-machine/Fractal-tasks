import type { FormEvent } from "react";
import { Input } from "@/components/common/Input";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { OpenInAgent } from "@/features/agent-context/components/OpenInAgent";
import { MAX_TITLE, useNewTaskHandoff } from "@/features/agent-context/hooks/useNewTaskHandoff";
import type { AgentHandoffTask } from "@/features/agent-context/types/agentHandoff.types";

const VISIBILITIES: { value: AgentHandoffTask["visibility"]; label: string }[] = [
  { value: "private", label: "Private" },
  { value: "public", label: "Public" },
];

/**
 * One line to write down a new task; the person's agent adds it. The site writes nothing itself.
 * The choices show once there is something to add, and the text stays after opening, because a
 * platform may not fill in the prompt.
 */
export const NewTaskLine = () => {
  const { title, setTitle, visibility, setVisibility, ready, prompt, platform, open } =
    useNewTaskHandoff();

  const openOnEnter = (event: FormEvent) => {
    event.preventDefault();
    open();
  };

  return (
    <div className="mb-5">
      <form onSubmit={openOnEnter}>
        <Input
          aria-label="Add a task"
          placeholder="Add a task"
          value={title}
          maxLength={MAX_TITLE}
          autoComplete="off"
          enterKeyHint="go"
          onChange={(event) => setTitle(event.target.value)}
        />
      </form>
      {ready && (
        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2">
          <div role="group" aria-label="Who can see this task" className="w-44">
            <SegmentedControl
              options={VISIBILITIES}
              value={visibility}
              onValueChange={setVisibility}
            />
          </div>
          <OpenInAgent prompt={prompt} about="add this task" />
        </div>
      )}
      {/* Always there, so a screen reader reads the note out when it appears. */}
      <p role="status" className="text-sm text-muted-foreground not-empty:mt-2">
        {ready && visibility === "private" && `${platform} gets this text as soon as it opens.`}
      </p>
    </div>
  );
};
