package com.example.backend.service;

import com.example.backend.repository.PostRepository;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

@Component
public class PostTimePeriodBackfill implements ApplicationRunner {

    private final PostRepository postRepository;

    public PostTimePeriodBackfill(PostRepository postRepository) {
        this.postRepository = postRepository;
    }

    @Override
    public void run(ApplicationArguments args) {
        postRepository.fillMissingTimePeriods();
    }
}
