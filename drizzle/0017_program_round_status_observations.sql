CREATE TABLE program_round_status_observations (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  program_id integer NOT NULL,
  edition text NOT NULL,
  observed_on date NOT NULL,
  status text NOT NULL,
  note text NOT NULL,
  source_url text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT program_round_status_observations_round_fk
    FOREIGN KEY (program_id, edition)
    REFERENCES program_rounds (program_id, edition),
  CONSTRAINT program_round_status_observations_status
    CHECK (status IN ('open', 'closed', 'unavailable')),
  CONSTRAINT program_round_status_observations_note
    CHECK (length(trim(note)) > 0),
  CONSTRAINT program_round_status_observations_source_url
    CHECK (
      left(source_url, 8) = 'https://'
      AND length(split_part(source_url, '/', 3)) > 0
      AND position('@' in split_part(source_url, '/', 3)) = 0
    )
);
--> statement-breakpoint
CREATE UNIQUE INDEX program_round_status_observations_identity_idx
  ON program_round_status_observations (program_id, edition, observed_on, source_url);
--> statement-breakpoint
CREATE INDEX program_round_status_observations_history_idx
  ON program_round_status_observations (program_id, edition, observed_on, id);
--> statement-breakpoint
