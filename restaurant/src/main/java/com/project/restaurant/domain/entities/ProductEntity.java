package com.project.restaurant.domain.entities;

import com.fasterxml.jackson.annotation.JsonBackReference;
import com.fasterxml.jackson.annotation.JsonManagedReference;
import com.project.restaurant.domain.enumEntity.ProductStatus;
import com.project.restaurant.domain.enumEntity.ProductUnit;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.SQLDelete;
import org.hibernate.annotations.SQLRestriction;

import java.util.List;
import java.util.UUID;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
@Entity
@Table(name = "products")
@SQLDelete(sql = "UPDATE products SET is_deleted = extract(epoch from now()) * 1000 WHERE product_id = ?")
@SQLRestriction("is_deleted = 0")
public class ProductEntity {

    @GeneratedValue(strategy = GenerationType.UUID)
    @Id
    @Column(name = "product_id")
    private UUID productId;

    @Column(name = "name",length = 50, nullable = false)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(name = "unit",nullable = false)
    private ProductUnit unitName;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    private ProductStatus status;

    @Column(name = "image_url",nullable = false)
    private String imageUrl;

    @Column(name = "price",nullable = false)
    private Double price;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @ManyToOne
    @JoinColumn(name = "category_id")
    private CategoryEntity category;

//    @OneToMany(mappedBy = "product")
//    @JsonManagedReference("products-reivews")
//    private List<ReviewEntity> reviews;

    @OneToMany(mappedBy = "product",cascade = CascadeType.ALL,orphanRemoval = true)
    @JsonManagedReference("product-ingredients")
    private List<ProductIngredientEntity> productIngredients;

    @Builder.Default
    @Column(name = "is_deleted", nullable = false, columnDefinition = "bigint default 0")
    private Long isDeleted = 0L;
}
