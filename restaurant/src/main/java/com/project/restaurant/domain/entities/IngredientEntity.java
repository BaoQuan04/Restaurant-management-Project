package com.project.restaurant.domain.entities;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.SQLDelete;
import org.hibernate.annotations.SQLRestriction;

import java.util.Date;
import java.util.UUID;

@AllArgsConstructor
@NoArgsConstructor
@Data
@Builder
@Entity
@Table(name = "ingredients")
@SQLDelete(sql = "UPDATE ingredients SET is_deleted = extract(epoch from now()) * 1000 WHERE ingredient_id = ?")
@SQLRestriction("is_deleted = 0")
public class IngredientEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "ingredient_id")
    private UUID ingredientId;

    @Column(name = "name")
    private String name;

    @Column(name = "quantity")
    private Double quantity;

    @Column(name = "created_date")
    private Date createdDate;

    @Builder.Default
    @Column(name = "is_deleted", nullable = false, columnDefinition = "bigint default 0")
    private Long isDeleted = 0L;

}
