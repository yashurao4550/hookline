-- Additive migration for persistent Hookline progression. Safe to run repeatedly.
CREATE SCHEMA IF NOT EXISTS app;

ALTER TABLE IF EXISTS app.sessions ADD COLUMN IF NOT EXISTS challenge_id text;
DO $$
BEGIN
  IF to_regclass('app.sessions') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS sessions_challenge_idx ON app.sessions (trainee_id, challenge_id) WHERE challenge_id IS NOT NULL;
  END IF;
END $$;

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

-- Existing installations may contain duplicate legacy email rows. Preserve them and only add
-- this constraint when the historical records permit it; the registration transaction also
-- takes a normalized-email advisory lock to prevent new duplicates meanwhile.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM app.trainees
    WHERE deleted = false AND btrim(email) <> ''
    GROUP BY lower(btrim(email)) HAVING count(*) > 1
  ) THEN
    CREATE UNIQUE INDEX IF NOT EXISTS trainees_email_active_uidx
      ON app.trainees (lower(btrim(email)))
      WHERE deleted = false AND btrim(email) <> '';
  END IF;
END $$;
