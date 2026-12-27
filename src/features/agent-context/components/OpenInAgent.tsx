import { useState } from "react";
import { Check, ChevronDown, Copy, ExternalLink } from "lucide-react";
import { Button, type ButtonProps } from "@/components/common/Button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/common/DropdownMenu";
import { useAgentPlatform } from "@/features/agent-context/hooks/useAgentPlatform";

/** Opens the person's agent platform with this prompt filled in; they send it themselves. */
export const OpenInAgentButton = ({
  prompt,
  about,
  variant,
}: {
  prompt: string;
  /** What it is about, for screen readers when a page has several of these buttons. */
  about?: string;
  variant?: ButtonProps["variant"];
}) => {
  const { label, chatUrl } = useAgentPlatform();
  return (
    <Button asChild size="sm" variant={variant}>
      <a href={chatUrl(prompt)} target="_blank" rel="noopener noreferrer">
        Open in {label}
        {about && <span className="sr-only">: {about}</span>}
        <ExternalLink aria-hidden />
      </a>
    </Button>
  );
};

/** The button plus a small menu: which platform it opens, and the prompt as text for any other. */
export const OpenInAgent = ({ prompt, about }: { prompt: string; about?: string }) => {
  const { choices } = useAgentPlatform();
  // Kept with its prompt: once the prompt changes, the clipboard no longer holds what is shown.
  const [copied, setCopied] = useState<{ prompt: string; result: string } | null>(null);
  // Second copy of copying with feedback (first: CopyableBlock); extract a hook at the third.
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied({ prompt, result: "Prompt copied" });
    } catch {
      setCopied({ prompt, result: "Could not copy the prompt" });
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-1">
      <OpenInAgentButton prompt={prompt} about={about} />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Agent options">
            <ChevronDown />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {choices.map(({ id, label, chosen, choose }) => (
            <DropdownMenuItem key={id} role="menuitemradio" aria-checked={chosen} onSelect={choose}>
              <Check aria-hidden className={chosen ? undefined : "invisible"} />
              Use {label}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => void copy()}>
            <Copy aria-hidden />
            Copy prompt
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <span role="status" className="text-sm text-muted-foreground">
        {copied?.prompt === prompt && copied.result}
      </span>
    </div>
  );
};
