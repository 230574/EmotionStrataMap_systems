import { useEffect, useMemo, useRef, useState } from 'react';
import AreaAnalysisView from './map/components/AreaAnalysisView';
import MyPostEditView from './map/components/MyPostEditView';
import MyPostsView from './map/components/MyPostsView';
import PostPinSheet from './map/components/PostPinSheet';
import SearchTabView from './map/components/SearchTabView';
import {
    buildLandmarkRepresentativePoints,
    getLandmarkCandidateLayerIds,
} from './map/utils/landmarkHelpers';

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN || '';
const FALLBACK_PLACE_PHOTO_URL = 'https://images.unsplash.com/photo-1493246507139-91e8fad9978e?auto=format&fit=crop&w=900&q=80';

function getStaticImageZoom(radiusMeters) {
  if (!Number.isFinite(radiusMeters) || radiusMeters <= 0) return 15;
  if (radiusMeters >= 4000) return 12.5;
  if (radiusMeters >= 800) return 14.5;
  if (radiusMeters >= 80) return 16.2;
  return 17.5;
}

function buildPlacePhotoUrl(coords, radiusMeters) {
  if (!MAPBOX_TOKEN || !Array.isArray(coords) || coords.length < 2) {
    return FALLBACK_PLACE_PHOTO_URL;
  }
  const lng = Number(coords[0]);
  const lat = Number(coords[1]);
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
    return FALLBACK_PLACE_PHOTO_URL;
  }
  const lngText = lng.toFixed(6);
  const latText = lat.toFixed(6);
  const zoom = getStaticImageZoom(radiusMeters);
  return `https://api.mapbox.com/styles/v1/mapbox/satellite-streets-v12/static/pin-s+2563eb(${lngText},${latText})/${lngText},${latText},${zoom},0/640x360@2x?access_token=${encodeURIComponent(MAPBOX_TOKEN)}`;
}

const initialCenter = [139.6917, 35.6895];
const timelineTimePeriods = ['\u5168\u6642\u9593\u5e2f', '\u671d', '\u663c', '\u5915\u65b9', '\u591c'];

function getJstMonthKey(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(date);
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  return year && month ? `${year}-${month}` : '';
}

function getJstHour(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return Number(new Intl.DateTimeFormat('en', {
    timeZone: 'Asia/Tokyo',
    hour: '2-digit',
    hourCycle: 'h23',
  }).format(date));
}

const emotionColorMap = {
  楽しい: '#facc15',
  喜び: '#22c55e',
  '不安・心配': '#a855f7',
  '怖い・恐怖': '#ef4444',
  '悲しい・寂しい': '#3b82f6',
};
const emotionOptions = [
  { label: '楽しい', value: 'happy', color: emotionColorMap['楽しい'] },
  { label: '喜び', value: 'joy', color: emotionColorMap['喜び'] },
  { label: '不安・心配', value: 'worry', color: emotionColorMap['不安・心配'] },
  { label: '怖い・恐怖', value: 'fear', color: emotionColorMap['怖い・恐怖'] },
  { label: '悲しい・寂しい', value: 'sad', color: emotionColorMap['悲しい・寂しい'] },
];
const emotionLabelByValue = Object.fromEntries(emotionOptions.map((item) => [item.value, item.label]));
const emotionOptionByLabel = Object.fromEntries(emotionOptions.map((item) => [item.label, item]));
const areaEmotionOptions = [
  { label: '楽しい', value: 'happy', color: '#f4c95d' },
  { label: '喜び', value: 'joy', color: '#22c55e' },
  { label: '不安', value: 'worry', color: '#9f7aea' },
  { label: '怖い・恐怖', value: 'fear', color: '#fb7185' },
  { label: '悲しい', value: 'sad', color: '#60a5fa' },
];
const municipalityTypeOptions = ['市', '区', '町', '村'];
const TOKYO_23_WARDS = new Set([
  '世田谷区', '中央区', '港区', '新宿区', '文京区', '台東区', '墨田区', '江東区', '品川区', '目黒区',
  '大田区', '世田谷区', '渋谷区', '中野区', '杉並区', '豊島区', '北区', '荒川区', '板橋区', '練馬区',
  '足立区', '葛飾区', '江戸川区',
]);
const emotionPinAssetMap = {
  楽しい: '/images/emotions/happy_yellow.png',
  喜び: '/images/emotions/joy_green.png',
  '怖い・恐怖': '/images/emotions/anger_red.png',
  '不安・心配': '/images/emotions/fear_purple.png',
  '悲しい・寂しい': '/images/emotions/sad_blue.png',
  other_plusN: '/images/emotions/other_plusN.png',
  default: '/images/emotions/other_plusN.png',
};
const POST_EMOTION_META = [
  { key: 'happy', label: '楽しい', emoji: '😄', color: '#facc15', icon: emotionPinAssetMap['楽しい'] },
  { key: 'joy', label: '喜び', emoji: '😊', color: '#22c55e', icon: emotionPinAssetMap['喜び'] },
  { key: 'worry', label: '不安・心配', emoji: '😟', color: '#a855f7', icon: emotionPinAssetMap['不安・心配'] },
  { key: 'fear', label: '怖い・恐怖', emoji: '😱', color: '#ef4444', icon: emotionPinAssetMap['怖い・恐怖'] },
  { key: 'sad', label: '悲しい・寂しい', emoji: '😭', color: '#3b82f6', icon: emotionPinAssetMap['悲しい・寂しい'] },
];
const POST_EMOTION_META_BY_KEY = Object.fromEntries(POST_EMOTION_META.map((emotion) => [emotion.key, emotion]));

function toViewportPost(post) {
  const emotion = String(post.emotion || 'happy');
  const emotionMeta = POST_EMOTION_META_BY_KEY[emotion] || POST_EMOTION_META[0];
  const longitude = Number(post.longitude ?? post.lng);
  const latitude = Number(post.latitude ?? post.lat);
  const createdAt = post.created_at || post.createdAt || '';
  const locationName = post.location_name || post.locationName || '場所未設定';

  return {
    id: String(post.id),
    emotion,
    emotionId: post.emotion_id ?? post.emotionId,
    emotionLabel: emotionMeta.label,
    nickname: post.nickname || post.username || 'ユーザー',
    comment: post.comment || '',
    locationName,
    createdAt,
    municipality: post.municipality || '',
    prefecture: post.prefecture || '',
    timePeriod: post.time_period || post.timePeriod || '全時間帯',
    coords: [longitude, latitude],
    radiusMeters: 20,
    color: emotionMeta.color,
    comments: [{ emotion: emotionMeta.label, time: createdAt, text: post.comment || '' }],
  };
}

const toJstLabel = (isoText) => {
  if (!isoText) {
    return '最近';
  }

  const date = new Date(isoText);
  if (Number.isNaN(date.getTime())) {
    return '最近';
  }

  return date.toLocaleString('ja-JP', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
};

function toMyPostViewModel(post) {
  const emotion = emotionLabelByValue[post.emotion] || post.emotion || '感情未設定';
  const option = emotionOptionByLabel[emotion];
  return {
    id: post.id,
    emotion,
    emotionValue: post.emotion,
    place: post.locationName || '場所未設定',
    comment: post.comment || '',
    date: toJstLabel(post.createdAt),
    createdAt: post.createdAt,
    color: option?.color || '#64748b',
  };
}

const areaRankingByEmotion = {
  安全: [
    { area: 'A区', share: 41, count: 1284 },
    { area: 'B区', share: 37, count: 1105 },
    { area: 'C区', share: 31, count: 994 },
    { area: 'D区', share: 28, count: 880 },
    { area: 'E区', share: 22, count: 517 },
  ],
  安心: [
    { area: 'A区', share: 41, count: 1284 },
    { area: 'B区', share: 37, count: 1105 },
    { area: 'C区', share: 31, count: 994 },
    { area: 'D区', share: 28, count: 880 },
    { area: 'E区', share: 22, count: 517 },
  ],
  楽しい: [
    { area: 'C区', share: 39, count: 1027 },
    { area: 'A区', share: 35, count: 941 },
    { area: 'B区', share: 31, count: 876 },
    { area: 'D区', share: 24, count: 702 },
    { area: 'E区', share: 19, count: 493 },
  ],
  不安: [
    { area: 'E区', share: 42, count: 745 },
    { area: 'D区', share: 36, count: 633 },
    { area: 'B区', share: 28, count: 574 },
    { area: 'A区', share: 19, count: 431 },
    { area: 'C区', share: 14, count: 308 },
  ],
  悲しい: [
    { area: 'B区', share: 26, count: 502 },
    { area: 'E区', share: 23, count: 487 },
    { area: 'D区', share: 21, count: 464 },
    { area: 'A区', share: 17, count: 390 },
    { area: 'C区', share: 12, count: 281 },
  ],
};
const districtEmotionMap = {
  A区: { 安心: 41, 楽しい: 24, 不安: 12, 悲しい: 8, 怒り: 15 },
  B区: { 安心: 37, 楽しい: 26, 不安: 18, 悲しい: 10, 怒り: 9 },
  C区: { 安心: 31, 楽しい: 39, 不安: 14, 悲しい: 6, 怒り: 10 },
  D区: { 安心: 28, 楽しい: 21, 不安: 36, 悲しい: 9, 怒り: 6 },
  E区: { 安心: 22, 楽しい: 18, 不安: 42, 悲しい: 11, 怒り: 7 },
};

const regionAnalysisCatalog = {
  東京都: {
    level: '都',
    children: [
      { area: 'A市', share: 31, count: 852 },
      { area: 'B市', share: 26, count: 801 },
      { area: 'C市', share: 23, count: 774 },
      { area: 'D市', share: 19, count: 632 },
      { area: 'E市', share: 17, count: 501 },
    ],
  },
  A市: {
    level: '市',
    children: [
      { area: 'A区', share: 41, count: 1284 },
      { area: 'B区', share: 37, count: 1105 },
      { area: 'C区', share: 31, count: 994 },
      { area: 'D区', share: 28, count: 880 },
      { area: 'E区', share: 22, count: 517 },
    ],
  },
  B市: {
    level: '市',
    children: [
      { area: 'A区', share: 35, count: 1200 },
      { area: 'B区', share: 29, count: 1015 },
      { area: 'C区', share: 25, count: 890 },
      { area: 'D区', share: 21, count: 710 },
      { area: 'E区', share: 18, count: 600 },
    ],
  },
  A区: { level: '区', children: [
      { area: 'A地点', share: 42, count: 410 },
      { area: 'B地点', share: 35, count: 380 },
      { area: 'C地点', share: 28, count: 340 },
      { area: 'D地点', share: 23, count: 300 },
      { area: 'E地点', share: 19, count: 260 },
    ] },
  B区: { level: '区', children: [
      { area: 'A地点', share: 38, count: 390 },
      { area: 'B地点', share: 32, count: 360 },
      { area: 'C地点', share: 27, count: 320 },
      { area: 'D地点', share: 22, count: 280 },
      { area: 'E地点', share: 18, count: 240 },
    ] },
};

const normalizeEmotionToGroup = (label) => {
  if (label === '楽しい') return '楽しい';
  if (label === '喜び') return '喜び';
  if (label === '不安・心配') return '不安';
  if (label === '怖い・恐怖') return '怒り';
  if (label === '悲しい・寂しい') return '悲しい';
  if (label === '安心') return '安心';
  return label;
};

const emotionCommentTemplates = {
  楽しい: ['公園の雰囲気が明るくて、気分が上がりました。', '笑い声が多くて、少し元気が出ました。'],
  喜び: ['思い出の場所で、自然と笑顔がこぼれました。', '景色が心に残る、嬉しい時間でした。'],
  不安: ['暗くなってくる時間帯が少し気になりました。', '人通りが少なくて、少し不安を感じました。'],
  怒り: ['騒音や混雑が気になって、少しイライラしました。', '周辺の様子が落ち着かず、不快に感じました。'],
  悲しい: ['静かな空気が少し寂しさを感じさせました。', '景色が落ち着いて見えたので、少し憂いを感じました。'],
  安心: ['周囲が落ち着いていて、安心して歩けました。', '人が多く、安心して過ごせる場所でした。'],
};

function getCircleComments(point, fallbackEmotion = '楽しい') {
  const textList = Array.isArray(point?.comments) && point.comments.length > 0 ? point.comments : [];
  if (textList.length > 0) {
    return textList;
  }

  const emotionKey = normalizeEmotionToGroup(point?.emotion || fallbackEmotion || '楽しい');
  return (emotionCommentTemplates[emotionKey] || emotionCommentTemplates.楽しい).map((text) => ({
    emotion: emotionKey,
    text,
    time: '最近',
  }));
}

function resolveEmotionColor(label) {
  if (label === '不安') return emotionColorMap['不安・心配'];
  if (label === '怒り') return emotionColorMap['怖い・恐怖'];
  if (label === '悲しい') return emotionColorMap['悲しい・寂しい'];
  if (label === '安心') return emotionColorMap['楽しい'];
  if (label === 'other_plusN') return emotionColorMap['楽しい'];
  return emotionColorMap[label] ?? emotionColorMap['楽しい'];
}

function haversineDistanceMeters(a, b) {
  const toRadians = (value) => (value * Math.PI) / 180;
  const earthRadiusMeters = 6371000;
  const [lngA, latA] = a;
  const [lngB, latB] = b;

  const dLat = toRadians(latB - latA);
  const dLng = toRadians(lngB - lngA);
  const latARad = toRadians(latA);
  const latBRad = toRadians(latB);

  const haversine =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(latARad) * Math.cos(latBRad) * Math.sin(dLng / 2) ** 2;

  return 2 * earthRadiusMeters * Math.asin(Math.sqrt(haversine));
}

function getDominantEmotionLabel(centerPoint, points, radiusMeters) {
  const inRange = points.filter((point) => {
    if (!point?.coords || !centerPoint?.coords) return false;
    return haversineDistanceMeters(centerPoint.coords, point.coords) <= radiusMeters;
  });

  if (inRange.length === 0) {
    return normalizeEmotionToGroup(centerPoint?.emotion ?? '楽しい');
  }

  const counts = {};
  inRange.forEach((point) => {
    const key = normalizeEmotionToGroup(point.emotion || '楽しい');
    counts[key] = (counts[key] ?? 0) + 1;
  });

  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const total = sorted.reduce((sum, [, count]) => sum + count, 0);
  const [winnerLabel, winnerCount] = sorted[0];
  const secondCount = sorted[1]?.[1] ?? 0;
  const share = winnerCount / total;
  const secondShare = secondCount / total;

  const fallbackEmotion = normalizeEmotionToGroup(centerPoint?.emotion ?? '楽しい');

  if (sorted.length === 1) {
    return winnerLabel || fallbackEmotion;
  }

  if (share >= 0.6) {
    return winnerLabel;
  }

  if (share >= 0.45 && share - secondShare >= 0.2) {
    return winnerLabel;
  }

  return 'other_plusN';
}

function getDominantEmotionColor(centerPoint, points, radiusMeters) {
  const dominantLabel = getDominantEmotionLabel(centerPoint, points, radiusMeters);
  if (dominantLabel === 'other_plusN') {
    return resolveEmotionColor(normalizeEmotionToGroup(centerPoint?.emotion ?? '楽しい'));
  }

  return resolveEmotionColor(dominantLabel);
}

function getRepresentativeEmotionStats(centerPoint, points, radiusMeters) {
  const inRange = points.filter((point) => (
    point?.coords
    && centerPoint?.coords
    && haversineDistanceMeters(centerPoint.coords, point.coords) <= radiusMeters
  ));
  if (inRange.length === 0) return null;

  const counts = {};
  inRange.forEach((point) => {
    const emotion = normalizeEmotionToGroup(point.emotion || '楽しい');
    counts[emotion] = (counts[emotion] || 0) + 1;
  });
  const winner = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  const count = winner[1];
  const representativeEmotion = getDominantEmotionLabel(centerPoint, inRange, radiusMeters);

  return { emotion: representativeEmotion, share: count / inRange.length };
}

function getRepresentativeEmotionOpacity(share) {
  if (share >= 0.8) return 0.34;
  if (share >= 0.6) return 0.27;
  if (share >= 0.4) return 0.2;
  return 0.16;
}

function withCircleFade(data, fade) {
  return {
    ...data,
    features: data.features.map((feature) => ({
      ...feature,
      properties: { ...feature.properties, fade },
    })),
  };
}

function blendCircleData(previousData, nextData, progress) {
  return {
    type: 'FeatureCollection',
    features: [
      ...previousData.features.map((feature) => ({
        ...feature,
        properties: { ...feature.properties, fade: 1 - progress },
      })),
      ...nextData.features.map((feature) => ({
        ...feature,
        properties: { ...feature.properties, fade: progress },
      })),
    ],
  };
}

function getEmotionAssetKey(label) {
  const normalized = normalizeEmotionToGroup(label || '楽しい');
  if (normalized === 'other_plusN') return 'other_plusN';
  if (normalized === '不安') return '不安・心配';
  if (normalized === '怒り') return '怖い・恐怖';
  if (normalized === '悲しい') return '悲しい・寂しい';
  return normalized;
}

function getInRangeEmotionLabels(centerPoint, points, radiusMeters) {
  const inRange = points.filter((point) => {
    if (!point?.coords || !centerPoint?.coords) return false;
    return haversineDistanceMeters(centerPoint.coords, point.coords) <= radiusMeters;
  });

  return [...new Set(inRange.map((point) => normalizeEmotionToGroup(point.emotion || '楽しい')))].filter(Boolean);
}

function clusterNearbyEmotionPoints(points, radiusMeters) {
  if (!Array.isArray(points) || points.length === 0) {
    return [];
  }

  const clusters = [];

  points.forEach((point) => {
    if (!point?.coords) {
      return;
    }

    const existingCluster = clusters.find((cluster) => {
      if (!cluster.center) {
        return false;
      }
      const centerDistance = haversineDistanceMeters(cluster.center, point.coords);
      return centerDistance <= Math.max(25, radiusMeters * 0.35);
    });

    if (existingCluster) {
      const previousCount = existingCluster.points.length;
      existingCluster.points.push(point);
      const nextCount = previousCount + 1;
      const totalLng = existingCluster.center[0] * previousCount + point.coords[0];
      const totalLat = existingCluster.center[1] * previousCount + point.coords[1];
      existingCluster.center = [totalLng / nextCount, totalLat / nextCount];
      return;
    }

    clusters.push({
      center: point.coords,
      points: [point],
    });
  });

  return clusters.map((cluster) => {
    const allClusterPoints = cluster.points;
    const clusterRadiusMeters = Math.max(...allClusterPoints.map((item) => item?.radiusMeters || 0), radiusMeters);
    const uniqueEmotionLabels = [...new Set(allClusterPoints.map((item) => normalizeEmotionToGroup(item.emotion || '楽しい')))].filter(Boolean);
    const dominantEmotion = getDominantEmotionLabel(
      { coords: cluster.center, emotion: allClusterPoints[0].emotion },
      allClusterPoints,
      radiusMeters
    );

    const aggregated = {
      ...allClusterPoints[0],
      coords: cluster.center,
      name: allClusterPoints[0].name,
      emotion: uniqueEmotionLabels.length > 1 && dominantEmotion === 'other_plusN' ? 'other_plusN' : dominantEmotion,
      radiusMeters: clusterRadiusMeters,
      clusterPoints: allClusterPoints,
      comments: allClusterPoints.flatMap((item) => getCircleComments(item, item.emotion || '楽しい')),
    };

    return aggregated;
  });
}

const scaleSteps = [
  { label: '5km', radius: 5000, zoom: 10.5 },
  { label: '1.5km', radius: 1500, zoom: 12.5 },
  { label: '100m', radius: 100, zoom: 15.5 },
  { label: '20m', radius: 20, zoom: 17.5 },
];

function getRadiusForScaleIndex(index) {
  const safeIndex = clampIndex(index);
  return scaleSteps[safeIndex].radius;
}

function getDisplayRadiusMeters(fallbackRadiusMeters) {
  // Every displayed circle follows the selected scale, including representative labels.
  return fallbackRadiusMeters;
}

function metersToPixelsAtZoom(meters, latitude, zoom) {
  const earthCircumferenceMeters = 40075016.686;
  const metersPerPixel = (earthCircumferenceMeters * Math.cos((latitude * Math.PI) / 180)) / (256 * Math.pow(2, zoom));
  return Math.max(6, meters / metersPerPixel);
}

function normalizeGeocodeText(value = '') {
  return value
    .toLowerCase()
    .replace(/[!！()[\]{}]/g, '')
    .replace(/[.,/\\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getFeatureMatchScore(query, feature) {
  const placeTypes = Array.isArray(feature.place_type) ? feature.place_type.join(' ') : (feature.place_type || '');
  const rawCandidates = [
    feature.text,
    feature.place_name,
    feature.address,
    feature.properties?.short_code,
    feature.properties?.category,
  ].filter(Boolean);

  const normalizedQuery = normalizeGeocodeText(query);
  const firstName = rawCandidates[0] ? rawCandidates[0].split(',')[0] : '';
  const placeNameText = rawCandidates.join(' ');
  const normalizedPlaceName = normalizeGeocodeText(placeNameText);
  const normalizedFirstName = normalizeGeocodeText(firstName);

  let score = 0;

  if (normalizedPlaceName === normalizedQuery) {
    score += 200;
  }
  if (normalizedFirstName === normalizedQuery) {
    score += 180;
  }
  if (normalizedPlaceName.includes(normalizedQuery)) {
    score += 120;
  }
  if (normalizedFirstName.includes(normalizedQuery)) {
    score += 100;
  }
  if (normalizedQuery.includes(normalizedFirstName)) {
    score += 45;
  }

  if (placeTypes.includes('poi')) {
    score += 30;
  }
  if (placeTypes.includes('address')) {
    score += 20;
  }
  if (placeTypes.includes('place')) {
    score += 10;
  }

  if (/駅|station/.test(normalizedQuery) && placeTypes.includes('poi')) {
    score += 25;
  }
  if (/市|区|町|村|city|district|town/.test(normalizedQuery) && placeTypes.includes('place')) {
    score += 20;
  }

  return score;
}

function pickBestGeocodeCandidate(query, features) {
  if (!Array.isArray(features) || features.length === 0) {
    return null;
  }

  return features.reduce((best, feature) => {
    const score = getFeatureMatchScore(query, feature);
    if (!best || score > best.score) {
      return { feature, score };
    }
    return best;
  }, null)?.feature ?? features[0];
}

async function findPlaceCoordinatesByMapboxSearch(place) {
  const trimmedPlace = place.trim();
  if (!trimmedPlace) {
    throw new Error('場所名を入力してください');
  }

  const response = await fetch(
    `https://api.mapbox.com/search/searchbox/v1/forward?q=${encodeURIComponent(trimmedPlace)}&country=jp&language=ja&limit=5&access_token=${MAPBOX_TOKEN}`
  );

  if (!response.ok) {
    throw new Error('Mapbox Search API の取得に失敗しました');
  }

  const data = await response.json();
  console.log('Mapbox Search results:', data);

  if (!data.features || data.features.length === 0) {
    throw new Error('該当する場所が見つかりませんでした');
  }

  const result = data.features[0];
  const [lng, lat] = result.geometry.coordinates;

  return {
    lng,
    lat,
    placeName: result.properties?.name || result.text || result.place_name || trimmedPlace,
  };
}

async function geocodePlace(place, accessToken) {
  const trimmedPlace = place.trim();
  if (!trimmedPlace) {
    throw new Error('場所名を入力してください');
  }

  const encodedPlace = encodeURIComponent(trimmedPlace);
  const response = await fetch(
    `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodedPlace}.json?country=jp&language=ja&limit=5&access_token=${accessToken}`
  );

  if (!response.ok) {
    throw new Error('位置の取得に失敗しました');
  }

  const data = await response.json();
  console.log('Mapbox geocoding response:', trimmedPlace, data);
  console.log(
    'Mapbox geocoding candidates:',
    (data.features || []).map((feature) => ({
      place_name: feature.place_name,
      text: feature.text,
      place_type: feature.place_type,
      coordinates: feature.geometry?.coordinates,
      relevance: feature.relevance,
      context: feature.context || [],
    }))
  );

  if (!data.features || data.features.length === 0) {
    throw new Error('該当する場所が見つかりませんでした');
  }

  const feature = pickBestGeocodeCandidate(trimmedPlace, data.features);
  console.log('Mapbox selected feature:', feature);

  const [lng, lat] = feature.geometry.coordinates;
  return { lng, lat, placeName: feature.place_name || feature.text || trimmedPlace };
}

function extractMunicipalityName(text) {
  if (!text || typeof text !== 'string') {
    return '';
  }

  const regex = /[^\s,、)]+(?:区|市|町|村)/g;
  const matches = text.match(regex) || [];
  const filtered = matches.filter((name) => name !== '東京都');
  if (filtered.length === 0) {
    return '';
  }

  // Prefer more specific area names when multiple candidates are present.
  return filtered.sort((a, b) => b.length - a.length)[0];
}

function extractPrefectureName(text) {
  if (!text || typeof text !== 'string') return '';
  return text.match(/[^\s,、)]+(?:都|道|府|県)/)?.[0] || '';
}

function normalizeMunicipalityLabel(text) {
  const raw = (text || '').trim();
  if (!raw) {
    return '';
  }

  const canonicalTokyoWard = [...TOKYO_23_WARDS].find((ward) => {
    const wardBase = ward.slice(0, -1);
    return raw.includes(ward) || raw.includes(wardBase);
  });
  if (canonicalTokyoWard) {
    return canonicalTokyoWard;
  }

  const extracted = extractMunicipalityName(raw);
  if (extracted) {
    return extracted;
  }

  if (TOKYO_23_WARDS.has(raw)) {
    return raw;
  }

  if (!/(区|市|町|村)$/.test(raw)) {
    const asWard = `${raw}区`;
    if (TOKYO_23_WARDS.has(asWard)) {
      return asWard;
    }
  }

  return raw;
}

function isAreaInSelectedRegion(areaName, selectedRegion) {
  const area = (areaName || '').trim();
  const region = (selectedRegion || '').trim();
  if (!area || !region) {
    return true;
  }

  if (area.includes(region)) {
    return true;
  }

  const regionBase = region.replace(/[都道府県]/g, '');
  const areaBase = area.replace(/[都道府県]/g, '');

  if (regionBase && (areaBase.includes(regionBase) || regionBase.includes(areaBase))) {
    return true;
  }

  if (region === '東京都') {
    if (area.includes('東京')) {
      return true;
    }
    if (TOKYO_23_WARDS.has(normalizeMunicipalityLabel(area))) {
      return true;
    }
  }

  return false;
}

function matchesMunicipalityType(areaName, municipalityType) {
  const normalizedArea = normalizeMunicipalityLabel(areaName);
  const type = (municipalityType || '').trim();
  if (!type) {
    return true;
  }

  if (/(区|市|町|村)$/.test(normalizedArea)) {
    return normalizedArea.endsWith(type);
  }

  if (type === '区' && TOKYO_23_WARDS.has(`${normalizedArea}区`)) {
    return true;
  }

  return false;
}

async function resolveLocationNameForPost(lng, lat, fallbackPlaceName) {
  const fallbackMunicipality = extractMunicipalityName(fallbackPlaceName);
  const fallbackPrefecture = extractPrefectureName(fallbackPlaceName);
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
    return { locationName: fallbackPlaceName, municipality: fallbackMunicipality, prefecture: fallbackPrefecture };
  }

  if (!MAPBOX_TOKEN) {
    return { locationName: fallbackPlaceName, municipality: fallbackMunicipality, prefecture: fallbackPrefecture };
  }

  const response = await fetch(
    `https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json?country=jp&language=ja&types=district,place,locality,neighborhood,address&access_token=${MAPBOX_TOKEN}`
  );

  if (!response.ok) {
    return { locationName: fallbackPlaceName, municipality: fallbackMunicipality, prefecture: fallbackPrefecture };
  }

  const data = await response.json();
  const features = Array.isArray(data?.features) ? data.features : [];
  let resolvedMunicipality = '';
  let resolvedPrefecture = '';

  for (const feature of features) {
    const textCandidates = [
      feature.text,
      feature.place_name,
      ...(Array.isArray(feature.context) ? feature.context.map((ctx) => ctx.text) : []),
    ].filter(Boolean);

    for (const candidate of textCandidates) {
      const municipality = extractMunicipalityName(candidate);
      if (!resolvedMunicipality && municipality) resolvedMunicipality = municipality;
      if (!resolvedPrefecture) resolvedPrefecture = extractPrefectureName(candidate);
    }
  }

  if (resolvedMunicipality) {
    const isMapCoordinateLabel = /^地図上の場所\s*[（(]/.test(fallbackPlaceName || '');
    return {
      locationName: isMapCoordinateLabel && resolvedMunicipality ? resolvedMunicipality : fallbackPlaceName,
      municipality: resolvedMunicipality || fallbackMunicipality,
      prefecture: resolvedPrefecture || fallbackPrefecture,
    };
  }

  return {
    locationName: fallbackMunicipality || fallbackPlaceName,
    municipality: fallbackMunicipality,
    prefecture: fallbackPrefecture,
  };
}

function clampIndex(index) {
  return Math.min(scaleSteps.length - 1, Math.max(0, index));
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded === 'true') {
        resolve();
        return;
      }

      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error(`Failed to load ${src}`)), {
        once: true,
      });
      return;
    }

    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.addEventListener('load', () => {
      script.dataset.loaded = 'true';
      resolve();
    });
    script.addEventListener('error', () => reject(new Error(`Failed to load ${src}`)));
    document.body.appendChild(script);
  });
}

function loadStylesheet(href) {
  const existing = document.querySelector(`link[href="${href}"]`);
  if (existing) return;

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  document.head.appendChild(link);
}

function MapPanel({ onLogout, user }) {
  const mapContainerRef = useRef(null);
  const mapCanvasRef = useRef(null);
  const mapRef = useRef(null);
  const scaleIndexRef = useRef(0);
  const searchInputRef = useRef(null);
  const wheelThrottleRef = useRef(0);
  const viewportRequestIdRef = useRef(0);
  const [scaleIndex, setScaleIndex] = useState(0);
  const [searchText, setSearchText] = useState('');
  const [searchSuggestions, setSearchSuggestions] = useState([]);
  const [status, setStatus] = useState('');
  const [statusType, setStatusType] = useState('');
  const [isPosting, setIsPosting] = useState(false);
  const [selectedEmotion, setSelectedEmotion] = useState('');
  const [selectedTimePeriod, setSelectedTimePeriod] = useState('全時間帯');
  const [timelineTimePeriod, setTimelineTimePeriod] = useState('全時間帯');
  const [timelineGranularity, setTimelineGranularity] = useState('month');
  const [timelineYear, setTimelineYear] = useState(2026);
  const [timelineMonth, setTimelineMonth] = useState(null);
  const [timelineHour, setTimelineHour] = useState(null);
  const [isTimelinePlaying, setIsTimelinePlaying] = useState(false);
  const [selectedAreaEmotion, setSelectedAreaEmotion] = useState('不安');
  const [selectedRegion, setSelectedRegion] = useState('東京都');
  const [selectedMunicipality, setSelectedMunicipality] = useState('区');
  const [analysisLevel, setAnalysisLevel] = useState('都');
  const [mypostSort, setMypostSort] = useState('新しい順');
  const [regionEmotionStats, setRegionEmotionStats] = useState(districtEmotionMap);
  const [textareaText, setTextareaText] = useState('');
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [postPlaceName, setPostPlaceName] = useState('');
  const [isMapPlaceSelectionMode, setIsMapPlaceSelectionMode] = useState(false);
  const [hidePlaceInputForSelection, setHidePlaceInputForSelection] = useState(false);
  const [representativePoints, setRepresentativePoints] = useState([]);
  const [postedEmotionPoints, setPostedEmotionPoints] = useState([]);
  const [isViewportTruncated, setIsViewportTruncated] = useState(false);
  const [postPinSheet, setPostPinSheet] = useState(null);
  const [myPosts, setMyPosts] = useState([]);
  const [myPostsLoading, setMyPostsLoading] = useState(true);
  const [myPostsError, setMyPostsError] = useState('');
  const [editingPost, setEditingPost] = useState(null);
  const [activeTab, setActiveTab] = useState('map');
  const [mapLoadError, setMapLoadError] = useState('');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [searchEmotionValues, setSearchEmotionValues] = useState(emotionOptions.map((item) => item.value));
  const [searchFromDate, setSearchFromDate] = useState('');
  const [searchToDate, setSearchToDate] = useState('');
  const [searchSortBy, setSearchSortBy] = useState('newest');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [analysisRankingRows, setAnalysisRankingRows] = useState([{ area: '読み込み中', share: 0, count: 0 }]);
  const mapPlaceSelectionModeRef = useRef(false);

  async function loadVisibleViewportPosts(map) {
    if (!map || !map.getBounds || !map.isStyleLoaded?.()) return;
    const bounds = map.getBounds();
    const requestId = ++viewportRequestIdRef.current;
    const params = new URLSearchParams({
      west: String(bounds.getWest()),
      south: String(bounds.getSouth()),
      east: String(bounds.getEast()),
      north: String(bounds.getNorth()),
    });

    try {
      const response = await fetch(`/api/posts/viewport?${params.toString()}`);
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data?.status !== 'ok') {
        throw new Error(data?.message || '表示範囲の投稿を取得できませんでした');
      }
      if (requestId !== viewportRequestIdRef.current) return;

      const posts = (Array.isArray(data.posts) ? data.posts : [])
        .map(toViewportPost)
        .filter((post) => Number.isFinite(post.coords[0]) && Number.isFinite(post.coords[1]));
      setPostedEmotionPoints(posts);
      setIsViewportTruncated(Boolean(data.truncated));
    } catch (error) {
      if (requestId !== viewportRequestIdRef.current) return;
      console.warn('Failed to load visible map posts:', error);
    }
  }

  async function loadAllMapPosts() {
    const requestId = ++viewportRequestIdRef.current;
    try {
      const response = await fetch('/api/posts');
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.message || '投稿を取得できませんでした');
      if (requestId !== viewportRequestIdRef.current) return;
      const posts = (Array.isArray(data.posts) ? data.posts : [])
        .map(toViewportPost)
        .filter((post) => Number.isFinite(post.coords[0]) && Number.isFinite(post.coords[1]));
      setPostedEmotionPoints(posts);
      setIsViewportTruncated(false);
    } catch (error) {
      if (requestId === viewportRequestIdRef.current) {
        console.warn('Failed to load all map posts:', error);
      }
    }
  }

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded?.()) return;
    if (scaleIndex === 3) {
      loadVisibleViewportPosts(map);
    } else {
      loadAllMapPosts();
    }
  }, [scaleIndex]);

  const latestObservedMonthKey = useMemo(() => {
    const observedMonthKeys = postedEmotionPoints
      .map((point) => getJstMonthKey(point.createdAt))
      .filter(Boolean)
      .sort();
    return observedMonthKeys[observedMonthKeys.length - 1] || getJstMonthKey(new Date());
  }, [postedEmotionPoints]);
  const [latestObservedYear, latestObservedMonth] = latestObservedMonthKey.split('-').map(Number);
  const currentYear = new Date().getFullYear();
  const latestTimelineYear = Math.max(2010, currentYear, latestObservedYear || currentYear);
  const selectedTimelineYear = Math.min(latestTimelineYear, Math.max(2010, timelineYear ?? latestObservedYear ?? currentYear));
  const selectedTimelineMonth = timelineMonth ?? Math.max(0, (latestObservedMonth || new Date().getMonth() + 1) - 1);
  const timelineSliderValue = timelineGranularity === 'year'
    ? selectedTimelineYear - 2010
    : timelineGranularity === 'hour' ? (timelineHour ?? (getJstHour(new Date()) ?? 0)) : selectedTimelineMonth;
  const timelineSliderMax = timelineGranularity === 'year'
    ? latestTimelineYear - 2010
    : timelineGranularity === 'hour' ? 23 : 11;
  const timelinePeriodLabel = timelineGranularity === 'year'
    ? `${selectedTimelineYear}\u5e74`
    : timelineGranularity === 'hour'
      ? `${selectedTimelineYear}\u5e74${selectedTimelineMonth + 1}\u6708${timelineHour ?? (getJstHour(new Date()) ?? 0)}\u6642`
      : `${selectedTimelineYear}\u5e74${selectedTimelineMonth + 1}\u6708`;
  const timelineVisiblePosts = useMemo(() => postedEmotionPoints.filter((point) => {
    const postMonthKey = getJstMonthKey(point.createdAt);
    const [postYear, postMonth] = postMonthKey.split('-').map(Number);
    const matchesYear = postYear === selectedTimelineYear;
    const matchesMonth = timelineGranularity === 'year' || postMonth === selectedTimelineMonth + 1;
    const matchesHour = timelineGranularity !== 'hour' || getJstHour(point.createdAt) === (timelineHour ?? (getJstHour(new Date()) ?? 0));
    const matchesPeriod = timelineTimePeriod === '全時間帯'
      || (point.timePeriod || '全時間帯') === timelineTimePeriod;
    return matchesYear && matchesMonth && matchesHour && matchesPeriod;
  }), [postedEmotionPoints, selectedTimelineYear, selectedTimelineMonth, timelineGranularity, timelineHour, timelineTimePeriod]);
  const timelineRenderKey = `${timelineGranularity}:${selectedTimelineYear}:${selectedTimelineMonth}:${timelineHour ?? ''}:${timelineTimePeriod}`;

  useEffect(() => {
    if (!isTimelinePlaying || timelineSliderMax < 1) return undefined;
    const timerId = window.setInterval(() => {
      if (timelineGranularity === 'year') {
        setTimelineYear((currentYearValue) => {
          const nextYear = (currentYearValue ?? selectedTimelineYear) + 1;
          return nextYear > latestTimelineYear ? 2010 : nextYear;
        });
      } else if (timelineGranularity === 'hour') {
        setTimelineHour((currentHourValue) => ((currentHourValue ?? (getJstHour(new Date()) ?? 0)) + 1) % 24);
      } else {
        setTimelineMonth((currentMonthValue) => ((currentMonthValue ?? selectedTimelineMonth) + 1) % 12);
      }
    }, 900);
    return () => window.clearInterval(timerId);
  }, [isTimelinePlaying, timelineGranularity, timelineSliderMax, latestTimelineYear, selectedTimelineYear, selectedTimelineMonth, timelineHour]);
  const lastDynamicRepresentativeKeyRef = useRef('');

  const updateDynamicRepresentativePoints = (map) => {
    if (!map || !window.mapboxgl || !map.isStyleLoaded || !map.isStyleLoaded()) {
      return;
    }

    const effectiveScaleIndex = scaleIndexRef.current >= 2 || map.getZoom() >= 14.5
      ? Math.max(scaleIndexRef.current, map.getZoom() >= 16.5 ? 3 : 2)
      : scaleIndexRef.current;

    const styleLayers = map.getStyle()?.layers || [];

    if (effectiveScaleIndex >= 2) {
      const landmarkLayerIds = getLandmarkCandidateLayerIds(styleLayers);
      if (!landmarkLayerIds.length) {
        const emptyKey = `${effectiveScaleIndex}:landmark:empty`;
        if (lastDynamicRepresentativeKeyRef.current !== emptyKey) {
          lastDynamicRepresentativeKeyRef.current = emptyKey;
          setRepresentativePoints([]);
        }
        return;
      }

      try {
        const features = map.queryRenderedFeatures({ layers: landmarkLayerIds });
        const landmarkPoints = buildLandmarkRepresentativePoints(features, effectiveScaleIndex)
          .map((item) => ({
            ...item,
            emotion: '楽しい',
            color: '#facc15',
            isRepresentative: true,
            sourceType: 'map-label',
            scaleMode: 'landmark',
            comments: getCircleComments({ emotion: '楽しい' }, '楽しい'),
          }));

        const nextKey = landmarkPoints.length === 0
          ? `${effectiveScaleIndex}:landmark:empty`
          : `${effectiveScaleIndex}:landmark:${JSON.stringify(
              landmarkPoints.map((point) => `${point.name}:${point.coords.join(',')}:${point.radiusMeters}`)
            )}`;

        if (nextKey === lastDynamicRepresentativeKeyRef.current) {
          return;
        }

        lastDynamicRepresentativeKeyRef.current = nextKey;
        setRepresentativePoints(landmarkPoints);
      } catch (error) {
        console.warn('Dynamic landmark label extraction failed:', error);
      }
      return;
    }

    const placeClassAllowList = new Set([
      'country',
      'state',
      'province',
      'region',
      'district',
      'settlement',
      'settlement_subdivision',
      'city',
      'town',
      'village',
      'hamlet',
      'locality',
      'suburb',
      'neighbourhood',
      'quarter',
    ]);

    const candidateLayerIds = styleLayers
      .filter((layer) => {
        if (layer.type !== 'symbol') return false;
        const layerId = layer.id.toLowerCase();
        if (layerId.includes('poi') || layerId.includes('transit') || layerId.includes('road')) {
          return false;
        }
        return (
          layerId.includes('place') ||
          layerId.includes('settlement') ||
          layerId.includes('state') ||
          layerId.includes('country') ||
          layerId.includes('admin')
        );
      })
      .map((layer) => layer.id)
      .filter((layerId) => layerId.toLowerCase().includes('label'));

    if (!candidateLayerIds.length) {
      return;
    }

    try {
      const features = map.queryRenderedFeatures({ layers: candidateLayerIds });
      const dynamicPoints = features
        .map((feature) => {
          const featureClass = `${feature.properties?.class || feature.properties?.type || ''}`.toLowerCase();
          const layerId = `${feature.layer?.id || ''}`.toLowerCase();

          if (featureClass && !placeClassAllowList.has(featureClass)) {
            return null;
          }

          const label = feature.properties?.name || feature.properties?.['name_en'] || '';
          const coordinates = feature.geometry?.coordinates;
          if (!label || !Array.isArray(coordinates)) {
            return null;
          }

          const isSubdivisionLayer =
            layerId.includes('subdivision') ||
            layerId.includes('neighbourhood') ||
            layerId.includes('locality') ||
            layerId.includes('place-town') ||
            layerId.includes('place-village');

          const isMajorLayer =
            layerId.includes('settlement-major') ||
            layerId.includes('place-city') ||
            layerId.includes('admin') ||
            layerId.includes('state') ||
            layerId.includes('country');

          const isMajorAreaLabel =
            !isSubdivisionLayer &&
            (isMajorLayer ||
              ['country', 'state', 'province', 'region', 'district', 'city'].includes(featureClass) ||
              /(都|道|府|県|区|市|町|村)$/.test(label));

          const lng = Array.isArray(coordinates[0]) ? coordinates[0][0] : coordinates[0];
          const lat = Array.isArray(coordinates[0]) ? coordinates[0][1] : coordinates[1];

          if (typeof lng !== 'number' || typeof lat !== 'number' || Number.isNaN(lng) || Number.isNaN(lat)) {
            return null;
          }

          return {
            id: `${label}-${feature.layer?.id || 'dynamic'}`,
            name: label,
            emotion: '楽しい',
            color: '#facc15',
            coords: [lng, lat],
            radiusMeters: isMajorAreaLabel ? 2000 : 1000,
            isRepresentative: true,
            sourceType: 'map-label',
            scaleMode: 'region',
            comments: getCircleComments({ emotion: '楽しい' }, '楽しい'),
          };
        })
        .filter(Boolean)
        .slice(0, 120);

      if (dynamicPoints.length === 0) {
        return;
      }

      const nextKey = `${effectiveScaleIndex}:region:${JSON.stringify(
        dynamicPoints.map((point) => `${point.name}:${point.coords.join(',')}`)
      )}`;

      if (nextKey === lastDynamicRepresentativeKeyRef.current) {
        return;
      }

      lastDynamicRepresentativeKeyRef.current = nextKey;
      setRepresentativePoints(dynamicPoints);
    } catch (error) {
      console.warn('Dynamic region label extraction failed:', error);
    }
  };

  useEffect(() => {
    let isCancelled = false;

    async function loadMunicipalityCenters() {
      try {
        const response = await fetch('/data/region-areas.json');
        if (!response.ok) {
          return;
        }

        const data = await response.json();
        if (isCancelled) {
          return;
        }

        const samplePoints = (Array.isArray(data) ? data : []).map((item, index) => ({
          id: `${item.name || 'municipality'}-${index}`,
          name: item.name,
          emotion: '楽しい',
          color: '#facc15',
          coords: [Number(item.lng), Number(item.lat)],
          radiusMeters: 5000,
          isRepresentative: true,
          comments: getCircleComments({ emotion: '楽しい' }, '楽しい'),
        }));

        setRepresentativePoints(samplePoints);
      } catch (error) {
        console.warn('Failed to load municipality center data:', error);
      }
    }

    loadMunicipalityCenters();

    return () => {
      isCancelled = true;
    };
  }, []);

  useEffect(() => {
    let isCancelled = false;

    async function loadMyPosts() {
      setMyPostsLoading(true);
      setMyPostsError('');
      try {
        const response = await fetch('/api/my-posts', { credentials: 'same-origin' });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(data?.message || 'マイ投稿を読み込めませんでした');
        }
        if (!isCancelled) {
          setMyPosts((Array.isArray(data?.posts) ? data.posts : []).map(toMyPostViewModel));
        }
      } catch (error) {
        if (!isCancelled) {
          setMyPostsError(error?.message || 'マイ投稿を読み込めませんでした');
        }
      } finally {
        if (!isCancelled) setMyPostsLoading(false);
      }
    }

    loadMyPosts();
    return () => {
      isCancelled = true;
    };
  }, [user?.username]);

  const municipalityTypesForRegion = municipalityTypeOptions.filter((type) =>
    postedEmotionPoints.some((post) => {
      const area = normalizeMunicipalityLabel(post.municipality || post.name || '');
      const regionMatches = post.prefecture === selectedRegion || isAreaInSelectedRegion(area, selectedRegion);
      return regionMatches && area.endsWith(type);
    })
  );

  useEffect(() => {
    if (municipalityTypesForRegion.length === 0) {
      if (selectedMunicipality) setSelectedMunicipality('');
      return;
    }
    if (!municipalityTypesForRegion.includes(selectedMunicipality)) {
      setSelectedMunicipality(municipalityTypesForRegion[0]);
    }
  }, [municipalityTypesForRegion.join(','), selectedMunicipality]);

  useEffect(() => {
    const selectedEmotionGroup = normalizeEmotionToGroup(selectedAreaEmotion);
    if (postedEmotionPoints.length === 0) {
      setAnalysisRankingRows([{ area: 'データなし', share: 0, count: 0 }]);
      return;
    }

    const counts = new Map();
    let matchedPostCount = 0;

    postedEmotionPoints.forEach((post) => {
      const postEmotionGroup = normalizeEmotionToGroup(post.emotion || '');
      if (postEmotionGroup !== selectedEmotionGroup) {
        return;
      }

      const area = normalizeMunicipalityLabel(post.municipality || post.name || '');
      if (!area || area.startsWith('地図上の場所')) {
        return;
      }
      const postRegionMatches = post.prefecture === selectedRegion || isAreaInSelectedRegion(area, selectedRegion);
      if (!matchesMunicipalityType(area, selectedMunicipality) || !postRegionMatches) {
        return;
      }

      matchedPostCount += 1;
      counts.set(area, (counts.get(area) ?? 0) + 1);
    });

    const rows = Array.from(counts.entries())
      .map(([area, count]) => ({
        area,
        count,
        share: matchedPostCount > 0 ? Number(((count / matchedPostCount) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    setAnalysisRankingRows(rows.length > 0 ? rows : [{ area: 'データなし', share: 0, count: 0 }]);
  }, [selectedAreaEmotion, selectedMunicipality, selectedRegion, postedEmotionPoints, municipalityTypesForRegion.join(',')]);

  const buildPlaceData = (placeName, coords = null, customRadiusMeters = null) => {
    const radiusMeters = Number.isFinite(customRadiusMeters) && customRadiusMeters > 0
      ? customRadiusMeters
      : getRadiusForScaleIndex(scaleIndexRef.current);
    const nearbyPosts = coords
      ? postedEmotionPoints.filter((post) =>
          post?.coords && haversineDistanceMeters(coords, post.coords) <= radiusMeters
        )
      : [];
    const emotions = emotionOptions.map((option) => ({
      label: option.label,
      color: option.color,
      value: nearbyPosts.filter((post) => {
        const label = emotionLabelByValue[post.emotion] || post.emotion || '';
        return normalizeEmotionToGroup(label) === normalizeEmotionToGroup(option.label);
      }).length,
    }));
    const comments = nearbyPosts
      .flatMap((post) => (Array.isArray(post.comments) ? post.comments : []).map((comment) => ({
      emotion: comment.emotion || emotionLabelByValue[post.emotion] || post.emotion || '感情未設定',
        time: comment.time || '日時不明',
        text: comment.text || '',
      })))
      .filter((comment) => comment.text)
      .slice(0, 30);

    return {
      name: placeName,
      coords,
      postCount: nearbyPosts.length,
      photo: buildPlacePhotoUrl(coords, radiusMeters),
      emotions,
      comments,
    };
  };

  useEffect(() => {
    scaleIndexRef.current = scaleIndex;
  }, [scaleIndex]);

  useEffect(() => {
    mapPlaceSelectionModeRef.current = isMapPlaceSelectionMode;
  }, [isMapPlaceSelectionMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !window.mapboxgl) {
      return;
    }

    let circleClickHandler = null;
    let circleMouseEnterHandler = null;
    let circleMouseLeaveHandler = null;
    let representativeCircleClickHandler = null;
    let representativeCircleMouseEnterHandler = null;
    let representativeCircleMouseLeaveHandler = null;

    const refreshCircleLayer = () => {
      if (!map.isStyleLoaded || !map.isStyleLoaded()) {
        return;
      }

      if (map.__emotionTimelineAnimationFrame) {
        window.cancelAnimationFrame(map.__emotionTimelineAnimationFrame);
        delete map.__emotionTimelineAnimationFrame;
      }
      const previousRepresentativeData = map.__emotionCurrentRepresentativeData;
      const previousPostedData = map.__emotionCurrentPostedData;
      const shouldCrossfadeTimeline = map.__emotionTimelineRenderKey != null
        && map.__emotionTimelineRenderKey !== timelineRenderKey;

      const currentZoom = map.getZoom();
      const centerLat = map.getCenter().lat;
      const targetRadiusMeters = getRadiusForScaleIndex(scaleIndexRef.current);

      if (map.__emotionPinMarkers) {
        map.__emotionPinMarkers.forEach((marker) => {
          const element = marker.getElement();
          element.style.transition = 'opacity 350ms ease';
          element.style.opacity = '0';
          element.style.pointerEvents = 'none';
        });
        const outgoingMarkers = map.__emotionPinMarkers;
        window.setTimeout(() => outgoingMarkers.forEach((marker) => marker.remove()), 350);
        delete map.__emotionPinMarkers;
      }

      if (circleClickHandler && map.getLayer('posted-emotion-layer')) {
        map.off('click', 'posted-emotion-layer', circleClickHandler);
        map.off('mouseenter', 'posted-emotion-layer', circleMouseEnterHandler);
        map.off('mouseleave', 'posted-emotion-layer', circleMouseLeaveHandler);
        circleClickHandler = null;
      }
      if (representativeCircleClickHandler && map.getLayer('representative-emotion-layer')) {
        map.off('click', 'representative-emotion-layer', representativeCircleClickHandler);
        map.off('mouseenter', 'representative-emotion-layer', representativeCircleMouseEnterHandler);
        map.off('mouseleave', 'representative-emotion-layer', representativeCircleMouseLeaveHandler);
        representativeCircleClickHandler = null;
      }
      const isTwentyMeterScale = scaleIndexRef.current === 3;
      const legacyLayerIds = ['posted-emotion-layer', 'representative-emotion-layer'];
      legacyLayerIds.forEach((layerId) => {
        if (map.getLayer(layerId)) {
          map.setLayoutProperty(layerId, 'visibility', isTwentyMeterScale ? 'none' : 'visible');
        }
      });
      if (map.__emotion20mPinMarkers) {
        map.__emotion20mPinMarkers.forEach((marker) => marker.remove());
        delete map.__emotion20mPinMarkers;
      }
      if (map.__emotion20mCleanup) {
        map.__emotion20mCleanup();
        delete map.__emotion20mCleanup;
      }

      if (isTwentyMeterScale) {
        const clusterSourceId = 'post-pin-cluster-source';
        const toSheetPost = (properties = {}) => ({
          id: properties.id,
          emotion: properties.emotion,
          nickname: properties.nickname,
          comment: properties.comment,
          locationName: properties.location_name,
          createdAt: properties.created_at,
        });
        const emotionPropertyKeys = POST_EMOTION_META.map((emotion) => `emotion_${emotion.key}`);
        const clusterProperties = Object.fromEntries(POST_EMOTION_META.map((emotion) => [
          `emotion_${emotion.key}`,
          ['+', ['case', ['==', ['get', 'emotion'], emotion.key], 1, 0]],
        ]));
        const geoJson = {
          type: 'FeatureCollection',
          features: postedEmotionPoints.map((post) => ({
            type: 'Feature',
            id: post.id,
            geometry: { type: 'Point', coordinates: post.coords },
            properties: {
              id: post.id,
              emotion: post.emotion,
              emotion_id: post.emotionId,
              nickname: post.nickname,
              comment: post.comment,
              location_name: post.locationName,
              created_at: post.createdAt,
            },
          })),
        };

        let source = map.getSource(clusterSourceId);
        if (!source) {
          map.addSource(clusterSourceId, {
            type: 'geojson',
            data: geoJson,
            cluster: true,
            clusterRadius: 40,
            clusterMaxZoom: 19,
            clusterProperties,
          });
          source = map.getSource(clusterSourceId);
        } else {
          source.setData(geoJson);
        }

        const drawClusterMarkers = () => {
          if (!map.isStyleLoaded?.() || !map.getSource(clusterSourceId)) return;
          map.__emotion20mPinMarkers?.forEach((marker) => marker.remove());
          const features = map.querySourceFeatures(clusterSourceId);
          const bounds = map.getBounds();
          const uniqueFeatures = new Map();
          features.forEach((feature) => {
            const coordinates = feature.geometry?.coordinates;
            if (!coordinates || !bounds.contains(coordinates)) return;
            const key = feature.properties?.cluster
              ? `cluster-${feature.properties.cluster_id}`
              : `post-${feature.properties?.id}`;
            if (!uniqueFeatures.has(key)) uniqueFeatures.set(key, feature);
          });

          const markers = [...uniqueFeatures.values()].map((feature) => {
            const coordinates = feature.geometry.coordinates;
            const properties = feature.properties || {};
            const isCluster = Boolean(properties.cluster);
            const markerElement = document.createElement('button');
            markerElement.type = 'button';
            markerElement.className = isCluster ? 'post-pin-cluster-marker' : 'post-pin-single-marker';
            markerElement.setAttribute('aria-label', isCluster
              ? `${Number(properties.point_count) || 0}件の投稿を表示`
              : `${POST_EMOTION_META_BY_KEY[properties.emotion]?.label || '感情'}の投稿詳細を表示`);

            if (isCluster) {
              const total = Number(properties.point_count) || 0;
              const segments = POST_EMOTION_META.map((emotion) => {
                const count = Number(properties[`emotion_${emotion.key}`]) || 0;
                return { ...emotion, count, share: total ? count / total : 0 };
              }).filter((emotion) => emotion.count > 0);
              let cursor = 0;
              const gradient = segments.map((segment) => {
                const start = cursor;
                cursor += segment.share * 100;
                return `${segment.color} ${start}% ${cursor}%`;
              }).join(', ');
              markerElement.style.setProperty('--cluster-ring', `conic-gradient(${gradient || '#cbd5e1 0% 100%'})`);
              const core = document.createElement('span');
              core.className = 'post-pin-cluster-core';
              core.textContent = String(total);
              markerElement.appendChild(core);
              markerElement.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                setSelectedPlace(null);
                const clusterId = Number(properties.cluster_id);
                const countByEmotion = Object.fromEntries(emotionPropertyKeys.map((key) => [
                  key.replace('emotion_', ''), Number(properties[key]) || 0,
                ]));
                source.getClusterLeaves(clusterId, Math.min(total, 20), 0, (error, leaves) => {
                  if (error) {
                    console.warn('Could not load cluster posts:', error);
                    return;
                  }
                  setPostPinSheet({
                    key: `cluster-${clusterId}`,
                    isCluster: true,
                    total,
                    posts: (leaves || []).map((leaf) => toSheetPost(leaf.properties)),
                    emotionCounts: countByEmotion,
                    clusterId,
                  });
                });
              });
            } else {
              const emotionMeta = POST_EMOTION_META_BY_KEY[properties.emotion] || POST_EMOTION_META[0];
              const icon = document.createElement('img');
              icon.src = emotionMeta.icon;
              icon.alt = emotionMeta.label;
              markerElement.appendChild(icon);
              markerElement.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                setSelectedPlace(null);
                setPostPinSheet({
                  key: `post-${properties.id}`,
                  isCluster: false,
                  total: 1,
                  posts: [toSheetPost(properties)],
                  emotionCounts: { [properties.emotion]: 1 },
                });
              });
            }
            return new window.mapboxgl.Marker({ element: markerElement, anchor: 'center' })
              .setLngLat(coordinates)
              .addTo(map);
          });
          map.__emotion20mPinMarkers = markers;
        };

        const drawOnFirstIdle = () => {
          map.off('idle', drawOnFirstIdle);
          drawClusterMarkers();
        };
        map.on('idle', drawOnFirstIdle);
        map.on('moveend', drawClusterMarkers);
        map.on('zoomend', drawClusterMarkers);
        map.__emotion20mCleanup = () => {
          map.off('idle', drawOnFirstIdle);
          map.off('moveend', drawClusterMarkers);
          map.off('zoomend', drawClusterMarkers);
        };
        return;
      }

      if (map.__emotion20mCleanup) {
        map.__emotion20mCleanup();
        delete map.__emotion20mCleanup;
      }
      const isFiveKmScale = scaleIndexRef.current === 0;
      const shouldClusterAtOneKm = scaleIndexRef.current === 1;
      const shouldClusterAtCloseZoom = scaleIndexRef.current >= 2;
      const activeRepresentativePoints = representativePoints.filter((point) => (
        shouldClusterAtCloseZoom ? point.scaleMode === 'landmark' : point.scaleMode !== 'landmark'
      ));
      const anchorPoints = activeRepresentativePoints;
      const visiblePoints = isFiveKmScale
        ? anchorPoints
        : timelineVisiblePosts.filter((post) => !activeRepresentativePoints.some((representativePoint) => (
            haversineDistanceMeters(representativePoint.coords, post.coords)
              <= getDisplayRadiusMeters(targetRadiusMeters)
          )));

      const representativeCircleGeoJson = {
        type: 'FeatureCollection',
        features: activeRepresentativePoints.map((point) => {
        const pointRadiusMeters = getDisplayRadiusMeters(targetRadiusMeters);
        const stats = getRepresentativeEmotionStats(point, timelineVisiblePosts, pointRadiusMeters);
        const emotion = stats?.emotion || (point.emotion === 'other_plusN' ? '楽しい' : point.emotion || '楽しい');
        const radiusPixels = metersToPixelsAtZoom(
          pointRadiusMeters,
          centerLat,
          currentZoom
        );
          return {
            type: 'Feature',
            geometry: { type: 'Point', coordinates: point.coords },
            properties: {
              pointKey: String(point.id ?? point.name),
              name: point.name,
              emotion,
              color: resolveEmotionColor(emotion),
              intensity: stats ? getRepresentativeEmotionOpacity(stats.share) : 0.32,
              fade: 1,
              radius: Math.max(26, radiusPixels),
              radiusMeters: pointRadiusMeters,
            },
          };
        }),
      };

      const representativeSource = map.getSource('representative-emotion-source');
      const representativeDataAtStart = shouldCrossfadeTimeline && previousRepresentativeData
        ? blendCircleData(previousRepresentativeData, representativeCircleGeoJson, 0)
        : withCircleFade(representativeCircleGeoJson, 1);
      if (representativeSource) {
        representativeSource.setData(representativeDataAtStart);
      } else {
        map.addSource('representative-emotion-source', {
          type: 'geojson',
          data: representativeDataAtStart,
        });
      }
      const representativeLabelLayerId = (map.getStyle()?.layers || []).find(
        (layer) => layer.type === 'symbol' && layer.layout && layer.layout['text-field']
      )?.id;
      const representativeEmotionLayer = {
        id: 'representative-emotion-layer',
        type: 'circle',
        source: 'representative-emotion-source',
        paint: {
          'circle-radius': ['get', 'radius'],
          'circle-color': ['get', 'color'],
          'circle-opacity': ['*', ['get', 'intensity'], ['coalesce', ['get', 'fade'], 1]],
          'circle-stroke-color': ['get', 'color'],
          'circle-stroke-opacity': 0.65,
          'circle-stroke-width': 1.5,
        },
      };
      if (!map.getLayer('representative-emotion-layer')) {
        if (representativeLabelLayerId) {
          map.addLayer(representativeEmotionLayer, representativeLabelLayerId);
        } else {
          map.addLayer(representativeEmotionLayer);
        }
      }
      representativeCircleClickHandler = (event) => {
        if (mapPlaceSelectionModeRef.current) return;
        const feature = event.features?.[0];
        if (!feature) return;
        const coordinates = feature.geometry?.coordinates;
        const placeName = feature.properties?.name;
        const radiusMeters = Number(feature.properties?.radiusMeters) || undefined;
        if (!coordinates || !placeName) return;
        setSelectedPlace(buildPlaceData(placeName, coordinates, radiusMeters));
      };
      representativeCircleMouseEnterHandler = () => { map.getCanvas().style.cursor = 'pointer'; };
      representativeCircleMouseLeaveHandler = () => { map.getCanvas().style.cursor = ''; };
      map.on('click', 'representative-emotion-layer', representativeCircleClickHandler);
      map.on('mouseenter', 'representative-emotion-layer', representativeCircleMouseEnterHandler);
      map.on('mouseleave', 'representative-emotion-layer', representativeCircleMouseLeaveHandler);

      const shouldRenderBaselineCircles = true;
      const fiveKmDisplayPoints = isFiveKmScale
        ? anchorPoints.map((point) => ({
            ...point,
            clusterPoints: timelineVisiblePosts.filter((candidate) => (
              haversineDistanceMeters(point.coords, candidate.coords) <= targetRadiusMeters
            )),
            emotion: getDominantEmotionLabel(point, timelineVisiblePosts, targetRadiusMeters),
          }))
        : [];
      const aggregatedVisiblePoints = isFiveKmScale
        ? fiveKmDisplayPoints
        : shouldClusterAtOneKm || shouldClusterAtCloseZoom
          ? clusterNearbyEmotionPoints(visiblePoints, targetRadiusMeters)
          : visiblePoints;

      const circleGeoJson = {
        type: 'FeatureCollection',
        features: aggregatedVisiblePoints.filter((point) => !point.isRepresentative).map((point) => {
          const pointRadiusMeters = getDisplayRadiusMeters(targetRadiusMeters);
          const sourcePoints = isFiveKmScale
            ? timelineVisiblePosts
            : (shouldClusterAtOneKm || shouldClusterAtCloseZoom) && point.clusterPoints && point.clusterPoints.length > 1
              ? point.clusterPoints
              : [point];
          const representativeStats = point.isRepresentative
            ? getRepresentativeEmotionStats(point, timelineVisiblePosts, targetRadiusMeters)
            : null;
          const dominantColor = representativeStats
            ? resolveEmotionColor(representativeStats.emotion)
            : point.isRepresentative
              ? resolveEmotionColor(point.emotion === 'other_plusN' ? '楽しい' : point.emotion || '楽しい')
              : getDominantEmotionColor(point, sourcePoints, pointRadiusMeters);

          return {
            type: 'Feature',
            geometry: {
              type: 'Point',
              coordinates: point.coords,
            },
            properties: {
              pointKey: String(point.id ?? point.name),
              color: dominantColor,
              ...(point.isRepresentative
                ? { intensity: representativeStats ? getRepresentativeEmotionOpacity(representativeStats.share) : 0.42 }
                : {}),
              fade: 1,
              radius: Math.max(
                point.isRepresentative ? 26 : 6,
                metersToPixelsAtZoom(pointRadiusMeters, centerLat, currentZoom)
              ),
              name: point.name,
              emotion: point.emotion,
              pinIcon: emotionPinAssetMap[point.emotion] ?? emotionPinAssetMap.default,
            },
          };
        }),
      };

      if (shouldRenderBaselineCircles) {
        const postedEmotionSource = map.getSource('posted-emotion-source');
        const postedDataAtStart = shouldCrossfadeTimeline && previousPostedData
          ? blendCircleData(previousPostedData, circleGeoJson, 0)
          : withCircleFade(circleGeoJson, 1);
        if (postedEmotionSource) {
          postedEmotionSource.setData(postedDataAtStart);
        } else {
          map.addSource('posted-emotion-source', {
            type: 'geojson',
            data: postedDataAtStart,
          });
        }

        const firstLabelLayerId = (map.getStyle()?.layers || []).find(
          (layer) => layer.type === 'symbol' && layer.layout && layer.layout['text-field']
        )?.id;

        const emotionCircleLayer = {
          id: 'posted-emotion-layer',
          type: 'circle',
          source: 'posted-emotion-source',
          paint: {
            'circle-radius': ['get', 'radius'],
            'circle-color': ['get', 'color'],
            'circle-opacity': [
              'interpolate',
              ['linear'],
              ['zoom'],
              8,
              ['*', ['case', ['has', 'intensity'], ['get', 'intensity'], 0.1], ['coalesce', ['get', 'fade'], 1]],
              11,
              ['*', ['case', ['has', 'intensity'], ['get', 'intensity'], 0.14], ['coalesce', ['get', 'fade'], 1]],
              14,
              ['*', ['case', ['has', 'intensity'], ['get', 'intensity'], 0.18], ['coalesce', ['get', 'fade'], 1]],
            ],
            'circle-stroke-color': ['get', 'color'],
            'circle-stroke-opacity': 0.4,
            'circle-stroke-width': 1,
          },
        };

        if (!map.getLayer('posted-emotion-layer')) {
          if (firstLabelLayerId) {
            map.addLayer(emotionCircleLayer, firstLabelLayerId);
          } else {
            map.addLayer(emotionCircleLayer);
          }
        }

        circleClickHandler = (event) => {
          const feature = event.features?.[0];
          if (!feature) return;
          const clickedPoint = aggregatedVisiblePoints.find(
            (point) => String(point.id ?? point.name) === String(feature.properties?.pointKey)
          );
          const coordinates = feature.geometry?.coordinates || clickedPoint?.coords;
          const placeName = feature.properties?.name || clickedPoint?.name;
          if (!coordinates || !placeName) return;
          setSelectedPlace(buildPlaceData(placeName, coordinates));
        };
        circleMouseEnterHandler = () => { map.getCanvas().style.cursor = 'pointer'; };
        circleMouseLeaveHandler = () => { map.getCanvas().style.cursor = ''; };
        map.on('click', 'posted-emotion-layer', circleClickHandler);
        map.on('mouseenter', 'posted-emotion-layer', circleMouseEnterHandler);
        map.on('mouseleave', 'posted-emotion-layer', circleMouseLeaveHandler);
      }

      const postMarkerPoints = (shouldClusterAtOneKm || shouldClusterAtCloseZoom ? aggregatedVisiblePoints : visiblePoints)
        .filter((point) => !activeRepresentativePoints.some((representativePoint) => (
          haversineDistanceMeters(representativePoint.coords, point.coords)
            <= getDisplayRadiusMeters(targetRadiusMeters)
        )));
      const markerPoints = isFiveKmScale
        ? fiveKmDisplayPoints
        : [
            ...postMarkerPoints,
            ...activeRepresentativePoints.map((point) => {
              const pointRadiusMeters = getDisplayRadiusMeters(targetRadiusMeters);
              const clusterPoints = timelineVisiblePosts.filter((post) => (
                haversineDistanceMeters(point.coords, post.coords) <= pointRadiusMeters
              ));
              const stats = getRepresentativeEmotionStats(point, clusterPoints, pointRadiusMeters);
              return {
                ...point,
                isRepresentative: true,
                clusterPoints,
                emotion: stats?.emotion || point.emotion,
              };
            }),
          ];
      const markerEls = markerPoints.map((point) => {
        const pin = document.createElement('div');
        pin.className = 'emotion-pin-marker';
        pin.style.cursor = 'pointer';
        pin.style.opacity = '0';
        pin.style.transition = 'opacity 350ms ease';

        const clusterPoints = point.clusterPoints || [point];
        const markerRadiusMeters = getDisplayRadiusMeters(targetRadiusMeters);
        const clusterEmotionGroups = [...new Set(clusterPoints.map((item) => normalizeEmotionToGroup(item.emotion || '楽しい')))].filter(Boolean);
        const isPostCluster = clusterPoints.length > 1;
        const representativeEmotion = point.isRepresentative
          ? getRepresentativeEmotionStats(point, timelineVisiblePosts, markerRadiusMeters)?.emotion
          : null;
        const markerEmotion = point.isRepresentative
          ? representativeEmotion || (point.emotion === 'other_plusN' ? '楽しい' : point.emotion || '楽しい')
          : isPostCluster ? 'other_plusN' : getDominantEmotionLabel(point, clusterPoints, markerRadiusMeters);
        pin.title = `${point.name} - ${markerEmotion}${isPostCluster ? ` (${clusterPoints.length}件)` : ''}`;

        if (markerEmotion === 'other_plusN') {
          const mixedPin = document.createElement('div');
          mixedPin.className = 'emotion-pin-mixed';

          const emotionList = clusterEmotionGroups.slice(0, 4);

          const strip = document.createElement('div');
          strip.className = 'emotion-pin-mixed-strip';

          emotionList.forEach((emotionLabel) => {
            const mini = document.createElement('div');
            mini.className = 'emotion-pin-mini';

            const miniImg = document.createElement('img');
            miniImg.src = emotionPinAssetMap[getEmotionAssetKey(emotionLabel)] ?? emotionPinAssetMap.default;
            miniImg.alt = emotionLabel;
            miniImg.className = 'emotion-pin-mini-image';
            mini.appendChild(miniImg);
            strip.appendChild(mini);
          });

          const plusBadge = document.createElement('div');
          plusBadge.className = 'emotion-pin-plus';
          plusBadge.textContent = `${clusterPoints.length}`;
          mixedPin.append(strip, plusBadge);
          pin.appendChild(mixedPin);
        } else {
          const img = document.createElement('img');
          img.src = emotionPinAssetMap[getEmotionAssetKey(markerEmotion)] ?? emotionPinAssetMap.default;
          img.alt = markerEmotion;
          img.className = 'emotion-pin-image';
          pin.appendChild(img);
        }

        pin.addEventListener('click', (event) => {
          event.preventDefault();
          event.stopPropagation();
          if (!point?.coords || !point?.name) return;
          setSelectedPlace(
            buildPlaceData(
              point.name,
              point.coords,
              point.isRepresentative ? markerRadiusMeters : undefined
            )
          );
        });

        const marker = new window.mapboxgl.Marker({
          element: pin,
          anchor: 'bottom',
          offset: [0, markerEmotion === 'other_plusN' ? -14 : -10],
        })
          .setLngLat(point.coords)
          .addTo(map);

        return marker;
      });

      map.__emotionPinMarkers = markerEls;
      map.__emotionCurrentRepresentativeData = representativeCircleGeoJson;
      map.__emotionCurrentPostedData = circleGeoJson;
      map.__emotionTimelineRenderKey = timelineRenderKey;
      window.requestAnimationFrame(() => {
        markerEls.forEach((marker) => {
          marker.getElement().style.opacity = '1';
        });
      });

      if (shouldCrossfadeTimeline && previousRepresentativeData && previousPostedData) {
        const transitionStart = performance.now();
        const transitionDuration = 350;
        const animateTimelineChange = (now) => {
          const progress = Math.min(1, (now - transitionStart) / transitionDuration);
          const currentRepresentativeSource = map.getSource('representative-emotion-source');
          const currentPostedSource = map.getSource('posted-emotion-source');
          if (currentRepresentativeSource) {
            currentRepresentativeSource.setData(blendCircleData(previousRepresentativeData, representativeCircleGeoJson, progress));
          }
          if (currentPostedSource) {
            currentPostedSource.setData(blendCircleData(previousPostedData, circleGeoJson, progress));
          }
          if (progress < 1) {
            map.__emotionTimelineAnimationFrame = window.requestAnimationFrame(animateTimelineChange);
          } else {
            if (currentRepresentativeSource) currentRepresentativeSource.setData(withCircleFade(representativeCircleGeoJson, 1));
            if (currentPostedSource) currentPostedSource.setData(withCircleFade(circleGeoJson, 1));
            delete map.__emotionTimelineAnimationFrame;
          }
        };
        map.__emotionTimelineAnimationFrame = window.requestAnimationFrame(animateTimelineChange);
      }
    };

    refreshCircleLayer();
    map.on('zoomend', refreshCircleLayer);

    return () => {
      map.off('zoomend', refreshCircleLayer);
      if (map.__emotionTimelineAnimationFrame) {
        window.cancelAnimationFrame(map.__emotionTimelineAnimationFrame);
        delete map.__emotionTimelineAnimationFrame;
      }
      if (circleClickHandler && map.getLayer('posted-emotion-layer')) {
        map.off('click', 'posted-emotion-layer', circleClickHandler);
        map.off('mouseenter', 'posted-emotion-layer', circleMouseEnterHandler);
        map.off('mouseleave', 'posted-emotion-layer', circleMouseLeaveHandler);
      }
      if (map.__emotionPinMarkers) {
        map.__emotionPinMarkers.forEach((marker) => {
          const element = marker.getElement();
          element.style.transition = 'opacity 350ms ease';
          element.style.opacity = '0';
          element.style.pointerEvents = 'none';
        });
        const outgoingMarkers = map.__emotionPinMarkers;
        window.setTimeout(() => outgoingMarkers.forEach((marker) => marker.remove()), 350);
        delete map.__emotionPinMarkers;
      }
      if (map.__emotion20mPinMarkers) {
        map.__emotion20mPinMarkers.forEach((marker) => marker.remove());
        delete map.__emotion20mPinMarkers;
      }
      if (map.__emotion20mCleanup) {
        map.__emotion20mCleanup();
        delete map.__emotion20mCleanup;
      }
      if (representativeCircleClickHandler && map.getLayer('representative-emotion-layer')) {
        map.off('click', 'representative-emotion-layer', representativeCircleClickHandler);
        map.off('mouseenter', 'representative-emotion-layer', representativeCircleMouseEnterHandler);
        map.off('mouseleave', 'representative-emotion-layer', representativeCircleMouseLeaveHandler);
      }
    };
  }, [timelineVisiblePosts, representativePoints, postedEmotionPoints, scaleIndex]);

  useEffect(() => {
    let isMounted = true;

    async function initializeMap() {
      try {
        setMapLoadError('');
        loadStylesheet('https://api.mapbox.com/mapbox-gl-js/v3.1.2/mapbox-gl.css');
        await loadScript('https://api.mapbox.com/mapbox-gl-js/v3.1.2/mapbox-gl.js');
        await loadScript('https://cdn.jsdelivr.net/npm/@mapbox/mapbox-gl-language@1.0.0/index.js');

        console.log('Mapbox diagnostic:', {
          isMounted,
          hasMapContainer: !!mapCanvasRef.current,
          hasMapboxgl: !!window.mapboxgl,
          hasToken: !!MAPBOX_TOKEN,
          tokenLength: MAPBOX_TOKEN?.length ?? 0,
        });

        if (!isMounted) {
          return;
        }

        if (mapRef.current) {
          return;
        }

        if (!mapCanvasRef.current || !window.mapboxgl) {
          throw new Error('Mapbox GL を読み込めませんでした。ネットワークまたはトークン設定を確認してください。');
        }

        if (!MAPBOX_TOKEN) {
          throw new Error('Mapbox access token が未設定です。frontend/.env に VITE_MAPBOX_TOKEN を設定してください。');
        }

        window.mapboxgl.accessToken = MAPBOX_TOKEN;

        const map = new window.mapboxgl.Map({
          container: mapCanvasRef.current,
          style: 'mapbox://styles/mapbox/streets-v12',
          center: initialCenter,
          zoom: scaleSteps[0].zoom,
          minZoom: 5,
          maxZoom: 18,
          pitchWithRotate: false,
          dragRotate: false,
          touchZoomRotate: true,
        });

        map.scrollZoom.disable();
        map.doubleClickZoom.disable();
        mapRef.current = map;
        map.addControl(
          new window.mapboxgl.ScaleControl({ maxWidth: 80, unit: 'metric' }),
          'bottom-left'
        );
        requestAnimationFrame(() => {
          map.resize();
        });

        map.on('load', () => {
          map.resize();
          updateDynamicRepresentativePoints(map);
          if (scaleIndexRef.current === 3) loadVisibleViewportPosts(map);
          else loadAllMapPosts();
        });

        map.on('style.load', () => {
          updateDynamicRepresentativePoints(map);
        });

        map.on('idle', () => {
          if (map.isStyleLoaded && map.isStyleLoaded()) {
            updateDynamicRepresentativePoints(map);
          }
        });

        map.on('moveend', () => {
          if (map.isStyleLoaded && map.isStyleLoaded()) {
            updateDynamicRepresentativePoints(map);
            if (scaleIndexRef.current === 3) loadVisibleViewportPosts(map);
          }
        });

        if (window.MapboxLanguage) {
          map.addControl(new window.MapboxLanguage({ defaultLanguage: 'ja' }));
        }

        const setZoomLevel = (nextIndex, duration = 220) => {
          const safeIndex = clampIndex(nextIndex);
          scaleIndexRef.current = safeIndex;
          setScaleIndex(safeIndex);
          map.flyTo({
            zoom: scaleSteps[safeIndex].zoom,
            duration,
            essential: true,
          });
        };

        map.on('click', (event) => {
          if (!mapPlaceSelectionModeRef.current) {
            return;
          }

          const { lng, lat } = event.lngLat;
          const labelCandidates = map.queryRenderedFeatures(event.point)
            .filter((feature) => {
              const layerId = `${feature.layer?.id || ''}`.toLowerCase();
              const featureClass = `${feature.properties?.class || feature.properties?.type || ''}`.toLowerCase();
              if (!layerId.includes('label')) return false;
              if (layerId.includes('poi') || layerId.includes('road') || layerId.includes('transit')) return false;
              if (!(layerId.includes('place') || layerId.includes('settlement') || layerId.includes('admin') || layerId.includes('state'))) {
                return false;
              }
              if (featureClass && ['road', 'street', 'rail', 'poi'].includes(featureClass)) return false;
              return true;
            })
            .map((feature) => feature.properties?.name || feature.properties?.['name_ja'] || feature.properties?.['name_en'])
            .filter(Boolean);

          const placeName = labelCandidates[0] || `地図上の場所 (${lng.toFixed(3)}, ${lat.toFixed(3)})`;
          setSelectedPlace(buildPlaceData(placeName, [lng, lat]));
          setPostPlaceName('');
          setHidePlaceInputForSelection(true);
          mapPlaceSelectionModeRef.current = false;
          setIsMapPlaceSelectionMode(false);
          setIsPosting(true);
        });

        map.on('click', 'posted-emotion-layer', (event) => {
          if (mapPlaceSelectionModeRef.current) {
            return;
          }

          const feature = event.features?.[0];
          if (!feature) {
            return;
          }

          const pointName = feature.properties?.name || '感情の投稿';
          const emotionName = feature.properties?.emotion || '楽しい';
          const pointCandidates = [...representativePoints, ...postedEmotionPoints];
          const matchedPoint = pointCandidates.find((point) => {
            if (!point?.coords) return false;
            if (point.name !== pointName) return false;
            return haversineDistanceMeters(point.coords, event.lngLat.toArray()) < 30;
          }) || pointCandidates.find((point) => point.name === pointName) || {
            name: pointName,
            emotion: emotionName,
            comments: getCircleComments({ emotion: emotionName }, emotionName),
          };

          const comments = getCircleComments(matchedPoint, emotionName);
          const popupContent = `
            <div class="emotion-annotation-popup">
              <div class="emotion-annotation-title">${pointName}</div>
              <div class="emotion-annotation-label">${emotionName}</div>
              <div class="emotion-annotation-list">
                ${comments
                  .slice(0, 3)
                  .map(
                    (comment) => `
                      <div class="emotion-annotation-item">
                        <span class="emotion-annotation-badge">${comment.emotion || emotionName}</span>
                        <span class="emotion-annotation-time">${comment.time || '最近'}</span>
                        <p>${comment.text || ''}</p>
                      </div>`
                  )
                  .join('')}
              </div>
            </div>
          `;

          new window.mapboxgl.Popup({ closeButton: true, maxWidth: '240px' })
            .setLngLat(event.lngLat)
            .setHTML(popupContent)
            .addTo(map);
        });

        const mapCanvas = map.getCanvas();
        mapCanvas.addEventListener(
          'wheel',
          (event) => {
            event.preventDefault();
            const now = Date.now();
            if (now - wheelThrottleRef.current < 160) {
              return;
            }
            wheelThrottleRef.current = now;

            const direction = event.deltaY < 0 ? 1 : -1;
            const currentIndex = scaleIndexRef.current;

            if (direction > 0) {
              if (currentIndex === scaleSteps.length - 1) return;
              setZoomLevel(currentIndex + 1, 180);
              return;
            }

            if (currentIndex === 0) return;
            setZoomLevel(currentIndex - 1, 180);
          },
          { passive: false }
        );

        setZoomLevel(0, 0);
      } catch (error) {
        console.error('Mapbox initialization failed:', error);
        console.error('Mapbox error details:', error?.message, error?.stack);
        if (isMounted) {
          setMapLoadError(error?.message || '地図の初期化に失敗しました。');
        }
      }
    }

    initializeMap();

    return () => {
      isMounted = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  const changeScale = (nextIndex, duration = 220) => {
    if (!mapRef.current) return;

    const safeIndex = clampIndex(nextIndex);
    scaleIndexRef.current = safeIndex;
    setScaleIndex(safeIndex);
    mapRef.current.flyTo({
      zoom: scaleSteps[safeIndex].zoom,
      duration,
      essential: true,
    });
  };

  const handleSearch = async (event) => {
    event.preventDefault();

    if (!mapRef.current) return;
    const place = searchText.trim();

    if (!place) {
      setStatus('場所を入力してください');
      setStatusType('error');
      setSearchSuggestions([]);
      return;
    }

    try {
      setStatus('場所を検索してください…');
      setStatusType('');

      const result = await findPlaceCoordinatesByMapboxSearch(place);
      const targetIndex = scaleSteps.findIndex((step) => step.label === '100m');
      mapRef.current.flyTo({
        center: [result.lng, result.lat],
        zoom: scaleSteps[targetIndex].zoom,
        duration: 800,
        essential: true,
      });

      setScaleIndex(targetIndex);
      scaleIndexRef.current = targetIndex;
      setSelectedPlace(buildPlaceData(result.placeName, [result.lng, result.lat]));
      setStatus(`${result.placeName} を表示しました`);
      setStatusType('success');
      setSearchSuggestions([]);
    } catch (error) {
      setStatus(error.message || '検索に失敗しました');
      setStatusType('error');
      setSearchSuggestions([]);
    }
  };

  const fetchSuggestions = async (value) => {
    const trimmed = value.trim();
    if (!trimmed || trimmed.length < 1) {
      setSearchSuggestions([]);
      return;
    }

    try {
      const response = await fetch(
        `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(trimmed)}.json?country=jp&language=ja&limit=5&access_token=${MAPBOX_TOKEN}`
      );

      if (!response.ok) {
        return;
      }

      const data = await response.json();
      console.log('Mapbox search candidates:', trimmed, data.features || []);
      setSearchSuggestions(data.features || []);
    } catch (error) {
      console.error('Mapbox search failed:', error);
      setSearchSuggestions([]);
    }
  };

  const handleSearchInput = (event) => {
    const value = event.target.value;
    setSearchText(value);
    fetchSuggestions(value);

    if (!value.trim()) {
      setStatus('');
      setStatusType('');
      setSearchSuggestions([]);
    }
  };

  const selectSuggestion = async (feature) => {
    const place = feature.place_name || feature.text || searchText;
    setSearchText(place);
    setSearchSuggestions([]);

    const [lng, lat] = feature.geometry.coordinates;
    const targetIndex = scaleSteps.findIndex((step) => step.label === '100m');
    mapRef.current?.flyTo({
      center: [lng, lat],
      zoom: scaleSteps[targetIndex].zoom,
      duration: 800,
      essential: true,
    });

    setScaleIndex(targetIndex);
    scaleIndexRef.current = targetIndex;
    setSelectedPlace(buildPlaceData(place, [lng, lat]));
  };

  const openMapPlaceSelectionPost = () => {
    setHidePlaceInputForSelection(true);
    mapPlaceSelectionModeRef.current = true;
    setIsMapPlaceSelectionMode(true);
    setIsPosting(false);
    setPostPlaceName('');
    setSelectedPlace(null);
    setStatus('地図をタッチして場所を指定してください');
    setStatusType('');
  };

  const closePostModal = () => {
    mapPlaceSelectionModeRef.current = false;
    setIsPosting(false);
    setIsMapPlaceSelectionMode(false);
    setHidePlaceInputForSelection(false);
    setPostPlaceName('');
    setStatus('');
    setStatusType('');
  };

  const sortSearchResults = (items, sortBy) => {
    const copied = [...items];

    if (sortBy === 'oldest') {
      return copied.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    }

    if (sortBy === 'emotion') {
      return copied.sort((a, b) => (a.emotion || '').localeCompare(b.emotion || '', 'ja'));
    }

    return copied.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  };

  const handleToggleSearchEmotion = (value) => {
    setSearchEmotionValues((current) => (
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value]
    ));
  };

  const handleSearchSortChange = (nextSort) => {
    setSearchSortBy(nextSort);
    setSearchResults((current) => sortSearchResults(current, nextSort));
  };

  const handleClearSearchConditions = () => {
    setSearchKeyword('');
    setSearchEmotionValues(emotionOptions.map((item) => item.value));
    setSearchFromDate('');
    setSearchToDate('');
    setSearchSortBy('newest');
    setSearchError('');
    setSearchResults([]);
  };

  const handleRunSearch = async () => {
    if (searchFromDate && searchToDate && searchFromDate > searchToDate) {
      setSearchError('投稿期間の開始日は終了日以前にしてください。');
      return;
    }

    if (searchEmotionValues.length === 0) {
      setSearchError('感情カテゴリを1つ以上選択してください。');
      return;
    }

    const params = new URLSearchParams();
    if (searchKeyword.trim()) {
      params.set('keyword', searchKeyword.trim());
    }
    params.set('emotion', searchEmotionValues.join(','));
    if (searchFromDate) {
      params.set('fromDate', searchFromDate);
    }
    if (searchToDate) {
      params.set('toDate', searchToDate);
    }

    setIsSearching(true);
    setSearchError('');

    try {
      const response = await fetch(`/api/posts/search?${params.toString()}`);
      if (!response.ok) {
      throw new Error('検索に失敗しました。しばらくしてから再試行してください。');
      }

      const data = await response.json();
      const mapped = (Array.isArray(data?.posts) ? data.posts : []).map((post, index) => {
        const label = emotionLabelByValue[post.emotion] || post.emotion || '楽しい';
        const option = emotionOptionByLabel[label];
        const createdAt = post.createdAt || new Date().toISOString();

        return {
          id: post.id || `search-${index}`,
          emotion: label,
          title: post.locationName || '場所未設定',
          text: post.comment || 'コメントなし',
          date: toJstLabel(createdAt),
          createdAt,
          color: option?.color || resolveEmotionColor(label),
          lat: Number(post.lat),
          lng: Number(post.lng),
        };
      });

      setSearchResults(sortSearchResults(mapped, searchSortBy));
    } catch (error) {
      setSearchError(error?.message || '検索に失敗しました。');
    } finally {
      setIsSearching(false);
    }
  };

  const handleFocusSearchResult = (item) => {
    const lng = Number(item?.lng);
    const lat = Number(item?.lat);
    if (!Number.isFinite(lng) || !Number.isFinite(lat) || !mapRef.current) {
      return;
    }

    const targetIndex = scaleSteps.findIndex((step) => step.label === '100m');
    mapRef.current.flyTo({
      center: [lng, lat],
      zoom: scaleSteps[targetIndex].zoom,
      duration: 700,
      essential: true,
    });

    setScaleIndex(targetIndex);
    scaleIndexRef.current = targetIndex;
    setSelectedPlace(buildPlaceData(item.title, [lng, lat]));
    setActiveTab('map');
    setStatus(`${item.title}を地図へ表示しました`);
    setStatusType('success');
  };

  const handleSubmitPost = async () => {
    const typedPlaceName = postPlaceName.trim();
    const targetPlaceName = (typedPlaceName || selectedPlace?.name || '').trim();

    if (!targetPlaceName) {
      setStatus('投稿する場所名を入力してください');
      setStatusType('error');
      return;
    }

    if (!selectedEmotion) {
      setStatus('感情を選択してください');
      setStatusType('error');
      return;
    }

    const selectedEmotionData = emotionOptions.find((item) => item.value === selectedEmotion);
    if (!selectedEmotionData) {
      setStatus('選択した感情が見つかりません');
      setStatusType('error');
      return;
    }

    let resolvedPlaceName = targetPlaceName;
    let coordinates = selectedPlace?.coords || null;

    try {
      if (typedPlaceName) {
        const geocoded = await findPlaceCoordinatesByMapboxSearch(typedPlaceName);
        coordinates = [geocoded.lng, geocoded.lat];
        resolvedPlaceName = geocoded.placeName || typedPlaceName;

        if (mapRef.current) {
          const targetZoom = Math.max(mapRef.current.getZoom(), scaleSteps[2].zoom);
          if (scaleIndexRef.current < 2) {
            setScaleIndex(2);
            scaleIndexRef.current = 2;
          }
          mapRef.current.flyTo({
            center: coordinates,
            zoom: targetZoom,
            duration: 600,
            essential: true,
          });
        }
      } else if (!coordinates) {
        const geocoded = await findPlaceCoordinatesByMapboxSearch(targetPlaceName);
        coordinates = [geocoded.lng, geocoded.lat];
        resolvedPlaceName = geocoded.placeName || targetPlaceName;
      }

      if (!coordinates || coordinates.length !== 2) {
        throw new Error('その場所は地図上に存在しません。正しい場所名を入力してください');
      }
    } catch (error) {
      const message = error?.message || 'その場所は地図上に存在しません。正しい場所名を入力してください';
      setStatus(message);
      setStatusType('error');
      return;
    }

    const commentText = textareaText.trim() || `${selectedEmotionData.label}な気分でした。`;
    let locationNameForSave = resolvedPlaceName;
    let municipalityForSave = extractMunicipalityName(resolvedPlaceName);
    let prefectureForSave = extractPrefectureName(resolvedPlaceName);

    try {
      const resolvedLocation = await resolveLocationNameForPost(coordinates[0], coordinates[1], resolvedPlaceName);
      locationNameForSave = resolvedLocation.locationName || resolvedPlaceName;
      municipalityForSave = resolvedLocation.municipality || municipalityForSave;
      prefectureForSave = resolvedLocation.prefecture || prefectureForSave;
    } catch (error) {
      console.warn('Failed to normalize location name for ranking:', error);
    }

    let savedPost;

    try {
      const createResponse = await fetch('/api/posts', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          emotion: selectedEmotionData.value,
          lat: coordinates[1],
          lng: coordinates[0],
          comment: commentText,
          locationName: locationNameForSave,
          municipality: municipalityForSave,
          prefecture: prefectureForSave,
          timePeriod: selectedTimePeriod,
        }),
      });

      const createData = await createResponse.json().catch(() => ({}));

      if (!createResponse.ok || createData?.status !== 'ok' || !createData?.post) {
        throw new Error(createData?.message || '投稿の保存に失敗しました');
      }

      savedPost = createData.post;
      setMyPosts((current) => [
        toMyPostViewModel(savedPost),
        ...current.filter((item) => String(item.id) !== String(savedPost.id)),
      ]);
    } catch (error) {
      setStatus(error?.message || '投稿の保存に失敗しました');
      setStatusType('error');
      return;
    }

    const timestamp = toJstLabel(savedPost.createdAt);

    const placeNameForCard = savedPost.locationName || locationNameForSave || resolvedPlaceName;
    const postedCoordinates = [Number(savedPost.lng), Number(savedPost.lat)];
    const finalCoordinates =
      Number.isFinite(postedCoordinates[0]) && Number.isFinite(postedCoordinates[1])
        ? postedCoordinates
        : coordinates;
    const nextPlaceData = buildPlaceData(placeNameForCard, finalCoordinates);

    setSelectedPlace((current) => {
      const base = current || nextPlaceData;
      const updatedEmotions = base.emotions.map((item) =>
        item.label === selectedEmotionData.label
          ? { ...item, value: item.value + 1 }
          : item
      );

      return {
        ...base,
        coords: finalCoordinates,
        name: placeNameForCard,
        photo: nextPlaceData.photo,
        emotions: updatedEmotions,
        postCount: (base.postCount || 0) + 1,
        comments: [{ emotion: selectedEmotionData.label, time: timestamp, text: commentText }, ...base.comments].slice(0, 8),
      };
    });

    setPostedEmotionPoints((current) => [
      ...current,
      {
        id: savedPost.id || `${Date.now()}-${selectedEmotionData.label}`,
        name: placeNameForCard,
        municipality: savedPost.municipality || municipalityForSave || normalizeMunicipalityLabel(placeNameForCard),
        prefecture: savedPost.prefecture || prefectureForSave,
        createdAt: savedPost.createdAt,
        timePeriod: savedPost.timePeriod || selectedTimePeriod,
        emotion: selectedEmotionData.label,
        color: selectedEmotionData.color,
        coords: finalCoordinates,
        radiusMeters: getRadiusForScaleIndex(scaleIndexRef.current),
        size: 42 + (selectedEmotionData.label === '不安・心配' ? 10 : 0),
        comments: [{ emotion: selectedEmotionData.label, time: timestamp, text: commentText }],
      },
    ]);

    setTextareaText('');
    setSelectedEmotion('');
    setSelectedTimePeriod('全時間帯');
    setPostPlaceName('');
    setHidePlaceInputForSelection(false);
    setIsPosting(false);

    const normalizedEmotion = normalizeEmotionToGroup(selectedEmotionData.label);
    setSelectedAreaEmotion(selectedEmotionData.label);

    setRegionEmotionStats((current) => {
      const regionKey = selectedRegion || 'A区';
      const base = { ...((current[regionKey] ?? districtEmotionMap[regionKey]) ?? { 安心: 0, 楽しい: 0, 不安: 0, 悲しい: 0, 怒り: 0 }) };
      const updated = {
        ...base,
        [normalizedEmotion]: (base[normalizedEmotion] ?? 0) + 1,
      };

      const total = Object.values(updated).reduce((sum, value) => sum + value, 0) || 1;
      const normalized = Object.fromEntries(
        Object.entries(updated).map(([key, value]) => [key, Number(((value / total) * 100).toFixed(1))])
      );

      return { ...current, [regionKey]: normalized };
    });

    setStatus(`${placeNameForCard}に${selectedEmotionData.label}の投稿を追加しました`);
    setStatusType('success');
  };

  const normalizedRegionKey = (selectedRegion || '東京都').trim();

  const resolvedAnalysisLocation = (() => {
    const exact = regionAnalysisCatalog[normalizedRegionKey];
    if (exact) {
      return {
        exists: true,
        name: normalizedRegionKey,
        level: exact.level,
        items: exact.children,
        statsKey: exact.children?.[0]?.area || 'A区',
      };
    }

    const matchedKey = Object.keys(regionAnalysisCatalog).find((key) => {
      const normalizedKey = key.replace(/[県市区]/g, '').trim();
      const normalizedInput = normalizedRegionKey.replace(/[県市区]/g, '').trim();
      return normalizedKey === normalizedInput || normalizedKey.includes(normalizedInput) || normalizedInput.includes(normalizedKey);
    });

    if (matchedKey) {
      const target = regionAnalysisCatalog[matchedKey];
      return {
        exists: true,
        name: matchedKey,
        level: target.level,
        items: target.children,
        statsKey: target.children?.[0]?.area || 'A区',
      };
    }

    return {
      exists: false,
      name: '地名が存在しません',
      level: analysisLevel,
      items: [],
      statsKey: 'A区',
    };
  })();

  const regionKeyCandidates = Object.keys(districtEmotionMap);
  const matchedRegionKey =
    regionKeyCandidates.find((key) => key.toLowerCase() === normalizedRegionKey.toLowerCase()) ||
    regionKeyCandidates.find((key) => key.toLowerCase().includes(normalizedRegionKey.toLowerCase())) ||
    'A区';

  const currentRegionEmotionStats =
    regionEmotionStats[matchedRegionKey] ||
    districtEmotionMap[matchedRegionKey] ||
    districtEmotionMap.A区;

  const displayAnalysisRankingRows = analysisRankingRows;

  async function handleDeleteMyPost(post) {
    if (!window.confirm('この投稿を削除しますか？')) return;
    setMyPostsError('');
    try {
      const response = await fetch(`/api/posts/${post.id}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data?.status !== 'ok') {
        throw new Error(data?.message || '投稿を削除できませんでした');
      }
      setMyPosts((current) => current.filter((item) => String(item.id) !== String(post.id)));
    } catch (error) {
      setMyPostsError(error?.message || '投稿を削除できませんでした');
    }
  }

  async function handleSaveMyPostEdit({ emotion, comment }) {
    if (!editingPost) return;
    const response = await fetch(`/api/posts/${editingPost.id}`, {
      method: 'PUT',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ emotion, comment }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data?.status !== 'ok' || !data?.post) {
      throw new Error(data?.message || '投稿を更新できませんでした');
    }

    const updatedPost = toMyPostViewModel(data.post);
    setMyPosts((current) => current.map((item) => (
      String(item.id) === String(updatedPost.id) ? updatedPost : item
    )));
    setEditingPost(null);
    setActiveTab('myposts');
  }


  if (mapLoadError) {
    return (
      <div className="map-container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f3f4f6' }}>
        <div style={{ width: 'min(640px, calc(100% - 32px))', background: '#fff', borderRadius: '16px', boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)', padding: '28px 24px', color: '#0f172a' }}>
          <h2 style={{ margin: '0 0 12px', fontSize: '2rem' }}>EmotionStrataMap</h2>
          <p style={{ margin: '0 0 16px', fontSize: '1.1rem', color: '#334155' }}>地図を読み込めませんでした</p>
          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '14px 16px', fontFamily: 'monospace', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
            {mapLoadError}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={mapContainerRef} className="map-container">
      <div ref={mapCanvasRef} className="map-canvas" />

      <header className="topbar">
        <div className="topbar-left">
          <nav className="nav-menu" aria-label="Main navigation">
            <button
              type="button"
              className={`nav-item ${activeTab === 'map' ? 'active' : ''}`}
              onClick={() => setActiveTab('map')}
            >
              マップ
            </button>
            <button
              type="button"
              className={`nav-item ${activeTab === 'search' ? 'active' : ''}`}
              onClick={() => setActiveTab('search')}
            >
              検索
            </button>
            <button
              type="button"
              className={`nav-item ${activeTab === 'area' ? 'active' : ''}`}
              onClick={() => setActiveTab('area')}
            >
              エリア別分析
            </button>
            <button
              type="button"
              className={`nav-item ${activeTab === 'myposts' ? 'active' : ''}`}
              onClick={() => setActiveTab('myposts')}
            >
              マイ投稿
            </button>
          </nav>
        </div>

        <div className="topbar-right">
          <div className="user-badge">2</div>
          <div className="user-name">{user?.username || 'ユーザー'}</div>
            <button type="button" className="logout-button" onClick={onLogout}>ログアウト</button>
        </div>
      </header>

      {activeTab === 'edit' && editingPost ? (
        <MyPostEditView
          post={editingPost}
          emotionOptions={emotionOptions}
          onCancel={() => {
            setEditingPost(null);
            setActiveTab('myposts');
          }}
          onSave={handleSaveMyPostEdit}
        />
      ) : activeTab === 'search' ? (
        <SearchTabView
          emotionOptions={emotionOptions}
          keyword={searchKeyword}
          selectedEmotionValues={searchEmotionValues}
          fromDate={searchFromDate}
          toDate={searchToDate}
          sortBy={searchSortBy}
          isSearching={isSearching}
          searchError={searchError}
          searchResults={searchResults}
          onKeywordChange={setSearchKeyword}
          onToggleEmotion={handleToggleSearchEmotion}
          onFromDateChange={setSearchFromDate}
          onToDateChange={setSearchToDate}
          onSortByChange={handleSearchSortChange}
          onSearch={handleRunSearch}
          onClearConditions={handleClearSearchConditions}
          onFocusResult={handleFocusSearchResult}
        />
      ) : activeTab === 'area' ? (
        <AreaAnalysisView
          areaEmotionOptions={areaEmotionOptions}
          selectedAreaEmotion={selectedAreaEmotion}
          setSelectedAreaEmotion={setSelectedAreaEmotion}
          selectedMunicipality={selectedMunicipality}
          setSelectedMunicipality={setSelectedMunicipality}
          municipalityOptions={municipalityTypesForRegion}
          analysisLevel={analysisLevel}
          setAnalysisLevel={setAnalysisLevel}
          selectedRegion={selectedRegion}
          setSelectedRegion={setSelectedRegion}
          regionAnalysisCatalog={regionAnalysisCatalog}
          resolvedAnalysisLocation={resolvedAnalysisLocation}
          analysisRankingRows={displayAnalysisRankingRows}
        />
      ) : activeTab === 'myposts' ? (
        <MyPostsView
          myPosts={myPosts}
          loading={myPostsLoading}
          error={myPostsError}
          mypostSort={mypostSort}
          setMypostSort={setMypostSort}
          onEdit={(post) => {
            setEditingPost(post);
            setActiveTab('edit');
          }}
          onDelete={handleDeleteMyPost}
        />
      ) : (
        <>
          <button
            type="button"
            className="post-button"
            onClick={() => setIsPosting(true)}
          >
            感情を投稿する
          </button>

          {isPosting && (
            <div className="post-overlay" onClick={closePostModal}>
              <div className="post-modal" onClick={(event) => event.stopPropagation()}>
                <div className="post-header">
                  <h3>感情を投稿する</h3>
                  <button type="button" className="close-button" onClick={closePostModal}>
                    ×
                  </button>
                </div>

                {!hidePlaceInputForSelection && (
                  <>
                    <div className="post-step">1 場所を指定</div>
                    <div className="post-place-field">
                      <label htmlFor="post-place-name" className="post-field-label">場所名</label>
                      <input
                        id="post-place-name"
                        type="text"
                        value={postPlaceName}
                        onChange={(event) => setPostPlaceName(event.target.value)}
                        placeholder={selectedPlace ? selectedPlace.name : '例: 東京駅'}
                        className="post-place-input"
                      />
                    </div>
                    <button type="button" className="map-select-button" onClick={openMapPlaceSelectionPost}>
                      地図をタッチして場所を指定
                    </button>
                  </>
                )}

                {hidePlaceInputForSelection && (
                  <div className="post-step">1 場所を指定済み</div>
                )}

                <div className="post-step">2 今の感情を選ぶ</div>
                <div className="post-step">時間帯</div>
                <div className="time-period-options" role="group" aria-label="時間帯">
                  {['全時間帯', '朝', '昼', '夕方', '夜'].map((period) => (
                    <button
                      key={period}
                      type="button"
                      className={`time-period-button ${selectedTimePeriod === period ? 'selected' : ''}`}
                      aria-pressed={selectedTimePeriod === period}
                      onClick={() => setSelectedTimePeriod(period)}
                    >
                      {period}
                    </button>
                  ))}
                </div>
                <div className="emotion-grid">
                  {emotionOptions.map((emotion) => (
                    <button
                      key={emotion.value}
                      type="button"
                      className={`emotion-button ${selectedEmotion === emotion.value ? 'selected' : ''}`}
                      style={{ backgroundColor: selectedEmotion === emotion.value ? emotion.color : '#f3f4f6' }}
                      onClick={() => setSelectedEmotion(emotion.value)}
                    >
                      {emotion.label}
                    </button>
                  ))}
                </div>

                <div className="post-step">3 コメント</div>
                <textarea
                  value={textareaText}
                  onChange={(event) => setTextareaText(event.target.value)}
                  placeholder="そのとき感じたことを伝えてください"
                  maxLength={200}
                />

                <div className="post-footer">
                  <span>{textareaText.length}/200</span>
                  <div className="post-actions">
                    <button type="button" className="cancel-button" onClick={closePostModal}>
                      キャンセル
                    </button>
                    <button type="button" className="submit-button" onClick={handleSubmitPost}>
                      投稿する
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="search-composer">
            <form className="search-panel google-search-panel" onSubmit={handleSearch}>
              <input
                ref={searchInputRef}
                type="text"
                value={searchText}
                onChange={handleSearchInput}
                aria-label="Place search"
                className="google-search-input"
                placeholder="地域名や場所を検索"
              />
              <button type="submit" className="google-search-submit" aria-label="Search">
                <svg aria-hidden="true" viewBox="0 0 24 24" focusable="false">
                  <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
                  <path d="m16 16 4 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            </form>

            {searchSuggestions.length > 0 && (
              <div className="suggestion-list" role="listbox">
                {searchSuggestions.map((feature) => (
                  <button
                    key={`${feature.id}-${feature.place_name}`}
                    type="button"
                    className="suggestion-item"
                    onClick={() => selectSuggestion(feature)}
                  >
                    {feature.place_name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {status && <div className={`search-status ${statusType}`}>{status}</div>}

          {selectedPlace && (
            <div className="info-panel">
              <div className="info-header">
                <div className="info-title">{selectedPlace.name}</div>
                <div className="info-header-actions">
                  <div className="info-score">{selectedPlace.postCount ?? selectedPlace.emotions.reduce((sum, item) => sum + item.value, 0)}</div>
                  <button
                    type="button"
                    className="info-close-button"
                    aria-label="Close place details"
                    onClick={() => setSelectedPlace(null)}
                  >
                    ×
                  </button>
                </div>
              </div>

              <div className="info-image-wrap">
                <img
                  src={selectedPlace.photo}
                  alt={selectedPlace.name}
                  className="info-image"
                  onError={(event) => {
                    if (event.currentTarget.dataset.fallbackApplied) return;
                    event.currentTarget.dataset.fallbackApplied = 'true';
                    event.currentTarget.src = FALLBACK_PLACE_PHOTO_URL;
                  }}
                />
              </div>

              <div className="info-section-title">この地域の感情</div>
              <div className="emotion-summary">
                <div className="combined-emotion-bar">
                  {selectedPlace.emotions.map((emotion) => {
                    const total = selectedPlace.emotions.reduce((sum, item) => sum + item.value, 0);
                    const width = total === 0 ? 0 : (emotion.value / total) * 100;
                    return (
                      <span
                        key={emotion.label}
                        className="combined-emotion-segment"
                        style={{ width: `${width}%`, background: emotion.color }}
                        title={`${emotion.label}: ${emotion.value}%`}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="emotion-legend">
                {selectedPlace.emotions.map((emotion) => (
                  <div key={emotion.label} className="emotion-legend-item">
                    <span className="emotion-dot" style={{ background: emotion.color }} />
                    <span>{emotion.label}</span>
                    <span className="emotion-value">{emotion.value}</span>
                  </div>
                ))}
              </div>

              <div className="info-comment-block">
                <div className="info-section-title">コメント（{selectedPlace.comments.length}）</div>
                <div className="comment-list">
                  {selectedPlace.comments.length > 0 ? selectedPlace.comments.map((comment, index) => (
                    <div key={`${comment.time}-${comment.text}-${index}`} className="comment-item">
                      <div className="comment-header-line">
                        <span className="comment-emotion">{comment.emotion}</span>
                        <span className="comment-time">{comment.time}</span>
                      </div>
                      <p>{comment.text}</p>
                    </div>
                  )) : <div className="comment-empty">この地域にはまだコメントがありません</div>}
                </div>
              </div>
            </div>
          )}

          <div className="map-controls-stack">
            <section className="scale-control" aria-label="代表円の半径">
              <span className="scale-control-title">代表円の半径</span>
              <div className="scale-options" role="group" aria-label="縮尺サイズ">
                {scaleSteps.map((step, index) => (
                  <button
                    key={step.label}
                    type="button"
                    className={`scale-option ${scaleIndex === index ? 'active' : ''}`}
                    aria-pressed={scaleIndex === index}
                    onClick={() => changeScale(index)}
                  >
                    {step.label}
                  </button>
                ))}
              </div>
            </section>
            <div className="zoom-controls" aria-label="Map controls">
            <button
              type="button"
              className="location-button"
              aria-label="Current location"
              onClick={() => {
                if (!navigator.geolocation) {
                  setStatus('このブラウザーでは現在地を取得できません');
                  setStatusType('error');
                  return;
                }

                navigator.geolocation.getCurrentPosition(
                  (position) => {
                    const { latitude, longitude } = position.coords;
                    const targetIndex = scaleSteps.findIndex((step) => step.label === '100m');
                    mapRef.current?.flyTo({
                      center: [longitude, latitude],
                      zoom: scaleSteps[targetIndex].zoom,
                      duration: 800,
                      essential: true,
                    });
                    setScaleIndex(targetIndex);
                    scaleIndexRef.current = targetIndex;
                    setStatus('現在地を表示しました');
                    setStatusType('success');
                  },
                  () => {
                    setStatus('現在地の取得に失敗しました');
                    setStatusType('error');
                  },
                  { enableHighAccuracy: true, timeout: 10000 }
                );
              }}
            >
              ◎
            </button>
            <div className="zoom-button-group">
              <button
                type="button"
                className="zoom-button"
                aria-label="Zoom in"
                onClick={() => changeScale(scaleIndex + 1, 220)}
              >
                ＋
              </button>
              <button
                type="button"
                className="zoom-button"
                aria-label="Zoom out"
                onClick={() => changeScale(scaleIndex - 1, 220)}
              >
                －
              </button>
            </div>
          </div>
          </div>

          <section className="timeline-panel" aria-label="時系列表示">
            <div className="timeline-header">
              <div className="timeline-title-group">
                <strong>時系列表示</strong>
                <span>{timelineVisiblePosts.length}件</span>
              </div>
              <strong className="timeline-current-month">
                {timelinePeriodLabel}
              </strong>
            </div>

            <input
              className="timeline-slider"
              type="range"
              min="0"
              max={Math.max(0, timelineSliderMax)}
              step="1"
              value={timelineSliderValue}
              disabled={timelineSliderMax < 1}
              aria-label="Timeline selection"
              aria-valuetext={timelinePeriodLabel}
              onChange={(event) => {
                setIsTimelinePlaying(false);
                const value = Number(event.target.value);
                if (timelineGranularity === 'year') {
                  setTimelineYear(value + 2010);
                } else if (timelineGranularity === 'hour') {
                  setTimelineHour(value);
                } else {
                  setTimelineMonth(value);
                }
              }}
            />

            <div className="timeline-month-range">
              {timelineGranularity === 'year' ? (
                <><span>{'2010\u5e74'}</span><span>{latestTimelineYear}{'\u5e74'}</span></>
              ) : timelineGranularity === 'hour' ? (
                <><span>{'0\u6642'}</span><span>{'23\u6642'}</span></>
              ) : (
                <><span>{'1\u6708'}</span><span>{'12\u6708'}</span></>
              )}
            </div>

            <div className="timeline-footer">
              <button
                type="button"
                className="timeline-play-button"
                onClick={() => setIsTimelinePlaying((playing) => !playing)}
                disabled={timelineSliderMax < 1}
                aria-pressed={isTimelinePlaying}
              >
                {isTimelinePlaying ? '❚❚ 停止' : '▶ 再生'}
              </button>
              <label className="timeline-unit-control">
                <span>表示単位</span>
                <select
                  value={timelineGranularity}
                  onChange={(event) => {
                    setIsTimelinePlaying(false);
                    setTimelineGranularity(event.target.value);
                  }}
                  aria-label="表示期間の単位"
                >
                  <option value="year">{'\u5e74'}</option>
                  <option value="month">{'\u6708'}</option>
                  <option value="hour">{'\u6642\u9593'}</option>
                </select>
              </label>
              <div className="timeline-period-control" role="group" aria-label="地図に表示する時間帯">
                <span className="timeline-period-label">時間帯</span>
                {timelineTimePeriods.map((period) => (
                  <button
                    key={period}
                    type="button"
                    className={`timeline-period-button ${timelineTimePeriod === period ? 'selected' : ''}`}
                    aria-pressed={timelineTimePeriod === period}
                    onClick={() => setTimelineTimePeriod(period)}
                  >
                    {period}
                  </button>
                ))}
              </div>
            </div>

            {timelineVisiblePosts.length === 0 && (
              <div className="timeline-empty-state">この期間・時間帯の投稿はありません</div>
            )}
          </section>
        </>
      )}
      {activeTab === 'map' && isViewportTruncated && (
        <div className="viewport-post-limit-notice" role="status">
          表示範囲の投稿が500件を超えたため、新しい投稿500件のみ表示しています。
        </div>
      )}
      {postPinSheet && (
        <PostPinSheet
          key={postPinSheet.key}
          sheet={postPinSheet}
          onClose={() => setPostPinSheet(null)}
          onLoadMore={(offset, limit) => new Promise((resolve) => {
            const source = mapRef.current?.getSource('post-pin-cluster-source');
            if (!source || postPinSheet.clusterId == null) {
              resolve([]);
              return;
            }
            source.getClusterLeaves(postPinSheet.clusterId, limit, offset, (error, leaves) => {
              if (error) {
                console.warn('Could not load more cluster posts:', error);
                resolve([]);
                return;
              }
              resolve((leaves || []).map((leaf) => ({
                id: leaf.properties?.id,
                emotion: leaf.properties?.emotion,
                nickname: leaf.properties?.nickname,
                comment: leaf.properties?.comment,
                locationName: leaf.properties?.location_name,
                createdAt: leaf.properties?.created_at,
              })));
            });
          })}
        />
      )}
    </div>
  );
}

export default MapPanel;
