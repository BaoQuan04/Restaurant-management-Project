package com.project.restaurant.domain.entities;

import com.fasterxml.jackson.annotation.JsonBackReference;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;


@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
@Entity
@Table(name = "reviews")
public class ReviewEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID reviewId;

    @Column(name = "title")
    private String title;

    @Column(name = "comment")
    private String comment;

    @Column(name = "image_url")
    private String imageUrl;

    // Số sao đánh giá (1-5). ddl-auto=update tự thêm cột khi restart
    @Column(name = "rating")
    private Integer rating;

//    @ManyToOne
//    @JoinColumn(name = "product_id", nullable = false)
//    @JsonBackReference
//    private ProductEntity product;

    @ManyToOne
    @JoinColumn(name = "user_id", nullable = false)
    @JsonBackReference
    private UserEntity userEntity;


}
