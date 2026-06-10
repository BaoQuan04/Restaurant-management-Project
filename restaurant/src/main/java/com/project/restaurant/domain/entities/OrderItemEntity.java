package com.project.restaurant.domain.entities;

import com.fasterxml.jackson.annotation.JsonBackReference;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.SQLDelete;
import org.hibernate.annotations.SQLRestriction;
import org.springframework.stereotype.Component;

import java.util.UUID;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
@Entity
@Table(name = "order_items")
@SQLDelete(sql = "UPDATE order_items SET is_deleted = extract(epoch from now()) * 1000 WHERE order_item_id = ?")
@SQLRestriction("is_deleted = 0")
public class OrderItemEntity {

    @Id
    @Column(name = "order_item_id", nullable = false)
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID orderItemId;

    @Column(name = "note")
    private String note;

    @Column(name = "price_in_purchase")
    private Double priceInPurchase;

    @Column(name = "quantity")
    private Long quantity;

    @ManyToOne
    @JoinColumn(name = "product_id")
    private ProductEntity product;

    @ManyToOne
    @JoinColumn(name = "order_id")
    @JsonBackReference("order-items")
    private OrderEntity order;

    @Builder.Default
    @Column(name = "is_deleted", nullable = false, columnDefinition = "bigint default 0")
    private Long isDeleted = 0L;
}
