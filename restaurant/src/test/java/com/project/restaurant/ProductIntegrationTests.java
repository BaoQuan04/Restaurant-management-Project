package com.project.restaurant;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest
public class ProductIntegrationTests {

    private ObjectMapper objectMapper;

    @Autowired
    public ProductIntegrationTests(ObjectMapper objectMapper){
        this.objectMapper = objectMapper;
    }

    @Test
    public void testThatCreateProductReturnHttp201(){

    }

}
