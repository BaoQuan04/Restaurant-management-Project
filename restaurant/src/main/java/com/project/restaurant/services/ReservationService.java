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

    /**
     * Lấy reservation của user hiện tại có phân trang, lọc ngày, và sắp xếp.
     * @param page       trang (0-indexed)
     * @param size       số item mỗi trang
     * @param date       lọc theo ngày đặt (null = không lọc)
     * @param sortDir    "asc" = cũ nhất trước, "desc" = mới nhất trước
     */
    Page<ReservationEntity> getMyReservationsPaged(int page, int size, LocalDate date, String sortDir);

    List<ReservationEntity> getByTableNameAndDate(String tableName, LocalDate date);
}
