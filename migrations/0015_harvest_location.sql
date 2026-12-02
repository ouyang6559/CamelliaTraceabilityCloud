-- Mobile harvest capture (specs/11.3): record the field GPS position on the
-- harvest and propagate it to the generated trace events (specs/05.3 location).
ALTER TABLE harvests ADD COLUMN IF NOT EXISTS location geometry(Point, 4326);
CREATE INDEX IF NOT EXISTS idx_harvests_location ON harvests USING GIST (location);
