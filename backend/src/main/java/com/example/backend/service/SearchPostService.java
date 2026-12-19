package com.example.backend.service;

import com.example.backend.entity.Post;
import com.example.backend.repository.PostRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.HashSet;
import java.util.Locale;
import java.util.stream.Collectors;

@Service
public class SearchPostService {

    private static final ZoneId JAPAN_ZONE = ZoneId.of("Asia/Tokyo");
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

    public SearchPostService(PostRepository postRepository) {
        this.postRepository = postRepository;
    }

    public List<Post> search(String keyword, String emotionName, String fromDate, String toDate) {
        String normalizedKeyword = keyword == null ? "" : keyword.trim().toLowerCase();
        Set<String> emotionNames = parseEmotionNames(emotionName);
        LocalDate from = parseDateOrNull(fromDate);
        LocalDate to = parseDateOrNull(toDate);

        return postRepository.findByDeletedFalseOrderByCreatedAtDesc().stream()
            .filter(post -> matchesKeyword(post, normalizedKeyword))
                .filter(post -> emotionNames.isEmpty()
                || (post.getEmotion() != null && emotionNames.contains(normalizeEmotion(post.getEmotion().getName()))))
                .filter(post -> {
                    LocalDate postDate = post.getCreatedAt().atZone(JAPAN_ZONE).toLocalDate();
                    boolean fromOk = from == null || !postDate.isBefore(from);
                    boolean toOk = to == null || !postDate.isAfter(to);
                    return fromOk && toOk;
                })
                .collect(Collectors.toList());
    }

    public List<Post> search(String keyword, String emotionName, String fromDate, String toDate,
            Double west, Double south, Double east, Double north) {
        List<Post> searched = search(keyword, emotionName, fromDate, toDate);
        if (west == null || south == null || east == null || north == null) {
            return searched;
        }

        return searched.stream()
                .filter(post -> post.getLongitude() >= west && post.getLongitude() <= east
                        && post.getLatitude() >= south && post.getLatitude() <= north)
                .collect(Collectors.toList());
    }

    private Set<String> parseEmotionNames(String emotionName) {
        if (emotionName == null || emotionName.isBlank()) {
            return Set.of();
        }

        return Arrays.stream(emotionName.split(","))
                .map(String::trim)
                .filter(value -> !value.isBlank())
                .map(this::normalizeEmotion)
                .collect(Collectors.toSet());
    }

    private boolean matchesKeyword(Post post, String normalizedKeyword) {
        if (normalizedKeyword == null || normalizedKeyword.isBlank()) {
            return true;
        }

        String location = post.getLocationName() == null ? "" : post.getLocationName();
        String municipality = post.getMunicipality() == null ? "" : post.getMunicipality();
        String locationLower = location.toLowerCase(Locale.ROOT);
        String municipalityLower = municipality.toLowerCase(Locale.ROOT);
        String commentLower = post.getComment() == null ? "" : post.getComment().toLowerCase(Locale.ROOT);

        if (locationLower.contains(normalizedKeyword)
                || municipalityLower.contains(normalizedKeyword)
                || commentLower.contains(normalizedKeyword)) {
            return true;
        }

        String normalizedKeywordBase = stripMunicipalitySuffix(normalizedKeyword);
        String normalizedLocationBase = stripMunicipalitySuffix(locationLower);
        String normalizedMunicipalityBase = stripMunicipalitySuffix(municipalityLower);
        if (!normalizedKeywordBase.isBlank()
                && ((!normalizedLocationBase.isBlank()
                    && (normalizedLocationBase.contains(normalizedKeywordBase)
                    || normalizedKeywordBase.contains(normalizedLocationBase)))
                || (!normalizedMunicipalityBase.isBlank()
                    && (normalizedMunicipalityBase.contains(normalizedKeywordBase)
                    || normalizedKeywordBase.contains(normalizedMunicipalityBase))))) {
            return true;
        }

        // "東京都" 検索時は、区市町村だけで保存されている地点もヒットさせる。
        if ("東京都".equals(normalizedKeyword) || "東京".equals(normalizedKeyword)) {
            return isTokyoMunicipalityName(location) || isTokyoMunicipalityName(municipality);
        }

        return false;
    }

    private String stripMunicipalitySuffix(String text) {
        if (text == null) {
            return "";
        }

        return text.trim().replaceAll("(区|市|町|村)$", "");
    }

    private String normalizeEmotion(String raw) {
        if (raw == null) {
            return "";
        }

        String value = raw.trim().toLowerCase(Locale.ROOT);
        if (value.isBlank()) {
            return "";
        }

        if (value.equals("happy") || value.equals("楽しい")) {
            return "happy";
        }
        if (value.equals("joy") || value.equals("喜び")) {
            return "joy";
        }
        if (value.equals("worry") || value.equals("anxiety") || value.equals("不安") || value.equals("不安・心配")) {
            return "worry";
        }
        if (value.equals("fear") || value.equals("angry") || value.equals("anger") || value.equals("怒り") || value.equals("怖い・恐怖")) {
            return "fear";
        }
        if (value.equals("sad") || value.equals("悲しい") || value.equals("悲しい・寂しい")) {
            return "sad";
        }

        return value;
    }

    private boolean isTokyoMunicipalityName(String value) {
        if (value == null || value.isBlank()) {
            return false;
        }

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

    private LocalDate parseDateOrNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }

        return LocalDate.parse(value.trim());
    }
}
