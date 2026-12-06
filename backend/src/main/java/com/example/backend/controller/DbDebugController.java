package com.example.backend.controller;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/debug")
public class DbDebugController {

    private final JdbcTemplate jdbcTemplate;

    public DbDebugController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping("/database")
    public Map<String, Object> databaseInfo() {
        String database = jdbcTemplate.queryForObject("select current_database()", String.class);
        String schema = jdbcTemplate.queryForObject("select current_schema()", String.class);
        Integer postCount = jdbcTemplate.queryForObject("select count(*) from public.posts", Integer.class);

        List<String> postColumns = jdbcTemplate.query(
                """
                select column_name
                from information_schema.columns
                where table_schema = 'public' and table_name = 'posts'
                order by ordinal_position
                """,
                (rs, rowNum) -> rs.getString("column_name")
        );

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("database", database);
        response.put("schema", schema);
        response.put("postCount", postCount);
        response.put("postColumns", postColumns);
        return response;
    }
}