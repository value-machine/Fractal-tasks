-- Point At: a step can say that it still has to be split (owner decision 2027-01-01). An empty
-- leaf_type used to mean both "nobody said who does this" and "looked at, too big for one turn".
-- Existing rows keep their meaning: false, so nobody said. The function keeps needs_split and
-- leaf_type apart; there is no check constraint, so the previous function version keeps working.
-- Additive and replay-safe; the visible_nodes view lists the new column last.

ALTER TABLE public.nodes ADD COLUMN IF NOT EXISTS needs_split boolean NOT NULL DEFAULT false;

CREATE OR REPLACE VIEW public.visible_nodes WITH (security_invoker = true) AS
SELECT id, parent_id, title, done_check, next_action, status, leaf_type, leaf_who, leaf_what,
       leaf_how, split_hypothesis, split_prediction, split_assumptions, split_at, labels,
       verification_level, overtaken_note, unclear_reason, created_by, created_at, updated_at,
       embedding, search, duration_minutes, owner_user_id, visibility, leaf_follow_up, needs_split
FROM public.nodes
WHERE visibility = 'public'
   OR owner_user_id::text = nullif(current_setting('point_at.viewer', true), '');

REVOKE ALL ON public.visible_nodes FROM anon, authenticated;
