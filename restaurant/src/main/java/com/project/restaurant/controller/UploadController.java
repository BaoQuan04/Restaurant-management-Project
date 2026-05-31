package com.project.restaurant.controller;

import com.project.restaurant.domain.dto.response.ApiResponse;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.services.CloudinaryService;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;

@RestController
public class UploadController {

    private final CloudinaryService cloudinaryService;

    public UploadController(CloudinaryService cloudinaryService) {
        this.cloudinaryService = cloudinaryService;
    }

    @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
    @PostMapping(path = "/upload/image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<String>> uploadImage(
            @RequestParam("file") MultipartFile file
    ) {
        if (file.isEmpty()) {
            return new ResponseEntity<>(ApiResponse.<String>builder()
                    .code(400)
                    .message("File is empty")
                    .build(),
                    HttpStatus.BAD_REQUEST);
        }

        String contentType = file.getContentType();
        if (contentType == null || !contentType.startsWith("image/")) {
            return new ResponseEntity<>(ApiResponse.<String>builder()
                    .code(400)
                    .message("Only image files are allowed")
                    .build(),
                    HttpStatus.BAD_REQUEST);
        }

        try {
            String imageUrl = cloudinaryService.uploadFile(file);
            return new ResponseEntity<>(ApiResponse.<String>builder()
                    .code(ErrorCode.SUCCESS.getCode())
                    .message(ErrorCode.SUCCESS.getMessage())
                    .result(imageUrl)
                    .build(),
                    HttpStatus.OK);
        } catch (IOException e) {
            return new ResponseEntity<>(ApiResponse.<String>builder()
                    .code(500)
                    .message("Failed to upload image: " + e.getMessage())
                    .build(),
                    HttpStatus.INTERNAL_SERVER_ERROR);
        }
    }
}
