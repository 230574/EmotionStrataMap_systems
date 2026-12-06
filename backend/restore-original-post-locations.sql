BEGIN;

UPDATE posts AS p
SET location_name = original.location_name,
    municipality = NULL
FROM (VALUES
    (1::bigint, '東京駅'),
    (2::bigint, '地図上の場所 (139.693, 35.690)'),
    (3::bigint, '地図上の場所 (139.632, 35.647)'),
    (4::bigint, '地図上の場所 (139.707, 35.655)'),
    (5::bigint, '地図上の場所 (139.713, 35.655)'),
    (6::bigint, '地図上の場所 (139.652, 35.651)'),
    (7::bigint, '世田谷'),
    (8::bigint, '世田谷'),
    (9::bigint, '地図上の場所 (139.710, 35.752)'),
    (10::bigint, '地図上の場所 (139.691, 35.732)'),
    (11::bigint, '地図上の場所 (139.692, 35.732)'),
    (12::bigint, '杉並区'),
    (13::bigint, '地図上の場所 (139.656, 35.712)'),
    (14::bigint, '地図上の場所 (139.656, 35.711)'),
    (15::bigint, '地図上の場所 (139.739, 35.518)')
) AS original(id, location_name)
WHERE p.id = original.id;

COMMIT;
