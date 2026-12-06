package com.example.backend.controller;

import com.example.backend.service.AreaRankingService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/analysis")
public class AreaRankingController {

    private final AreaRankingService areaRankingService;

    public AreaRankingController(AreaRankingService areaRankingService) {
        this.areaRankingService = areaRankingService;
    }

    @GetMapping("/area-ranking")
    public Map<String, Object> getAreaRanking(
            @RequestParam(required = false, defaultValue = "") String prefecture,
            @RequestParam(required = false, defaultValue = "") String municipalityType,
            @RequestParam(required = false, defaultValue = "") String emotion,
            @RequestParam(required = false, defaultValue = "5") int limit
    ) {
        return areaRankingService.aggregate(prefecture, municipalityType, emotion, limit);
    }
}
