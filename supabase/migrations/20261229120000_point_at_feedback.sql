-- Point At: feedback about the app, sent and handled through the MCP server.
-- Anyone who is signed in sends it (give_feedback) and sees the answer; maintainers read all of it
-- and say what became of it (list_feedback, update_feedback).
--
-- The table is the app_feedback of *_signals_tables.sql, which may or may not be applied: this
-- file works in both cases and adds what the MCP tools need. Statuses keep their meaning there
-- (.agents/skills/loop-backlog/references/signal-adapter.md).
--
-- Access model: same as the tree (RLS on, no API-role privileges); only the point-at Edge Function
-- reads and writes, after checking who is calling. Additive and replay-safe.

CREATE TABLE IF NOT EXISTS public.app_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  app_id text NOT NULL DEFAULT 'app',
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 5000),
  page_url text CHECK (char_length(page_url) <= 2000),
  environment text NOT NULL CHECK (environment IN ('local', 'staging', 'production')),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'review', 'handled', 'completed'))
);

ALTER TABLE public.app_feedback
  ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'other'
    CHECK (kind IN ('problem', 'idea', 'other')),
  ADD COLUMN IF NOT EXISTS sent_by text CHECK (char_length(sent_by) <= 200),
  ADD COLUMN IF NOT EXISTS node_id uuid REFERENCES public.nodes (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS task text CHECK (char_length(task) <= 300),
  ADD COLUMN IF NOT EXISTS reply text CHECK (char_length(reply) <= 2000),
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_app_feedback_status_created ON public.app_feedback (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_app_feedback_user ON public.app_feedback (user_id);
CREATE INDEX IF NOT EXISTS idx_app_feedback_node ON public.app_feedback (node_id);

ALTER TABLE public.app_feedback ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.app_feedback FROM anon, authenticated;

-- Who may read and handle everyone's feedback. Set by hand in the database, never by the app.
ALTER TABLE public.contributors ADD COLUMN IF NOT EXISTS is_maintainer boolean NOT NULL DEFAULT false;
