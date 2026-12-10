package com.example.backend.repository;

import com.example.backend.entity.Post;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Repository
public interface PostRepository extends JpaRepository<Post, Long> {
    List<Post> findByDeletedFalseOrderByCreatedAtDesc();
    List<Post> findByEmotion_Id(Long emotionId);

    @Modifying
    @Transactional
    @Query("update Post p set p.timePeriod = '全時間帯' where p.timePeriod is null or trim(p.timePeriod) = ''")
    int fillMissingTimePeriods();
}
