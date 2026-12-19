package com.example.backend.service;

import com.example.backend.entity.Emotion;
import com.example.backend.entity.User;
import com.example.backend.controller.PostController;
import com.example.backend.repository.EmotionRepository;
import com.example.backend.repository.PostRepository;
import com.example.backend.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.ResponseEntity;

import java.util.Map;
import java.security.Principal;
import org.springframework.context.annotation.Import;

import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest
@Import({PostService.class, PostController.class})
class PostServiceTest {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private EmotionRepository emotionRepository;

    @Autowired
    private PostRepository postRepository;

    @Autowired
    private PostController postController;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void createPost_shouldPersistAndReturnSavedPost() {
        User user = new User();
        user.setUsername("tester");
        user.setPasswordHash("hash");
        user.setRole("USER");
        userRepository.save(user);

        Emotion emotion = new Emotion();
        emotion.setName("happy");
        emotion.setDisplayName("讌ｽ縺励＞");
        emotion.setIconColor("#2ecc71");
        emotionRepository.save(emotion);

        ResponseEntity<Map<String, Object>> response = postController.createPost(Map.of(
                "username", "tester",
                "emotion", "happy",
                "lat", 35.6895,
                "lng", 139.6917,
                "comment", "Nice place",
                "locationName", "Tokyo Station",
                "municipality", "Chiyoda",
                "prefecture", "Tokyo",
                "timePeriod", "夜"
        ), new Principal() {
            @Override
            public String getName() {
                return "tester";
            }
        });

        assertThat(response.getStatusCode().is2xxSuccessful()).isTrue();
        @SuppressWarnings("unchecked")
        Map<String, Object> savedPost = (Map<String, Object>) response.getBody().get("post");
        Long savedPostId = ((Number) savedPost.get("id")).longValue();
        assertThat(savedPost.get("timePeriod")).isEqualTo("夜");
        assertThat(postRepository.findByDeletedFalseOrderByCreatedAtDesc()).hasSize(1);
        assertThat(jdbcTemplate.queryForObject(
                "select time_period from posts where id = ?", String.class, savedPostId))
                .isEqualTo("夜");

        jdbcTemplate.update("update posts set time_period = null where id = ?", savedPostId);
        assertThat(postRepository.fillMissingTimePeriods()).isEqualTo(1);
        assertThat(jdbcTemplate.queryForObject(
                "select time_period from posts where id = ?", String.class, savedPostId))
                .isEqualTo("全時間帯");
    }
}
