-- Inserts 10,000 random demo posts for existing users and emotions.
-- Run once against the emotion_map database. This script does not delete existing data.
BEGIN;

WITH city_centers(prefecture, municipality, location_name, lat, lng) AS (
    VALUES
      ('北海道', '札幌市', '札幌駅周辺', 43.0618::double precision, 141.3545::double precision),
      ('宮城県', '仙台市', '仙台駅周辺', 38.2601, 140.8824),
      ('東京都', '新宿区', '新宿駅周辺', 35.6896, 139.7006),
      ('東京都', '千代田区', '東京駅周辺', 35.6812, 139.7671),
      ('神奈川県', '横浜市', '横浜駅周辺', 35.4658, 139.6223),
      ('愛知県', '名古屋市', '名古屋駅周辺', 35.1709, 136.8815),
      ('京都府', '京都市', '京都駅周辺', 34.9858, 135.7588),
      ('大阪府', '大阪市', '大阪駅周辺', 34.7025, 135.4959),
      ('兵庫県', '神戸市', '三ノ宮駅周辺', 34.6941, 135.1955),
      ('広島県', '広島市', '広島駅周辺', 34.3978, 132.4751),
      ('福岡県', '福岡市', '博多駅周辺', 33.5902, 130.4207),
      ('沖縄県', '那覇市', '県庁前駅周辺', 26.2124, 127.6809)
), eligible_users AS (
    SELECT id, row_number() OVER (ORDER BY id) AS rn
    FROM users
    WHERE deleted = false
), available_emotions AS (
    SELECT id, row_number() OVER (ORDER BY id) AS rn
    FROM emotions
), generated AS (
    SELECT n,
           (SELECT id FROM eligible_users ORDER BY rn OFFSET floor(random() * (SELECT count(*) FROM eligible_users)) LIMIT 1) AS user_id,
           (SELECT id FROM available_emotions ORDER BY rn OFFSET floor(random() * (SELECT count(*) FROM available_emotions)) LIMIT 1) AS emotion_id,
           city.*,
           (random() - 0.5) * 0.08 AS lat_offset,
           (random() - 0.5) * 0.08 AS lng_offset,
           now() - random() * interval '2 years' AS posted_at
    FROM generate_series(1, 10000) AS n
    CROSS JOIN LATERAL (
        SELECT * FROM city_centers ORDER BY random() LIMIT 1
    ) AS city
)
INSERT INTO posts (user_id, emotion_id, latitude, longitude, comment, location_name,
                   municipality, prefecture, time_period, deleted, created_at, updated_at)
SELECT user_id, emotion_id,
       lat + lat_offset, lng + lng_offset,
       'テスト投稿 ' || n,
       location_name, municipality, prefecture,
       CASE WHEN EXTRACT(HOUR FROM posted_at) BETWEEN 5 AND 10 THEN 'morning'
            WHEN EXTRACT(HOUR FROM posted_at) BETWEEN 11 AND 16 THEN 'afternoon'
            WHEN EXTRACT(HOUR FROM posted_at) BETWEEN 17 AND 20 THEN 'evening'
            ELSE 'night' END,
       false, posted_at, posted_at
FROM generated
WHERE user_id IS NOT NULL AND emotion_id IS NOT NULL;

COMMIT;
