package com.project.restaurant.domain.dto;

import com.fasterxml.jackson.annotation.JsonBackReference;
import com.fasterxml.jackson.annotation.JsonManagedReference;
import com.project.restaurant.domain.entities.ReservationTableEntity;
import com.project.restaurant.domain.entities.UserEntity;
import com.project.restaurant.domain.enumEntity.ReservationStatus;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.Date;
import java.util.List;
import java.util.UUID;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class ReservationDto {

    private UUID reservationId;

    @NotNull(message = "RESERVATION_TIME_INVALID")
    @Future(message = "RESERVATION_TIME_INVALID")
    private LocalDateTime reservedDate;

    @NotNull(message = "INVALID_KEY")
    private LocalDateTime startTime;

    @NotNull(message = "INVALID_KEY")
    private LocalDateTime endTime;

    private LocalDateTime checkOutTime;

    @NotNull(message = "RESERVATION_GUESTS_INVALID")
    @Min(value = 1, message = "RESERVATION_GUESTS_INVALID")
    private Long numberOfGuests;

    @Size(max = 255, message = "INVALID_KEY")
    private String note;

    private Double depositAmount;

    private ReservationStatus reservationStatus;

    private UserDto user;

    @NotEmpty(message = "RESERVATION_TABLE_LIST_EMPTY")
    private List<ReservationTableDto> reservationTables;
}
