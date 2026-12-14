-- Migrate the legacy emotion_name/color_name columns to the names used by JPA.
ALTER TABLE emotions ADD COLUMN IF NOT EXISTS name VARCHAR(40);
ALTER TABLE emotions ADD COLUMN IF NOT EXISTS display_name VARCHAR(40);
ALTER TABLE emotions ADD COLUMN IF NOT EXISTS icon_color VARCHAR(20);

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'emotions' AND column_name = 'emotion_name'
    ) THEN
        EXECUTE 'UPDATE emotions SET name = emotion_name WHERE name IS NULL';
    END IF;
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'emotions' AND column_name = 'color_name'
    ) THEN
        EXECUTE 'UPDATE emotions SET icon_color = color_name WHERE icon_color IS NULL';
    END IF;
END $$;

UPDATE emotions
SET display_name = CASE name
    WHEN 'happy' THEN '楽しい'
    WHEN 'joy' THEN '喜び'
    WHEN 'worry' THEN '不安・心配'
    WHEN 'fear' THEN '怖い・恐怖'
    WHEN 'sad' THEN '悲しい・寂しい'
    ELSE COALESCE(name, '不明')
END
WHERE display_name IS NULL;

UPDATE emotions SET name = 'emotion-' || id WHERE name IS NULL;
UPDATE emotions SET icon_color = '#9ca3af' WHERE icon_color IS NULL;

ALTER TABLE emotions ALTER COLUMN name SET NOT NULL;
ALTER TABLE emotions ALTER COLUMN display_name SET NOT NULL;
ALTER TABLE emotions ALTER COLUMN icon_color SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_emotions_name ON emotions(name);

-- Legacy columns are no longer written by the application.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'emotions' AND column_name = 'emotion_name'
    ) THEN
        ALTER TABLE emotions ALTER COLUMN emotion_name DROP NOT NULL;
    END IF;
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'emotions' AND column_name = 'color_name'
    ) THEN
        ALTER TABLE emotions ALTER COLUMN color_name DROP NOT NULL;
    END IF;
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'emotions' AND column_name = 'sort_order'
    ) THEN
        ALTER TABLE emotions ALTER COLUMN sort_order DROP NOT NULL;
    END IF;
END $$;
