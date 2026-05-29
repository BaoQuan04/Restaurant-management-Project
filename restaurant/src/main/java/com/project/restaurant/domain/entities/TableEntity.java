package com.project.restaurant.domain.entities;

import com.fasterxml.jackson.annotation.JsonBackReference;
import com.fasterxml.jackson.annotation.JsonManagedReference;
import com.project.restaurant.domain.dto.OrderTableDto;
import com.project.restaurant.domain.enumEntity.TableStatus;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.UUID;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
@Entity
@Table(name = "tables")
public class TableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "table_id")
    private UUID tableId;

    @Column(name = "max_slot")
    private Long maxSlot;

    @Column(name = "table_name", unique = true)
    private String tableName;

    @Column(name = "table_status")
    @Enumerated(EnumType.STRING)
    private TableStatus tableStatus;

    @ManyToOne
    @JoinColumn(name = "table_type_id")
    private TableTypeEntity tableType;

    @OneToMany(mappedBy = "table", cascade = CascadeType.ALL)
    @JsonManagedReference("table-order-tables")
    private List<OrderTableEntity> orderTables;

    @OneToMany(mappedBy = "table")
    @JsonManagedReference("table-mapping")
    private List<ReservationTableEntity> reservationTableEntities;
}
