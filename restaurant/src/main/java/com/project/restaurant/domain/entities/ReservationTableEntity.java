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
@AllArgsConstructor
@NoArgsConstructor
@Builder
@Entity
@Table(name = "reservation_table")
@SQLDelete(sql = "UPDATE reservation_table SET is_deleted = extract(epoch from now()) * 1000 WHERE reservation_table_id = ?")
@SQLRestriction("is_deleted = 0")
public class ReservationTableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name =  "reservation_table_id")
    private UUID reservationTableId;

    @JoinColumn(name = "reservation_id")
    @ManyToOne
    @JsonBackReference("reservation-mapping")
    private ReservationEntity reservation;

    @JoinColumn(name = "table_id")
    @ManyToOne
    @JsonBackReference("table-mapping")
    private TableEntity table;

    @Builder.Default
    @Column(name = "is_deleted", nullable = false, columnDefinition = "bigint default 0")
    private Long isDeleted = 0L;

}
