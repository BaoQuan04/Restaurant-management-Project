package com.project.restaurant.domain.entities;

import com.fasterxml.jackson.annotation.JsonBackReference;
import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.SQLDelete;
import org.hibernate.annotations.SQLRestriction;

import java.util.UUID;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
@Entity
@Table(name = "recipes")
@SQLDelete(sql = "UPDATE recipes SET is_deleted = extract(epoch from now()) * 1000 WHERE recipe_id = ?")
@SQLRestriction("is_deleted = 0")
public class ProductIngredientEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "recipe_id")
    private UUID recipeId;

    @ManyToOne
    @JoinColumn(name = "product_id")
    @JsonBackReference("product-ingredients")
    private ProductEntity product;

    @ManyToOne
    @JoinColumn(name = "ingredient_id")
    private IngredientEntity ingredient;

    @Column(name = "required_amount")
    private Double requiredAmount;

    @Builder.Default
    @Column(name = "is_deleted", nullable = false, columnDefinition = "bigint default 0")
    private Long isDeleted = 0L;

}
