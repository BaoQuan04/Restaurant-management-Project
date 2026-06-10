package com.project.restaurant.domain.entities;

import com.fasterxml.jackson.annotation.JsonBackReference;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.SQLDelete;
import org.hibernate.annotations.SQLRestriction;

import java.util.UUID;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Entity
@Table(name = "order_table")
@SQLDelete(sql = "UPDATE order_table SET is_deleted = extract(epoch from now()) * 1000 WHERE orderTableId = ?")
@SQLRestriction("is_deleted = 0")
public class OrderTableEntity {

    @Id
    @Column(name = "orderTableId")
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID orderTableId;

    @ManyToOne
    @JoinColumn(name = "table_id")
    @JsonBackReference("table-order-tables")
    private TableEntity table;

    @ManyToOne
    @JoinColumn(name = "order_id")
    @JsonBackReference("order-table")
    private OrderEntity order;

    @Builder.Default
    @Column(name = "is_deleted", nullable = false, columnDefinition = "bigint default 0")
    private Long isDeleted = 0L;

}
