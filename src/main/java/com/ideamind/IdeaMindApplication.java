package com.ideamind;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
@MapperScan("com.ideamind.mapper")
public class IdeaMindApplication {

    public static void main(String[] args) {
        SpringApplication.run(IdeaMindApplication.class, args);
    }
}
