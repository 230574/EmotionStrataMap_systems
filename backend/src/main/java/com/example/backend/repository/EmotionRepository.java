package com.example.backend.repository;

import com.example.backend.entity.Emotion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

@Repository
public interface EmotionRepository extends JpaRepository<Emotion, Long> {
    Optional<Emotion> findByName(String name);

    @Modifying
    @Transactional
    @Query(value = "INSERT INTO emotions (name, display_name, icon_color) VALUES (:name, :displayName, :iconColor) ON CONFLICT (name) DO NOTHING", nativeQuery = true)
    void insertIfAbsent(@Param("name") String name,
                        @Param("displayName") String displayName,
                        @Param("iconColor") String iconColor);
}
