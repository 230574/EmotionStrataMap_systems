package com.example.backend.service;

import com.example.backend.entity.Post;
import com.example.backend.repository.PostRepository;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class AreaRankingService {

    private static final Set<String> TOKYO_WARDS = Set.of(
        "千代田区", "中央区", "港区", "新宿区", "文京区", "台東区", "墨田区", "江東区", "品川区", "目黒区",
        "大田区", "世田谷区", "渋谷区", "中野区", "杉並区", "豊島区", "北区", "荒川区", "板橋区", "練馬区",
        "足立区", "葛飾区", "江戸川区"
    );

    private static final Set<String> TOKYO_CITIES = Set.of(
        "八王子市", "立川市", "武蔵野市", "三鷹市", "府中市", "調布市", "町田市", "小金井市", "小平市",
        "日野市", "東村山市", "国分寺市", "国立市", "福生市", "狛江市", "東大和市", "清瀬市", "東久留米市",
        "武蔵村山市", "多摩市", "稲城市", "羽村市", "あきる野市", "西東京市"
    );

    private static final Set<String> TOKYO_TOWNS = Set.of(
            "瑞穂町", "日の出町", "奥多摩町"
    );

    private static final Set<String> TOKYO_VILLAGES = Set.of(
            "檜原村"
    );

    private final PostRepository postRepository;

    public AreaRankingService(PostRepository postRepository) {
        this.postRepository = postRepository;
    }

        public Map<String, Object> aggregate(String prefecture, String municipalityType, String emotionNames, int limit) {
        String normalizedPrefecture = prefecture == null ? "" : prefecture.trim();
        String normalizedMunicipalityType = municipalityType == null ? "" : municipalityType.trim();
        Set<String> normalizedEmotionNames = parseEmotionNames(emotionNames);
        int safeLimit = Math.max(1, Math.min(limit, 20));

        List<Post> filteredPosts = postRepository.findByDeletedFalseOrderByCreatedAtDesc().stream()
                .filter(post -> matchesPrefecture(post.getLocationName(), normalizedPrefecture))
                .filter(post -> normalizedEmotionNames.isEmpty() || matchesEmotion(post, normalizedEmotionNames))
            .filter(post -> normalizedMunicipalityType.isBlank()
                || extractMunicipalityByType(post.getLocationName(), normalizedMunicipalityType) != null)
                .toList();

        Map<String, Long> groupedCount = filteredPosts.stream()
                .collect(Collectors.groupingBy(
                post -> normalizeAreaName(post.getLocationName(), normalizedPrefecture, normalizedMunicipalityType),
                        LinkedHashMap::new,
                        Collectors.counting()
                ));

        long totalCount = groupedCount.values().stream().mapToLong(Long::longValue).sum();

        List<Map<String, Object>> ranking = groupedCount.entrySet().stream()
                .sorted((a, b) -> Long.compare(b.getValue(), a.getValue()))
                .limit(safeLimit)
                .map(entry -> buildAreaRow(entry.getKey(), entry.getValue(), totalCount))
                .collect(Collectors.toCollection(ArrayList::new));

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("status", "ok");
        response.put("prefecture", normalizedPrefecture);
        response.put("municipalityType", normalizedMunicipalityType);
        response.put("emotion", emotionNames == null ? "" : emotionNames);
        response.put("totalCount", totalCount);
        response.put("ranking", ranking);
        return response;
    }

    private boolean matchesPrefecture(String locationName, String prefecture) {
        if (prefecture == null || prefecture.isBlank()) {
            return true;
        }

        if (locationName == null || locationName.trim().isBlank()) {
            return false;
        }

        if (locationName.contains(prefecture)) {
            return true;
        }

        if ("東京都".equals(prefecture)) {
            String normalized = locationName.trim();
            return isTokyoMunicipalityName(normalized);
        }

        return false;
    }

    private Set<String> parseEmotionNames(String emotionNames) {
        if (emotionNames == null || emotionNames.isBlank()) {
            return Set.of();
        }

        return Arrays.stream(emotionNames.split(","))
                .map(String::trim)
                .filter(value -> !value.isBlank())
                .map(value -> value.toLowerCase(Locale.ROOT))
                .collect(Collectors.toSet());
    }

    private boolean matchesEmotion(Post post, Set<String> normalizedEmotionNames) {
        if (post.getEmotion() == null || post.getEmotion().getName() == null) {
            return false;
        }

        String emotionName = post.getEmotion().getName().toLowerCase(Locale.ROOT);
        return normalizedEmotionNames.contains(emotionName);
    }

    private String normalizeAreaName(String locationName, String prefecture, String municipalityType) {
        String extracted = extractMunicipalityByType(locationName, municipalityType);
        if (extracted != null && !extracted.isBlank()) {
            return extracted;
        }

        String area = locationName == null ? "" : locationName.trim();
        if (area.isBlank()) {
            return "場所未設定";
        }

        int commaIndex = area.indexOf(',');
        if (commaIndex > 0) {
            area = area.substring(0, commaIndex).trim();
        }

        if (!prefecture.isBlank() && area.contains(prefecture)) {
            area = area.replace(prefecture, "").trim();
        }

        area = area.replaceFirst("^[、,\u3000\s]+", "").trim();
        return area.isBlank() ? locationName.trim() : area;
    }

    private String extractMunicipalityByType(String locationName, String municipalityType) {
        if (municipalityType == null || municipalityType.isBlank()) {
            return null;
        }

        if (locationName == null || locationName.trim().isBlank()) {
            return null;
        }

        String suffix = municipalityType.trim();
        String normalized = locationName.trim();

        if ("区".equals(suffix)) {
            String ward = matchByDictionary(normalized, TOKYO_WARDS, "区");
            if (ward != null) {
                return ward;
            }
        }
        if ("市".equals(suffix)) {
            String city = matchByDictionary(normalized, TOKYO_CITIES, "市");
            if (city != null) {
                return city;
            }
        }
        if ("町".equals(suffix)) {
            String town = matchByDictionary(normalized, TOKYO_TOWNS, "町");
            if (town != null) {
                return town;
            }
        }
        if ("村".equals(suffix)) {
            String village = matchByDictionary(normalized, TOKYO_VILLAGES, "村");
            if (village != null) {
                return village;
            }
        }

        int index = locationName.indexOf(suffix);
        if (index < 0) {
            return null;
        }

        int start = index;
        while (start > 0) {
            char prev = locationName.charAt(start - 1);
            if (prev == '都' || prev == '道' || prev == '府' || prev == '県' || prev == '市' || prev == '区' || prev == '町' || prev == '村'
                    || prev == ' ' || prev == '　' || prev == ',' || prev == '、') {
                break;
            }
            start--;
        }

        return locationName.substring(start, index + suffix.length()).trim();
    }

    private String matchByDictionary(String value, Set<String> dictionary, String suffix) {
        for (String candidate : dictionary) {
            if (value.contains(candidate)) {
                return candidate;
            }

            String withoutSuffix = candidate.endsWith(suffix)
                    ? candidate.substring(0, candidate.length() - suffix.length())
                    : candidate;
            if (!withoutSuffix.isBlank() && value.contains(withoutSuffix)) {
                return candidate;
            }
        }
        return null;
    }

    private boolean isTokyoMunicipalityName(String value) {
        Set<String> all = new HashSet<>();
        all.addAll(TOKYO_WARDS);
        all.addAll(TOKYO_CITIES);
        all.addAll(TOKYO_TOWNS);
        all.addAll(TOKYO_VILLAGES);

        for (String name : all) {
            if (value.contains(name)) {
                return true;
            }
            String base = name.replaceAll("[区市町村]$", "");
            if (!base.isBlank() && value.contains(base)) {
                return true;
            }
        }

        return false;
    }

    private Map<String, Object> buildAreaRow(String areaName, long count, long totalCount) {
        double share = totalCount <= 0 ? 0.0 : (count * 100.0) / totalCount;
        double roundedShare = Math.round(share * 10.0) / 10.0;

        Map<String, Object> row = new LinkedHashMap<>();
        row.put("area", areaName);
        row.put("count", count);
        row.put("share", roundedShare);
        return row;
    }
}
