package com.example.backend.service;

import com.example.backend.entity.Post;
import com.example.backend.repository.PostRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Instant;
import java.time.Month;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Service
public class TimeSeriesService {

    private static final ZoneId JAPAN_ZONE = ZoneId.of("Asia/Tokyo");

    private static final List<String> DISPLAY_EMOTIONS = List.of(
        "楽しい",
        "喜び",
        "不安・心配",
        "怖い・恐怖",
        "悲しい・寂しい"
    );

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

    private static final Set<String> TOKYO_TOWNS = Set.of("瑞穂町", "日の出町", "奥多摩町");
    private static final Set<String> TOKYO_VILLAGES = Set.of("檜原村");

    private final PostRepository postRepository;

    public TimeSeriesService(PostRepository postRepository) {
        this.postRepository = postRepository;
    }

    public List<Map<String, Object>> buildSeries(int startHour, int endHour, String emotionName) {
        List<Post> posts = postRepository.findByDeletedFalseOrderByCreatedAtDesc();
        List<Map<String, Object>> data = new ArrayList<>();

        for (int hour = startHour; hour <= endHour; hour++) {
            final int targetHour = hour;
            long count = posts.stream()
                    .filter(post -> post.getCreatedAt() != null)
                    .filter(post -> post.getEmotion() != null)
                    .filter(post -> emotionName == null || emotionName.isBlank()
                            || post.getEmotion().getName().equalsIgnoreCase(emotionName))
                    .filter(post -> {
                        Instant instant = post.getCreatedAt();
                        int postHour = instant.atZone(ZoneId.systemDefault()).getHour();
                        return postHour == targetHour;
                    })
                    .count();

            Map<String, Object> point = new LinkedHashMap<>();
            point.put("hour", hour);
            point.put("label", String.format("%02d:00", hour));
            point.put("count", count);
            data.add(point);
        }

        return data;
    }

    public Map<String, Object> buildEmotionTrend(String prefecture, String municipalityType, Integer year, Integer month) {
        String normalizedPrefecture = prefecture == null ? "" : prefecture.trim();
        String normalizedMunicipalityType = municipalityType == null ? "" : municipalityType.trim();

        int targetYear = (year == null || year < 2000 || year > 2100)
                ? LocalDate.now(JAPAN_ZONE).getYear()
                : year;

        boolean monthlyView = month == null || month < 1 || month > 12;
        int targetMonth = monthlyView ? 0 : month;

        List<Post> filteredPosts = postRepository.findByDeletedFalseOrderByCreatedAtDesc().stream()
                .filter(post -> post.getCreatedAt() != null)
                .filter(post -> post.getEmotion() != null && post.getEmotion().getName() != null)
                .filter(post -> matchesPrefecture(post.getLocationName(), normalizedPrefecture))
                .filter(post -> normalizedMunicipalityType.isBlank()
                        || extractMunicipalityByType(post.getLocationName(), normalizedMunicipalityType) != null)
                .filter(post -> {
                    LocalDateTime dateTime = LocalDateTime.ofInstant(post.getCreatedAt(), JAPAN_ZONE);
                    if (dateTime.getYear() != targetYear) {
                        return false;
                    }
                    return monthlyView || dateTime.getMonthValue() == targetMonth;
                })
                .toList();

        int bucketSize = monthlyView
                ? 12
                : Month.of(targetMonth).length(LocalDate.of(targetYear, targetMonth, 1).isLeapYear());

        List<String> labels = new ArrayList<>();
        for (int i = 1; i <= bucketSize; i++) {
            labels.add(monthlyView ? (i + "月") : String.valueOf(i));
        }

        Map<String, long[]> emotionBuckets = new LinkedHashMap<>();
        DISPLAY_EMOTIONS.forEach(label -> emotionBuckets.put(label, new long[bucketSize]));

        long totalCount = 0;
        for (Post post : filteredPosts) {
            String displayEmotion = toDisplayEmotion(post.getEmotion().getName());
            if (displayEmotion == null) {
                continue;
            }

            LocalDateTime dateTime = LocalDateTime.ofInstant(post.getCreatedAt(), JAPAN_ZONE);
            int bucketIndex = monthlyView ? dateTime.getMonthValue() - 1 : dateTime.getDayOfMonth() - 1;

            if (bucketIndex < 0 || bucketIndex >= bucketSize) {
                continue;
            }

            emotionBuckets.get(displayEmotion)[bucketIndex] += 1;
            totalCount += 1;
        }

        long[] bucketTotals = new long[bucketSize];
        for (long[] values : emotionBuckets.values()) {
            for (int i = 0; i < bucketSize; i++) {
                bucketTotals[i] += values[i];
            }
        }

        List<Map<String, Object>> series = new ArrayList<>();
        Map<String, Long> totalsByEmotion = new LinkedHashMap<>();
        Map<String, Double> ratioByEmotion = new LinkedHashMap<>();

        for (String emotion : DISPLAY_EMOTIONS) {
            long[] rawValues = emotionBuckets.get(emotion);
            List<Double> percentValues = new ArrayList<>();
            long emotionTotal = 0;

            for (int i = 0; i < bucketSize; i++) {
                long totalAtBucket = bucketTotals[i];
                double ratio = totalAtBucket <= 0 ? 0.0 : (rawValues[i] * 100.0) / totalAtBucket;
                double rounded = Math.round(ratio * 10.0) / 10.0;
                percentValues.add(rounded);
                emotionTotal += rawValues[i];
            }

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("label", emotion);
            row.put("values", percentValues);
            series.add(row);

            totalsByEmotion.put(emotion, emotionTotal);
            double totalRatio = totalCount <= 0 ? 0.0 : (emotionTotal * 100.0) / totalCount;
            ratioByEmotion.put(emotion, Math.round(totalRatio * 10.0) / 10.0);
        }

        String dominantEmotion = DISPLAY_EMOTIONS.stream()
                .max((a, b) -> Long.compare(totalsByEmotion.getOrDefault(a, 0L), totalsByEmotion.getOrDefault(b, 0L)))
                .orElse("楽しい");

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("status", "ok");
        response.put("prefecture", normalizedPrefecture);
        response.put("municipalityType", normalizedMunicipalityType);
        response.put("year", targetYear);
        response.put("month", monthlyView ? "all" : targetMonth);
        response.put("labels", labels);
        response.put("series", series);
        response.put("totalCount", totalCount);
        response.put("totalsByEmotion", totalsByEmotion);
        response.put("ratioByEmotion", ratioByEmotion);
        response.put("dominantEmotion", dominantEmotion);
        return response;
    }

    private String toDisplayEmotion(String rawEmotion) {
        if (rawEmotion == null) {
            return null;
        }

        String normalized = rawEmotion.trim().toLowerCase(Locale.ROOT);
        if (normalized.isBlank()) {
            return null;
        }

        if (normalized.equals("happy") || normalized.equals("楽しい")) {
            return "楽しい";
        }
        if (normalized.equals("joy") || normalized.equals("喜び")) {
            return "喜び";
        }
        if (normalized.equals("worry") || normalized.equals("anxiety")
                || normalized.equals("不安") || normalized.equals("不安・心配")) {
            return "不安・心配";
        }
        if (normalized.equals("fear") || normalized.equals("angry") || normalized.equals("anger")
                || normalized.equals("怒り") || normalized.equals("怖い・恐怖")) {
            return "怖い・恐怖";
        }
        if (normalized.equals("sad") || normalized.equals("悲しい") || normalized.equals("悲しい・寂しい")) {
            return "悲しい・寂しい";
        }
        return null;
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
}
