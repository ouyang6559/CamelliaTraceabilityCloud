-- Mobile pest/disease report (specs/11.3): free-form field notes were captured
-- in the UI but dropped by the API because disease_records had no note column.
ALTER TABLE disease_records ADD COLUMN IF NOT EXISTS note TEXT NOT NULL DEFAULT '';
