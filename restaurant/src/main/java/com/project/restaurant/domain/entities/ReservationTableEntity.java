package com.project.restaurant.domain.entities;

import com.fasterxml.jackson.annotation.JsonBackReference;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
@Entity
@Table(name = "reservation_table")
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

}
