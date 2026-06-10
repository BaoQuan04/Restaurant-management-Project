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
import org.hibernate.annotations.SQLDelete;
import org.hibernate.annotations.SQLRestriction;

import java.util.List;
import java.util.UUID;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
@Entity
@Table(name = "tables", uniqueConstraints = {
        @UniqueConstraint(name = "uk_table_name_is_deleted", columnNames = {"table_name", "is_deleted"})
})
@SQLDelete(sql = "UPDATE tables SET is_deleted = extract(epoch from now()) * 1000 WHERE table_id = ?")
@SQLRestriction("is_deleted = 0")
public class TableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "table_id")
    private UUID tableId;

    @Column(name = "max_slot")
    private Long maxSlot;

    @Column(name = "table_name")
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

    @Builder.Default
    @Column(name = "is_deleted", nullable = false, columnDefinition = "bigint default 0")
    private Long isDeleted = 0L;
}
