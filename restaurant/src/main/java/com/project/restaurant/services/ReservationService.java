package com.project.restaurant.services;

import com.project.restaurant.domain.dto.request.ReservationStatusChangeRequest;
import com.project.restaurant.domain.entities.ReservationEntity;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public interface ReservationService {
    ReservationEntity createReservation(ReservationEntity reservationEntity);

    List<ReservationEntity> findAll();

    Page<ReservationEntity> findAllPaged(int page, int size);

    ReservationEntity findOne(UUID reservationId);

    ReservationEntity changeStatus(UUID reservationId, @Valid ReservationStatusChangeRequest request);

    void freeTable(ReservationEntity reservationEntity);

    List<ReservationEntity> getMyReservations();

    Page<ReservationEntity> getMyReservationsPaged(int page, int size, String sortDir,
                                                    String fromDate, String toDate,
                                                    com.project.restaurant.domain.enumEntity.ReservationStatus status);

    List<ReservationEntity> getByTableNameAndDate(String tableName, LocalDate date);

    /**
     * [ADMIN] Xóa vĩnh viễn một reservation (dọn side-effects trước khi xóa).
     */
    void deleteReservation(UUID reservationId);
}
