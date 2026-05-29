package com.project.restaurant.services;

import com.project.restaurant.domain.dto.request.ReservationStatusChangeRequest;
import com.project.restaurant.domain.entities.ReservationEntity;
import jakarta.validation.Valid;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public interface ReservationService {
    ReservationEntity createReservation(ReservationEntity reservationEntity);

    List<ReservationEntity> findAll();

    ReservationEntity findOne(UUID reservationId);

    ReservationEntity changeStatus(UUID reservationId, @Valid ReservationStatusChangeRequest request);

    void freeTable(ReservationEntity reservationEntity);

    List<ReservationEntity> getMyReservations();

    List<ReservationEntity> getByTableNameAndDate(String tableName, LocalDate date);
}
