package com.example.backend.config;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.Statement;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.session.jdbc.config.annotation.web.http.EnableJdbcHttpSession;

@Configuration
@EnableJdbcHttpSession(tableName = "USER_SESSIONS")
public class JdbcSessionConfig {

    @Bean
    public org.springframework.beans.factory.InitializingBean createJdbcSessionTables(DataSource dataSource) {
        return () -> {
            try (Connection connection = dataSource.getConnection(); Statement statement = connection.createStatement()) {
                statement.execute("CREATE TABLE IF NOT EXISTS USER_SESSIONS ("
                        + "PRIMARY_ID CHAR(36) NOT NULL PRIMARY KEY, SESSION_ID CHAR(36) NOT NULL UNIQUE, "
                        + "CREATION_TIME BIGINT NOT NULL, LAST_ACCESS_TIME BIGINT NOT NULL, "
                        + "MAX_INACTIVE_INTERVAL INT NOT NULL, EXPIRY_TIME BIGINT NOT NULL, PRINCIPAL_NAME VARCHAR(100))");
                statement.execute("CREATE INDEX IF NOT EXISTS USER_SESSIONS_IX2 ON USER_SESSIONS (PRINCIPAL_NAME)");
                statement.execute("CREATE TABLE IF NOT EXISTS USER_SESSIONS_ATTRIBUTES ("
                        + "SESSION_PRIMARY_ID CHAR(36) NOT NULL, ATTRIBUTE_NAME VARCHAR(200) NOT NULL, "
                        + "ATTRIBUTE_BYTES BYTEA NOT NULL, PRIMARY KEY (SESSION_PRIMARY_ID, ATTRIBUTE_NAME), "
                        + "FOREIGN KEY (SESSION_PRIMARY_ID) REFERENCES USER_SESSIONS (PRIMARY_ID) ON DELETE CASCADE)");
            }
        };
    }
}
