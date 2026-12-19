package com.example.backend.controller;

import com.example.backend.entity.Post;
import com.example.backend.service.PostService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.security.Principal;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api")
public class PostController {

    private final PostService postService;

    public PostController(PostService postService) {
        this.postService = postService;
    }

    @GetMapping("/posts")
    public Map<String, Object> listPosts() {
        return postListResponse(postService.findAllVisible());
    }

    @GetMapping("/posts/viewport")
    public ResponseEntity<Map<String, Object>> listViewportPosts(
            @RequestParam double west,
            @RequestParam double south,
            @RequestParam double east,
            @RequestParam double north) {
        if (!Double.isFinite(west) || !Double.isFinite(east) || !Double.isFinite(south) || !Double.isFinite(north)
                || west < -180 || east > 180 || south < -90 || north > 90 || west > east || south > north) {
            return ResponseEntity.badRequest().body(Map.of("status", "error", "message", "Invalid map bounds"));
        }

        List<Post> candidates = postService.findVisibleInBounds(west, east, south, north, 501);
        boolean truncated = candidates.size() > 500;
        List<Post> visiblePosts = truncated ? candidates.subList(0, 500) : candidates;
        List<Map<String, Object>> posts = visiblePosts.stream()
                .map(this::toViewportPostResponse)
                .collect(Collectors.toList());

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("status", "ok");
        response.put("count", posts.size());
        response.put("truncated", truncated);
        response.put("posts", posts);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/my-posts")
    public Map<String, Object> listMyPosts(Principal principal) {
        return postListResponse(postService.findVisibleByUsername(principal.getName()));
    }

    private Map<String, Object> postListResponse(List<Post> sourcePosts) {
        List<Map<String, Object>> posts = sourcePosts.stream()
                .map(this::toPostResponse)
                .collect(Collectors.toList());

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("status", "ok");
        response.put("count", posts.size());
        response.put("posts", posts);
        return response;
    }

    private Map<String, Object> toPostResponse(Post post) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", post.getId());
        item.put("username", post.getUser().getUsername());
        item.put("emotion", post.getEmotion().getName());
        item.put("lat", post.getLatitude());
        item.put("lng", post.getLongitude());
        item.put("comment", post.getComment());
        item.put("locationName", post.getLocationName());
        item.put("municipality", post.getMunicipality());
        item.put("prefecture", post.getPrefecture());
        item.put("timePeriod", post.getTimePeriod());
        item.put("createdAt", post.getCreatedAt().toString());
        return item;
    }

    private Map<String, Object> toViewportPostResponse(Post post) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", post.getId());
        item.put("latitude", post.getLatitude());
        item.put("longitude", post.getLongitude());
        item.put("emotion_id", post.getEmotion().getId());
        item.put("emotion", post.getEmotion().getName());
        item.put("comment", post.getComment());
        item.put("location_name", post.getLocationName());
        item.put("created_at", post.getCreatedAt().toString());
        item.put("nickname", post.getUser().getNickname() == null || post.getUser().getNickname().isBlank()
                ? post.getUser().getUsername() : post.getUser().getNickname());
        return item;
    }

    @PostMapping("/posts")
    public ResponseEntity<Map<String, Object>> createPost(@RequestBody Map<String, Object> payload,
            Principal principal) {
        try {
            String username = principal.getName();
            String emotionName = String.valueOf(payload.getOrDefault("emotion", "happy"));
            double latitude = Double.parseDouble(String.valueOf(payload.getOrDefault("lat", 0.0)));
            double longitude = Double.parseDouble(String.valueOf(payload.getOrDefault("lng", 0.0)));
            String comment = String.valueOf(payload.getOrDefault("comment", ""));
            String locationName = String.valueOf(payload.getOrDefault("locationName", "unknown"));
            String municipality = payload.get("municipality") == null ? null : String.valueOf(payload.get("municipality"));
            String prefecture = payload.get("prefecture") == null ? null : String.valueOf(payload.get("prefecture"));
            Object submittedTimePeriod = payload.containsKey("timePeriod")
                    ? payload.get("timePeriod")
                    : payload.get("time_period");
            String timePeriod = submittedTimePeriod == null ? "全時間帯" : String.valueOf(submittedTimePeriod);

            Post saved = postService.createPost(username, emotionName, latitude, longitude, comment, locationName, municipality, prefecture, timePeriod);

            Map<String, Object> response = new LinkedHashMap<>();
            response.put("status", "ok");
            response.put("message", "post created");
            Map<String, Object> savedPost = new LinkedHashMap<>();
            savedPost.put("id", saved.getId());
            savedPost.put("username", saved.getUser().getUsername());
            savedPost.put("emotion", saved.getEmotion().getName());
            savedPost.put("lat", saved.getLatitude());
            savedPost.put("lng", saved.getLongitude());
            savedPost.put("comment", saved.getComment());
            savedPost.put("locationName", saved.getLocationName());
            savedPost.put("municipality", saved.getMunicipality() == null ? "" : saved.getMunicipality());
            savedPost.put("prefecture", saved.getPrefecture() == null ? "" : saved.getPrefecture());
            savedPost.put("timePeriod", saved.getTimePeriod());
            savedPost.put("createdAt", saved.getCreatedAt().toString());
            response.put("post", savedPost);

            return ResponseEntity.ok(response);
        } catch (Exception ex) {
            Map<String, Object> response = new LinkedHashMap<>();
            response.put("status", "error");
            response.put("message", ex.getMessage());
            return ResponseEntity.badRequest().body(response);
        }
    }

    @PutMapping("/posts/{postId}")
    public ResponseEntity<Map<String, Object>> updatePost(@PathVariable Long postId,
            @RequestBody Map<String, Object> payload, Principal principal) {
        try {
            String emotion = payload.get("emotion") == null ? null : String.valueOf(payload.get("emotion"));
            String comment = payload.get("comment") == null ? "" : String.valueOf(payload.get("comment"));
            Post updated = postService.updatePost(postId, principal.getName(), emotion, comment);
            return ResponseEntity.ok(Map.of("status", "ok", "post", toPostResponse(updated)));
        } catch (Exception ex) {
            Map<String, Object> response = new LinkedHashMap<>();
            response.put("status", "error");
            response.put("message", ex.getMessage());
            return ResponseEntity.badRequest().body(response);
        }
    }

    @DeleteMapping("/posts/{postId}")
    public ResponseEntity<Map<String, Object>> deletePost(@PathVariable Long postId, Principal principal) {
        try {
            postService.deletePost(postId, principal.getName());
            Map<String, Object> response = new LinkedHashMap<>();
            response.put("status", "ok");
            response.put("message", "post deleted");
            response.put("postId", postId);
            return ResponseEntity.ok(response);
        } catch (Exception ex) {
            Map<String, Object> response = new LinkedHashMap<>();
            response.put("status", "error");
            response.put("message", ex.getMessage());
            return ResponseEntity.badRequest().body(response);
        }
    }
}
