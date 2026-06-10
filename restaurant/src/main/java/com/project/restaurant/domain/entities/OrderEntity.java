package com.project.restaurant.domain.entities;


import com.fasterxml.jackson.annotation.JsonBackReference;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonManagedReference;
import com.project.restaurant.domain.enumEntity.OrderStatus;
import jakarta.persistence.*;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.SQLDelete;
import org.hibernate.annotations.SQLRestriction;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
@Entity
@Table(name = "orders")
@SQLDelete(sql = "UPDATE orders SET is_deleted = extract(epoch from now()) * 1000 WHERE order_id = ?")
@SQLRestriction("is_deleted = 0")
public class OrderEntity {

    @Id
    @Column(name = "order_id")
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID orderId;

    @Column(name = "total_price")
    @NotNull(message = "TOTAL_PRICE_INVALID")
    @Min(0)
    private Double totalPrice;

    @Column(name = "order_status")
    @Enumerated(EnumType.STRING)
    private OrderStatus orderStatus;

    @Column(name = "created_at", updatable = false)
    @CreationTimestamp
    private LocalDateTime createdAt;

    @ManyToOne
    @JoinColumn(name = "user_id")
    @JsonBackReference("orders")
    @NotNull(message = "ORDER_USER_INVALID")
    private UserEntity user;

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL)
    @JsonManagedReference("order-items")
    private List<OrderItemEntity> items;

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL)
    @JsonManagedReference("order-table")
    private List<OrderTableEntity> orderTables;

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL)
    @JsonManagedReference("order-transactions")
    private List<TransactionEntity> transactions;

    // FK tùy chọn (nullable): null với walk-in order, có giá trị khi order được tạo
    // từ một reservation. Dùng LAZY để tránh N+1 khi load danh sách order.
    // @JsonIgnore vì DTO chỉ expose reservationId, không expose toàn bộ entity con.
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reservation_id")
    @JsonIgnore
    private ReservationEntity reservation;

    @Builder.Default
    @Column(name = "is_deleted", nullable = false, columnDefinition = "bigint default 0")
    private Long isDeleted = 0L;
}
