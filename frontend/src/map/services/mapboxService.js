import { MAPBOX_TOKEN } from '../constants';

export async function findPlaceCoordinatesByMapboxSearch(place) {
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

export async function fetchGeocodeSuggestions(query) {
  const trimmed = query.trim();
  if (!trimmed || trimmed.length < 1) {
    return [];
  }

  const response = await fetch(
    `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(trimmed)}.json?country=jp&language=ja&limit=5&access_token=${MAPBOX_TOKEN}`
  );

  if (!response.ok) {
    return [];
  }

  const data = await response.json();
  return data.features || [];
}

export function loadScript(src) {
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

export function loadStylesheet(href) {
  const existing = document.querySelector(`link[href="${href}"]`);
  if (existing) return;

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  document.head.appendChild(link);
}
