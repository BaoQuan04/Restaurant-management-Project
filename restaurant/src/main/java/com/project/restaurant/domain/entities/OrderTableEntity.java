package com.project.restaurant.domain.entities;

import com.fasterxml.jackson.annotation.JsonBackReference;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Entity
@Table(name = "order_table")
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


}
