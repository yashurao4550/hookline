CREATE SCHEMA IF NOT EXISTS app;

CREATE TABLE IF NOT EXISTS app.attempts (
  id uuid PRIMARY KEY,
  trainee_id uuid NOT NULL,
  display_name text NOT NULL,
  scenario_id text NOT NULL,
  verdict text NOT NULL,
  correct boolean NOT NULL,
  score integer NOT NULL,
  indicators_total integer NOT NULL,
  indicators_found integer NOT NULL,
  missed_indicators jsonb NOT NULL,
  flagged_targets jsonb NOT NULL,
  false_flags integer NOT NULL,
  duration_ms integer NOT NULL,
  created_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS attempts_created_at_idx ON app.attempts (created_at);
CREATE INDEX IF NOT EXISTS attempts_trainee_created_idx ON app.attempts (trainee_id, created_at);
CREATE INDEX IF NOT EXISTS attempts_scenario_idx ON app.attempts (scenario_id);

CREATE TABLE IF NOT EXISTS app.trainees (
  id uuid PRIMARY KEY,
  display_name text NOT NULL,
  email text NOT NULL,
  department text NOT NULL,
  points integer NOT NULL DEFAULT 0,
  answers integer NOT NULL DEFAULT 0,
  correct integer NOT NULL DEFAULT 0,
  sessions_completed integer NOT NULL DEFAULT 0,
  hints_used integer NOT NULL DEFAULT 0,
  is_demo boolean NOT NULL DEFAULT false,
  deleted boolean NOT NULL DEFAULT false,
  last_active_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  experience text NULL,
  trained_before text NULL,
  confidence integer NULL,
  learning_style text NULL,
  password_hash text NULL,
  password_salt text NULL,
  password_iterations integer NULL
);
CREATE INDEX IF NOT EXISTS trainees_email_idx ON app.trainees (email);

-- A normalized partial unique index protects active accounts. Older deployments can contain
-- duplicate legacy records; never delete or rewrite them during deployment. Registration also
-- serializes by normalized email, so it remains safe while an operator reviews any duplicates.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM app.trainees
    WHERE deleted = false AND btrim(email) <> ''
    GROUP BY lower(btrim(email))
    HAVING count(*) > 1
  ) THEN
    CREATE UNIQUE INDEX IF NOT EXISTS trainees_email_active_uidx
      ON app.trainees (lower(btrim(email)))
      WHERE deleted = false AND btrim(email) <> '';
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS app.auth_tokens (
  token_hash text PRIMARY KEY,
  trainee_id uuid NOT NULL,
  created_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked boolean NOT NULL
);
CREATE INDEX IF NOT EXISTS auth_tokens_trainee_idx ON app.auth_tokens (trainee_id);

CREATE TABLE IF NOT EXISTS app.sessions (
  id uuid PRIMARY KEY,
  trainee_id uuid NOT NULL,
  status text NOT NULL,
  question_ids jsonb NOT NULL,
  items jsonb NOT NULL,
  hints jsonb NOT NULL,
  total integer NOT NULL,
  hint_penalty integer NOT NULL,
  answered integer NOT NULL DEFAULT 0,
  correct_count integer NOT NULL DEFAULT 0,
  score_total integer NOT NULL DEFAULT 0,
  hints_used integer NOT NULL DEFAULT 0,
  deleted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  mode text NULL,
  challenge_id text NULL
);
ALTER TABLE app.sessions ADD COLUMN IF NOT EXISTS challenge_id text;
CREATE INDEX IF NOT EXISTS sessions_trainee_idx ON app.sessions (trainee_id, created_at);
CREATE INDEX IF NOT EXISTS sessions_created_idx ON app.sessions (created_at);
CREATE INDEX IF NOT EXISTS sessions_challenge_idx ON app.sessions (trainee_id, challenge_id) WHERE challenge_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS app.answers (
  id text PRIMARY KEY,
  session_id uuid NOT NULL,
  trainee_id uuid NOT NULL,
  question_id text NOT NULL,
  item_index integer NOT NULL,
  risk text NOT NULL,
  verdict text NOT NULL,
  correct boolean NOT NULL,
  score integer NOT NULL,
  hint_used boolean NOT NULL,
  indicators_total integer NOT NULL,
  indicators_found integer NOT NULL,
  false_flags integer NOT NULL,
  flagged jsonb NOT NULL,
  results jsonb NOT NULL,
  duration_ms integer NOT NULL,
  deleted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS answers_trainee_idx ON app.answers (trainee_id, created_at);
CREATE INDEX IF NOT EXISTS answers_session_idx ON app.answers (session_id);
CREATE INDEX IF NOT EXISTS answers_created_idx ON app.answers (created_at);
CREATE INDEX IF NOT EXISTS answers_question_idx ON app.answers (question_id);

CREATE TABLE IF NOT EXISTS app.questions (
  id text PRIMARY KEY,
  title text NOT NULL,
  theme text NOT NULL,
  risk text NOT NULL,
  channel text NOT NULL,
  difficulty integer NOT NULL,
  content jsonb NOT NULL,
  active boolean NOT NULL DEFAULT true,
  built_in boolean NOT NULL DEFAULT false,
  deleted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS app.settings (
  id text PRIMARY KEY,
  config jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Progression tables are additive; existing learner/session records remain untouched.
CREATE TABLE IF NOT EXISTS app.achievements (
  id text PRIMARY KEY,
  name text NOT NULL,
  description text NOT NULL,
  icon text NOT NULL DEFAULT 'award',
  xp_reward integer NOT NULL DEFAULT 0 CHECK (xp_reward >= 0),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS app.trainee_achievements (
  trainee_id uuid NOT NULL,
  achievement_id text NOT NULL,
  unlocked_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (trainee_id, achievement_id)
);
CREATE INDEX IF NOT EXISTS trainee_achievements_trainee_idx
  ON app.trainee_achievements (trainee_id, unlocked_at DESC);

CREATE TABLE IF NOT EXISTS app.xp_transactions (
  id uuid PRIMARY KEY,
  trainee_id uuid NOT NULL,
  source_type text NOT NULL,
  source_id text NOT NULL,
  amount integer NOT NULL CHECK (amount >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (trainee_id, source_type, source_id)
);
CREATE INDEX IF NOT EXISTS xp_transactions_trainee_idx
  ON app.xp_transactions (trainee_id, created_at DESC);

CREATE TABLE IF NOT EXISTS app.learning_progress (
  trainee_id uuid NOT NULL,
  module_id text NOT NULL,
  completed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (trainee_id, module_id)
);
CREATE INDEX IF NOT EXISTS learning_progress_trainee_idx
  ON app.learning_progress (trainee_id, completed_at DESC);
