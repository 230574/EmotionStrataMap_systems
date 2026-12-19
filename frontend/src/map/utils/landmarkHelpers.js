import { haversineDistanceMeters } from './mapMath';

const LANDMARK_EXCLUDED_CLASSES = new Set([
  'food_and_drink',
  'food_and_drink_stores',
  'store_like',
  'shop',
  'commercial_services',
  'motorist',
  'lodging',
  'parking',
  'bus',
]);

const LANDMARK_EXCLUDED_TYPES = new Set([
  'bus_stop',
  'bus_station',
  'tram_stop',
  'subway_entrance',
  'entrance',
  'parking',
  'bicycle_parking',
  'fuel',
  'atm',
  'bank',
  'convenience',
  'supermarket',
  'cafe',
  'restaurant',
  'fast_food',
  'bar',
  'pub',
  'bakery',
  'hairdresser',
  'beauty',
  'dentist',
  'clinic',
  'doctors',
  'pharmacy',
  'toilets',
  'post_box',
  'recycling',
  'vending_machine',
  'bench',
  'drinking_water',
  'building',
  'office',
  'commercial',
  'apartments',
  'residential',
  'company',
  'industrial',
]);

const LANDMARK_EXCLUDED_MAKIS = new Set([
  'bus',
  'parking',
  'parking-garage',
  'fuel',
  'bank',
  'bank-JP',
  'grocery',
  'shop',
  'convenience',
  'cafe',
  'restaurant',
  'fast-food',
  'bar',
  'beer',
  'bakery',
  'hairdresser',
  'dentist',
  'pharmacy',
  'toilet',
  'post-JP',
  'entrance',
  'lodging',
  'building',
  'building-alt1',
  'commercial',
  'suitcase',
]);

const GENERAL_BUILDING_NAME_PATTERN = /(?:ビル|ビルディング|ビルヂング|マンション|アパート|ハイツ|コーポ|レジデンス|オフィス|タワマン|タワーマンション)(?:本館|別館|新館|[0-9０-９一二三四五六七八九十]+号館)?$/i;
const EXCLUDED_NAME_PATTERN = /(?:バス停|停留所|のりば|乗り場|駐車場|駐輪場|パーキング|タイムズ|リパーク|コンビニ|セブン[-ー]?イレブン|ファミリーマート|ローソン|ミニストップ|デイリーヤマザキ|セイコーマート|ATM|コインランドリー|クリーニング|歯科|クリニック|医院|接骨院|整骨院|薬局|美容室|美容院|理容室|サロン|不動産|居酒屋|カフェ|喫茶|弁当|ラーメン|焼肉|寿司|居酒屋|出口|出入口|交番|公衆便所|自動販売機|喫煙所|[0-9０-９A-Za-z]+番?出口|店)$/i;

const SHRINE_TEMPLE_NAME_PATTERN = /(神社|神宮|大社|八幡宮|天満宮|稲荷|東照宮|護国神社|寺院|大寺|観音堂|大師堂|本願寺|教会|大聖堂|寺)$/;
const SCHOOL_NAME_PATTERN = /(小学校|中学校|高等学校|高校|中等教育学校|特別支援学校|大学|大学院|短期大学|短大|高専|専門学校|幼稚園|保育園|保育所|学園|学院|図書館)$/;
const PARK_NAME_PATTERN = /(公園|緑地|庭園|御苑|植物園|動物園|水族館|遊園地|森林公園)$/;
const FAMOUS_BUILDING_NAME_PATTERN = /(博物館|美術館|資料館|記念館|科学館|文学館|歴史館|体育館|武道館|公会堂|市民会館|文化会館|文化センター|市民センター|ホール|劇場|スタジアム|ドーム|アリーナ|タワー|城|城跡|城址|皇居|御所|離宮|都庁|県庁|府庁|道庁|市役所|区役所|町役場|村役場|庁舎|裁判所|大使館|病院|医療センター|駅|空港|スカイツリー)$/;
const MAJOR_LANDMARK_OVERRIDE_PATTERN = /(タワー|城|城跡|城址|ドーム|アリーナ|スタジアム|美術館|博物館|資料館|記念館|科学館|水族館|動物園|植物園|スカイツリー|御所|皇居|神社|神宮|大社|公園|大学|小学校|中学校|高等学校|高校)$/;

const SHRINE_MAKIS = new Set([
  'place-of-worship',
  'religious-shinto',
  'religious-buddhist',
  'religious-christian',
  'religious-jewish',
  'religious-muslim',
]);

const SCHOOL_MAKIS = new Set(['school', 'college', 'library']);
const PARK_MAKIS = new Set(['park', 'park-alt1', 'garden', 'playground', 'picnic-site', 'zoo']);
const BUILDING_MAKIS = new Set([
  'museum',
  'art-gallery',
  'monument',
  'castle',
  'attraction',
  'landmark',
  'town-hall',
  'stadium',
  'theatre',
  'cinema',
  'aquarium',
  'amusement-park',
  'embassy',
  'hospital',
  'bridge',
  'lighthouse',
]);
const TRANSIT_MAKIS = new Set(['rail', 'rail-metro', 'rail-light', 'airport', 'ferry']);

/**
 * Classifies whether a rendered Mapbox feature represents a famous building or landmark
 * suitable as a reference circle at 100m / 20m map scales.
 */
export function getLandmarkCandidateInfo(feature) {
  const props = feature?.properties || {};
  const rawName = props.name || props.name_ja || props.name_en || '';
  const name = String(rawName).trim();

  if (!name || !/[a-zA-Z0-9\u3040-\u30ff\u4e00-\u9faf]/.test(name)) {
    return { matched: false, category: '', priority: 0 };
  }

  const featureClass = String(props.class || '').toLowerCase();
  const featureType = String(props.type || '').toLowerCase();
  const maki = String(props.maki || '').toLowerCase();
  const layerId = String(feature?.layer?.id || '').toLowerCase();

  if (GENERAL_BUILDING_NAME_PATTERN.test(name)) {
    return { matched: false, category: '', priority: 0 };
  }

  const hasMajorNameOverride = MAJOR_LANDMARK_OVERRIDE_PATTERN.test(name);

  if (EXCLUDED_NAME_PATTERN.test(name) && !hasMajorNameOverride) {
    return { matched: false, category: '', priority: 0 };
  }

  if (
    LANDMARK_EXCLUDED_TYPES.has(featureType)
    || LANDMARK_EXCLUDED_MAKIS.has(maki)
    || (LANDMARK_EXCLUDED_CLASSES.has(featureClass) && !hasMajorNameOverride)
  ) {
    return { matched: false, category: '', priority: 0 };
  }

  if (
    featureClass === 'place_of_worship'
    || featureClass === 'religion'
    || SHRINE_MAKIS.has(maki)
    || /shrine|temple|worship|church|cathedral/.test(featureType)
    || SHRINE_TEMPLE_NAME_PATTERN.test(name)
  ) {
    return { matched: true, category: 'shrine_temple', priority: 100 };
  }

  if (
    featureClass === 'park_like'
    || featureClass === 'park'
    || PARK_MAKIS.has(maki)
    || /park|garden|nature_reserve|recreation_ground|botanical|zoo/.test(featureType)
    || PARK_NAME_PATTERN.test(name)
  ) {
    return { matched: true, category: 'park', priority: 95 };
  }

  if (
    (featureClass === 'education' && !/(?:塾|予備校|教室|教習所)$/.test(name))
    || SCHOOL_MAKIS.has(maki)
    || /school|university|college|kindergarten|library/.test(featureType)
    || SCHOOL_NAME_PATTERN.test(name)
  ) {
    return { matched: true, category: 'school', priority: 90 };
  }

  if (
    ['landmark', 'historic', 'arts_and_entertainment', 'civic', 'government', 'public_building', 'sport_and_leisure', 'stadium', 'tourism'].includes(featureClass)
    || BUILDING_MAKIS.has(maki)
    || /museum|gallery|monument|memorial|castle|attraction|theme_park|aquarium|stadium|theatre|cinema|townhall|courthouse|embassy|hospital/.test(featureType)
    || FAMOUS_BUILDING_NAME_PATTERN.test(name)
  ) {
    return { matched: true, category: 'building', priority: 85 };
  }

  if (
    layerId.includes('transit')
    || layerId.includes('airport')
    || TRANSIT_MAKIS.has(maki)
    || /station|railway_station|airport/.test(featureType)
  ) {
    return { matched: true, category: 'station', priority: 80 };
  }

  return { matched: false, category: '', priority: 0 };
}

/**
 * Returns the candidate Mapbox symbol layer IDs for famous buildings / landmarks.
 */
export function getLandmarkCandidateLayerIds(styleLayers) {
  return (styleLayers || [])
    .filter((layer) => {
      if (layer.type !== 'symbol') return false;
      const layerId = String(layer.id || '').toLowerCase();
      if (!layerId.includes('label')) return false;
      if (
        layerId.includes('road')
        || layerId.includes('housenum')
        || layerId.includes('waterway')
        || layerId.includes('contour')
        || layerId.includes('motorway')
        || layerId.includes('ferry')
        || layerId.includes('place')
        || layerId.includes('settlement')
        || layerId.includes('state')
        || layerId.includes('country')
        || layerId.includes('admin')
      ) {
        return false;
      }
      return (
        layerId.includes('poi')
        || layerId.includes('natural')
        || layerId.includes('transit')
        || layerId.includes('airport')
      );
    })
    .map((layer) => layer.id);
}

/**
 * Converts queried Mapbox features into deduplicated landmark representative points
 * with radius tuned for 100m (scaleIndex === 2) and 20m (scaleIndex >= 3).
 */
export function buildLandmarkRepresentativePoints(features, scaleIndex, maxCount = 60) {
  const radiusMeters = scaleIndex >= 3 ? 20 : 100;

  const candidates = (features || [])
    .map((feature) => {
      const info = getLandmarkCandidateInfo(feature);
      if (!info.matched) return null;

      const props = feature.properties || {};
      const name = String(props.name || props.name_ja || props.name_en || '').trim();
      const coordinates = feature.geometry?.coordinates;
      if (!Array.isArray(coordinates)) return null;

      const lng = Array.isArray(coordinates[0]) ? coordinates[0][0] : coordinates[0];
      const lat = Array.isArray(coordinates[0]) ? coordinates[0][1] : coordinates[1];
      if (typeof lng !== 'number' || typeof lat !== 'number' || Number.isNaN(lng) || Number.isNaN(lat)) {
        return null;
      }

      const rawRank = Number(props.filterrank ?? props.sizerank);
      const filterRank = Number.isFinite(rawRank) ? rawRank : 99;

      return {
        id: `landmark-${name}-${feature.layer?.id || 'poi'}`,
        name,
        coords: [lng, lat],
        radiusMeters,
        category: info.category,
        priority: info.priority,
        filterRank,
      };
    })
    .filter(Boolean)
    .sort((a, b) => (b.priority - a.priority) || (a.filterRank - b.filterRank));

  const deduplicated = [];
  for (const candidate of candidates) {
    const isDuplicate = deduplicated.some((existing) => {
      const distance = haversineDistanceMeters(existing.coords, candidate.coords);
      if (existing.name === candidate.name && distance <= 250) {
        return true;
      }
      return distance <= 20;
    });
    if (isDuplicate) continue;

    deduplicated.push(candidate);
    if (deduplicated.length >= maxCount) break;
  }

  return deduplicated;
}
