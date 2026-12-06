package com.example.backend.service;

import com.example.backend.entity.Emotion;
import com.example.backend.entity.Post;
import com.example.backend.entity.User;
import com.example.backend.repository.EmotionRepository;
import com.example.backend.repository.PostRepository;
import com.example.backend.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
public class PostService {

    private static final Map<String, String> EMOTION_DISPLAY_NAME_MAP = Map.of(
        "happy", "楽しい",
        "joy", "喜び",
        "worry", "不安・心配",
        "fear", "怖い・恐怖",
        "sad", "悲しい・寂しい"
    );

    private static final Map<String, String> EMOTION_ICON_COLOR_MAP = Map.of(
        "happy", "#facc15",
        "joy", "#22c55e",
        "worry", "#a855f7",
        "fear", "#ef4444",
        "sad", "#3b82f6"
    );

    private final UserRepository userRepository;
    private final EmotionRepository emotionRepository;
    private final PostRepository postRepository;

    public PostService(UserRepository userRepository,
                       EmotionRepository emotionRepository,
                       PostRepository postRepository) {
        this.userRepository = userRepository;
        this.emotionRepository = emotionRepository;
        this.postRepository = postRepository;
    }

    @Transactional
    public Post createPost(String username,
                          String emotionName,
                          double latitude,
                          double longitude,
                          String comment,
                          String locationName) {
        return createPost(username, emotionName, latitude, longitude, comment, locationName, null);
    }

    @Transactional
    public Post createPost(String username,
                          String emotionName,
                          double latitude,
                          double longitude,
                          String comment,
                          String locationName,
                          String municipality) {
        return createPost(username, emotionName, latitude, longitude, comment, locationName, municipality, null);
    }

    @Transactional
    public Post createPost(String username,
                          String emotionName,
                          double latitude,
                          double longitude,
                          String comment,
                          String locationName,
                          String municipality,
                          String prefecture) {
        return createPost(username, emotionName, latitude, longitude, comment, locationName, municipality, prefecture, "全時間帯");
    }

    @Transactional
    public Post createPost(String username, String emotionName, double latitude, double longitude,
                          String comment, String locationName, String municipality, String prefecture, String timePeriod) {
        User user = resolveUser(username);
        Emotion emotion = resolveEmotion(emotionName);

        Post post = new Post();
        post.setUser(user);
        post.setEmotion(emotion);
        post.setLatitude(latitude);
        post.setLongitude(longitude);
        post.setComment(comment);
        post.setLocationName(locationName);
        post.setMunicipality(municipality);
        post.setPrefecture(prefecture);
        post.setTimePeriod(timePeriod == null || timePeriod.isBlank() ? "全時間帯" : timePeriod.trim());
        post.setDeleted(false);

        return postRepository.save(post);
    }

    private User resolveUser(String username) {
        String normalizedUsername = username == null || username.trim().isEmpty() ? "tester" : username.trim();
        return userRepository.findByUsername(normalizedUsername)
                .orElseGet(() -> {
                    User user = new User();
                    user.setUsername(normalizedUsername);
                    user.setPasswordHash("temporary");
                    user.setRole("USER");
                    user.setDeleted(false);
                    return userRepository.save(user);
                });
    }

    private Emotion resolveEmotion(String emotionName) {
        String normalizedEmotionName = emotionName == null || emotionName.trim().isEmpty()
                ? "happy"
                : emotionName.trim().toLowerCase();

        String displayName = EMOTION_DISPLAY_NAME_MAP.getOrDefault(normalizedEmotionName, normalizedEmotionName);
        String iconColor = EMOTION_ICON_COLOR_MAP.getOrDefault(normalizedEmotionName, "#9ca3af");
        return emotionRepository.findByName(normalizedEmotionName)
                .orElseGet(() -> {
                    emotionRepository.insertIfAbsent(normalizedEmotionName, displayName, iconColor);
                    return emotionRepository.findByName(normalizedEmotionName)
                            .orElseThrow(() -> new IllegalStateException("Emotion could not be resolved: " + normalizedEmotionName));
                });
    }

    public Optional<Post> findLatest() {
        return postRepository.findByDeletedFalseOrderByCreatedAtDesc().stream().findFirst();
    }

    public List<Post> findAllVisible() {
        return postRepository.findByDeletedFalseOrderByCreatedAtDesc();
    }

    @Transactional
    public void deletePost(Long postId) {
        Post post = postRepository.findById(postId)
                .orElseThrow(() -> new IllegalArgumentException("Post not found: " + postId));
        post.setDeleted(true);
        postRepository.save(post);
    }
}
