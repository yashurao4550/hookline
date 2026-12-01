CREATE SCHEMA IF NOT EXISTS app;

CREATE TABLE app.attempts (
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
CREATE INDEX attempts_created_at_idx ON app.attempts (created_at);
CREATE INDEX attempts_trainee_created_idx ON app.attempts (trainee_id, created_at);
CREATE INDEX attempts_scenario_idx ON app.attempts (scenario_id);

CREATE TABLE app.trainees (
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
CREATE INDEX trainees_email_idx ON app.trainees (email);

CREATE TABLE app.auth_tokens (
  token_hash text PRIMARY KEY,
  trainee_id uuid NOT NULL,
  created_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked boolean NOT NULL
);
CREATE INDEX auth_tokens_trainee_idx ON app.auth_tokens (trainee_id);

CREATE TABLE app.sessions (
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
  mode text NULL
);
CREATE INDEX sessions_trainee_idx ON app.sessions (trainee_id, created_at);
CREATE INDEX sessions_created_idx ON app.sessions (created_at);

CREATE TABLE app.answers (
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
CREATE INDEX answers_trainee_idx ON app.answers (trainee_id, created_at);
CREATE INDEX answers_session_idx ON app.answers (session_id);
CREATE INDEX answers_created_idx ON app.answers (created_at);
CREATE INDEX answers_question_idx ON app.answers (question_id);

CREATE TABLE app.questions (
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

CREATE TABLE app.settings (
  id text PRIMARY KEY,
  config jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
