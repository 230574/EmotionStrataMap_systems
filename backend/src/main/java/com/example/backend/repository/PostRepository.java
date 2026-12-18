package com.example.backend.repository;

import com.example.backend.entity.Post;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Repository
public interface PostRepository extends JpaRepository<Post, Long> {
    List<Post> findByDeletedFalseOrderByCreatedAtDesc();
    Page<Post> findByDeletedFalse(Pageable pageable);
    List<Post> findByUser_UsernameAndDeletedFalseOrderByCreatedAtDesc(String username);
    Optional<Post> findByIdAndUser_UsernameAndDeletedFalse(Long id, String username);
    List<Post> findByEmotion_Id(Long emotionId);

    @Modifying
    @Transactional
    @Query("update Post p set p.timePeriod = '全時間帯' where p.timePeriod is null or trim(p.timePeriod) = ''")
    int fillMissingTimePeriods();
}
