import { emotionColorMap, emotionPinAssetMap } from '../constants';
import { haversineDistanceMeters } from './mapMath';

export const emotionCommentTemplates = {
  楽しい: ['公園の雰囲気が明るくて、気分が上がりました。', '笑い声が多くて、少し元気が出ました。'],
  喜び: ['思い出の場所で、自然と笑顔がこぼれました。', '景色や音が心に残る、嬉しい時間でした。'],
  不安: ['暗くなってくる時間帯が少し気になりました。', '人通りが少なくて、少し不安を感じました。'],
  怒り: ['騒音や混雑が気になって、少しイライラしました。', '周辺の様子が落ち着かず、不快に感じました。'],
  悲しい: ['静かな空気がやや寂しさを感じさせました。', '景色が落ち着いて見えたので、少し憂いを感じました。'],
  安心: ['周囲が落ち着いていて、安心して歩けました。', '人が多く、安心して過ごせる場所でした。'],
};

export function normalizeEmotionToGroup(label) {
  if (label === '楽しい') return '楽しい';
  if (label === '喜び') return '喜び';
  if (label === '不安・心配') return '不安';
  if (label === '怖い・恐怖') return '怒り';
  if (label === '悲しい・寂しい') return '悲しい';
  if (label === '安心') return '安心';
  return label;
}

export function getCircleComments(point, fallbackEmotion = '楽しい') {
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

export function resolveEmotionColor(label) {
  if (label === '不安') return emotionColorMap['不安・心配'];
  if (label === '怒り') return emotionColorMap['怖い・恐怖'];
  if (label === '悲しい') return emotionColorMap['悲しい・寂しい'];
  if (label === '安心') return emotionColorMap['楽しい'];
  if (label === 'other_plusN') return emotionColorMap['楽しい'];
  return emotionColorMap[label] ?? emotionColorMap['楽しい'];
}

export function getDominantEmotionLabel(centerPoint, points, radiusMeters) {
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

export function getDominantEmotionColor(centerPoint, points, radiusMeters) {
  const dominantLabel = getDominantEmotionLabel(centerPoint, points, radiusMeters);
  if (dominantLabel === 'other_plusN') {
    return resolveEmotionColor(normalizeEmotionToGroup(centerPoint?.emotion ?? '楽しい'));
  }

  return resolveEmotionColor(dominantLabel);
}

export function getEmotionAssetKey(label) {
  const normalized = normalizeEmotionToGroup(label || '楽しい');
  if (normalized === 'other_plusN') return 'other_plusN';
  if (normalized === '不安') return '不安・心配';
  if (normalized === '怒り') return '怖い・恐怖';
  if (normalized === '悲しい') return '悲しい・寂しい';
  return normalized;
}

export function clusterNearbyEmotionPoints(points, radiusMeters) {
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
      existingCluster.points.push(point);
      const totalLng = existingCluster.center[0] * existingCluster.points.length + point.coords[0];
      const totalLat = existingCluster.center[1] * existingCluster.points.length + point.coords[1];
      const nextCount = existingCluster.points.length + 1;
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

export function getMarkerIconUrl(emotionLabel) {
  return emotionPinAssetMap[getEmotionAssetKey(emotionLabel)] ?? emotionPinAssetMap.default;
}
