package com.example.backend.service;

import com.example.backend.entity.User;
import com.example.backend.repository.UserRepository;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class AuthService {

    private static final int MAX_FAILED_ATTEMPTS = 5;
    private static final long LOCK_MILLIS = 15 * 60 * 1000L;
    private final ConcurrentHashMap<String, FailureState> loginFailures = new ConcurrentHashMap<>();
    private record FailureState(int count, Instant lockedUntil) {}

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public AuthService(UserRepository userRepository) {
        this.userRepository = userRepository;
        this.passwordEncoder = new BCryptPasswordEncoder();
    }

    @Transactional
    public User register(String username, String nickname, String email, String rawPassword) {
        if (username == null || username.isBlank()) {
            throw new IllegalArgumentException("username is required");
        }
        if (rawPassword == null || rawPassword.length() < 8) {
            throw new IllegalArgumentException("password must be at least 8 characters");
        }
        if (nickname == null || nickname.isBlank()) throw new IllegalArgumentException("nickname is required");
        if (email == null || email.isBlank()) throw new IllegalArgumentException("email is required");
        if (userRepository.findByUsername(username).isPresent()) {
            throw new IllegalArgumentException("username already exists");
        }

        User user = new User();
        user.setUsername(username);
        user.setNickname(nickname);
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(rawPassword));
        user.setRole("USER");
        user.setDeleted(false);
        return userRepository.save(user);
    }

    public User login(String username, String rawPassword) {
        String key = username == null ? "" : username.trim().toLowerCase();
        FailureState current = loginFailures.get(key);
        if (current != null && current.lockedUntil() != null && current.lockedUntil().isAfter(Instant.now())) {
            throw new LoginLockedException("Login is temporarily locked. Try again in 15 minutes.");
        }
        User user = userRepository.findByUsername(username).orElse(null);
        if (user == null || user.isDeleted()
                || rawPassword == null || !passwordEncoder.matches(rawPassword, user.getPasswordHash())) {
            loginFailures.compute(key, (ignored, state) -> {
                int count = state == null || state.lockedUntil() != null ? 1 : state.count() + 1;
                return new FailureState(count, count >= MAX_FAILED_ATTEMPTS
                        ? Instant.now().plusMillis(LOCK_MILLIS) : null);
            });
            throw new IllegalArgumentException("\u30e6\u30fc\u30b6\u30fc\u540d\u307e\u305f\u306f\u30d1\u30b9\u30ef\u30fc\u30c9\u304c\u6b63\u3057\u304f\u3042\u308a\u307e\u305b\u3093");
        }
        loginFailures.remove(key);
        return user;
    }

    public static class LoginLockedException extends RuntimeException {
        public LoginLockedException(String message) { super(message); }
    }
}
