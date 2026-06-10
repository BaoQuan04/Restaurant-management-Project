package com.project.restaurant.services.impl;

import com.project.restaurant.domain.dto.request.ReservationStatusChangeRequest;
import com.project.restaurant.domain.entities.ReservationEntity;
import com.project.restaurant.domain.entities.ReservationTableEntity;
import com.project.restaurant.domain.entities.TableEntity;
import com.project.restaurant.domain.entities.UserEntity;
import com.project.restaurant.domain.enumEntity.ReservationStatus;
import com.project.restaurant.domain.enumEntity.TableStatus;
import com.project.restaurant.exception.AppException;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.repositories.OrderRepository;
import com.project.restaurant.repositories.ReservationRepository;
import com.project.restaurant.repositories.ReservationTableRepository;
import com.project.restaurant.repositories.TableRepository;
import com.project.restaurant.repositories.UserRepository;
import com.project.restaurant.services.ReservationService;
import jakarta.transaction.Transactional;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import java.util.ArrayList;
import java.util.stream.Collectors;
import java.util.stream.StreamSupport;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
@FieldDefaults(makeFinal = true, level = AccessLevel.PRIVATE)
@RequiredArgsConstructor
public class ReservationServiceImpl implements ReservationService {

    ReservationRepository reservationRepository;
    ReservationTableRepository reservationTableRepository;
    private final UserRepository userRepository;
    private final TableRepository tableRepository;
    private final OrderRepository orderRepository;

    @PreAuthorize("hasAnyRole('CUSTOMER', 'ADMIN')")
    @Override
    @Transactional
    public ReservationEntity createReservation(ReservationEntity reservationEntity) {
        var context = SecurityContextHolder.getContext();
        String userName = context.getAuthentication().getName();

        UserEntity user = userRepository.findByUserName(userName);

        if(user == null){
            throw new AppException(ErrorCode.USER_NOT_EXISTED);
        }

        if(Boolean.FALSE.equals(user.getValidToReserve())){
            throw new AppException(ErrorCode.CANNOT_RESERVED);
        }

        LocalDateTime startTime = reservationEntity.getStartTime();


        if (reservationEntity.getEndTime().isBefore(startTime)) {
            throw new AppException(ErrorCode.RESERVATION_TIME_INVALID);
        }
        LocalDateTime endTimeWithBuffer = reservationEntity.getEndTime().plusMinutes(10);

        List<UUID> tableIds = reservationEntity.getReservationTables().stream()
                .map(rt -> rt.getTable().getTableId()).toList();

        List<ReservationStatus> activeStatuses = List.of(
                ReservationStatus.PENDING,
                ReservationStatus.CONFIRMED,
                ReservationStatus.ARRIVED);

        if (reservationRepository.countOverlappingReservation(
                tableIds, startTime, endTimeWithBuffer, activeStatuses) > 0) {
            throw new AppException(ErrorCode.RESERVATION_CONFLICT);
        }

        // kiem tra so luong khach
        if (reservationEntity.getNumberOfGuests() <= 0) {
            throw new AppException(ErrorCode.RESERVATION_TABLE_CAPACITY_INSUFFICIENT);
        }

        //lay ban tu database
        List<TableEntity> dbTables = StreamSupport.stream(tableRepository.findAllById(tableIds).spliterator(), false).toList();
        if (dbTables.size() != tableIds.size()) {
            throw new AppException(ErrorCode.TABLE_NOT_EXISTED);
        }

        // [FIX BUG-1] Removed TABLE_IS_OCCUPIED check — a table may be currently occupied
        // but free at the requested future time slot. Time-conflict is already handled
        // correctly by countOverlappingReservation above.
        long maxSlot = 0L;
        for (TableEntity dbTable : dbTables) {
            maxSlot += dbTable.getMaxSlot();
        }

        if (reservationEntity.getNumberOfGuests() > maxSlot) {
            throw new AppException(ErrorCode.RESERVATION_TABLE_CAPACITY_INSUFFICIENT);
        }

        // cap nhat bang trung gian reservationTable
        reservationEntity.getReservationTables().forEach(rt -> {
            TableEntity matchedTable = dbTables.stream()
                    .filter(t -> t.getTableId().equals(rt.getTable().getTableId()))
                    .findFirst()
                    .orElseThrow(() -> new AppException(ErrorCode.TABLE_NOT_EXISTED));
            rt.setTable(matchedTable);
            rt.setReservation(reservationEntity);
        });
        reservationEntity.setReservationStatus(ReservationStatus.PENDING);
        user.setValidToReserve(false);
        reservationEntity.setUser(user);

        return reservationRepository.save(reservationEntity);

    }

    @Override
    public List<ReservationEntity> findAll() {
        return StreamSupport.stream(reservationRepository.findAll().spliterator(), false)
                .collect(Collectors.toList());
    }

    @Override
    public Page<ReservationEntity> findAllPaged(int page, int size) {
        return reservationRepository.findAll(
                PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "startTime"))
        );
    }

    @Override
    public ReservationEntity findOne(UUID reservationId) {
        return reservationRepository.findById(reservationId)
                .orElseThrow(() -> new AppException(ErrorCode.RESERVATION_NOT_EXISTED));
    }

    @Override
    @Transactional
    @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
    public ReservationEntity changeStatus(UUID reservationId, ReservationStatusChangeRequest request) {
        ReservationEntity reservationEntity = reservationRepository.findById(reservationId)
                .orElseThrow(() -> new AppException(ErrorCode.RESERVATION_NOT_EXISTED));

        ReservationStatus oldStatus = reservationEntity.getReservationStatus();
        ReservationStatus newStatus = request.getReservationStatus();

        // ── ADMIN: bypass toàn bộ state machine ──────────────────────────────────
        boolean isAdmin = org.springframework.security.core.context.SecurityContextHolder
                .getContext().getAuthentication().getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().contains("ADMIN"));

        if (isAdmin) {
            switch (newStatus) {
                case CONFIRMED -> reservationEntity.setReservationStatus(ReservationStatus.CONFIRMED);

                case ARRIVED -> {
                    reservationEntity.setReservationStatus(ReservationStatus.ARRIVED);
                    List<TableEntity> tables = reservationEntity.getReservationTables()
                            .stream().map(ReservationTableEntity::getTable).toList();
                    tables.forEach(t -> t.setTableStatus(TableStatus.OCCUPIED));
                    tableRepository.saveAll(tables);
                }

                case CANCELLED -> {
                    // Giải phóng bàn nếu khách đã ARRIVED
                    if (oldStatus == ReservationStatus.ARRIVED) {
                        List<TableEntity> tables = reservationEntity.getReservationTables()
                                .stream().map(ReservationTableEntity::getTable).toList();
                        tables.forEach(t -> t.setTableStatus(TableStatus.AVAILABLE));
                        tableRepository.saveAll(tables);
                    }
                    // Reset validToReserve nếu chưa phải terminal
                    if (oldStatus != ReservationStatus.CANCELLED
                            && oldStatus != ReservationStatus.COMPLETED
                            && oldStatus != ReservationStatus.NO_SHOW) {
                        userRepository.findById(reservationEntity.getUser().getUserID())
                                .ifPresent(u -> { u.setValidToReserve(true); userRepository.save(u); });
                    }
                    reservationEntity.setReservationStatus(ReservationStatus.CANCELLED);
                }

                case COMPLETED -> {
                    reservationEntity.setReservationStatus(ReservationStatus.COMPLETED);
                    reservationEntity.setCheckOutTime(java.time.LocalDateTime.now());
                    List<TableEntity> tables = reservationEntity.getReservationTables()
                            .stream().map(ReservationTableEntity::getTable).toList();
                    tables.forEach(t -> t.setTableStatus(TableStatus.AVAILABLE));
                    tableRepository.saveAll(tables);
                    userRepository.findById(reservationEntity.getUser().getUserID())
                            .ifPresent(u -> { u.setValidToReserve(true); userRepository.save(u); });
                }

                case NO_SHOW -> {
                    reservationEntity.setReservationStatus(ReservationStatus.NO_SHOW);
                    List<TableEntity> tables = reservationEntity.getReservationTables()
                            .stream().map(ReservationTableEntity::getTable).toList();
                    tables.forEach(t -> t.setTableStatus(TableStatus.AVAILABLE));
                    tableRepository.saveAll(tables);
                    userRepository.findById(reservationEntity.getUser().getUserID())
                            .ifPresent(u -> { u.setValidToReserve(true); userRepository.save(u); });
                }

                default -> reservationEntity.setReservationStatus(newStatus);
            }
            return reservationRepository.save(reservationEntity);
        }

        // ── CUSTOMER: state machine chuẩn ────────────────────────────────────────
        if(newStatus == ReservationStatus.CONFIRMED){
            if(oldStatus == ReservationStatus.PENDING){
                reservationEntity.setReservationStatus(ReservationStatus.CONFIRMED);
            }
            else throw new AppException(ErrorCode.RESERVATION_STATUS_INVALID);
        }
        else if(newStatus == ReservationStatus.ARRIVED){
            if(oldStatus == ReservationStatus.CONFIRMED){
                reservationEntity.setReservationStatus(ReservationStatus.ARRIVED);
                List<TableEntity> arrivedTables = reservationEntity.getReservationTables()
                        .stream().map(ReservationTableEntity::getTable).toList();
                arrivedTables.forEach(t -> t.setTableStatus(TableStatus.OCCUPIED));
                tableRepository.saveAll(arrivedTables);
            }
            else throw new AppException(ErrorCode.RESERVATION_STATUS_INVALID);
        }
        else if(newStatus == ReservationStatus.CANCELLED){
                handleCancelled(reservationEntity, oldStatus);
        }
        else throw new AppException(ErrorCode.RESERVATION_STATUS_INVALID);

        return reservationRepository.save(reservationEntity);
    }


    private void handleCancelled(ReservationEntity reservationEntity, ReservationStatus oldStatus){
        var auth = SecurityContextHolder.getContext().getAuthentication();
        boolean isAdmin = auth != null && auth.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().contains("ADMIN"));

        if(oldStatus == ReservationStatus.PENDING ||
                oldStatus == ReservationStatus.CONFIRMED
        ){
            // không cho phép hủy nếu trước 2 tiếng bắt đầu trong lịch đặt bàn (trừ ADMIN)
            if(!isAdmin && LocalDateTime.now().isAfter(reservationEntity.getStartTime().minusHours(2))){
                throw new AppException(ErrorCode.RESERVATION_CANNOT_CANCEL);
            }

            reservationEntity.getUser().setValidToReserve(true);
            reservationEntity.setReservationStatus(ReservationStatus.CANCELLED);


        }
        else throw new AppException(ErrorCode.RESERVATION_STATUS_INVALID);


    }

    @Override
    public void freeTable(ReservationEntity reservationEntity){

            List<ReservationTableEntity> reservationTableEntities = reservationEntity.getReservationTables();
            if(reservationTableEntities == null || reservationTableEntities.isEmpty()){
                throw new AppException(ErrorCode.RESERVATION_TABLE_NOT_EXISTED);
            }

            // Khách đã ăn xong và rời bàn → mở khoá cho user đặt bàn lần tiếp theo
            reservationEntity.getUser().setValidToReserve(true);

            List<TableEntity> tableEntities = reservationTableEntities.stream()
                    .map(t -> t.getTable()).toList();

            if(tableEntities == null || tableEntities.isEmpty()){
                throw  new AppException(ErrorCode.TABLE_NOT_EXISTED);
            }

            for(TableEntity table : tableEntities){
                table.setTableStatus(TableStatus.AVAILABLE);
            }

            tableRepository.saveAll(tableEntities);
    }

    @Override
    @PreAuthorize("hasAnyRole('CUSTOMER', 'ADMIN')")
    public List<ReservationEntity> getMyReservations() {
        var context = SecurityContextHolder.getContext();
        String userName = context.getAuthentication().getName();
        return reservationRepository.findByUser_UserName(userName);
    }

    @Override
    @PreAuthorize("hasAnyRole('CUSTOMER', 'ADMIN')")
    public Page<ReservationEntity> getMyReservationsPaged(int page, int size, String sortDir,
                                                           String fromDate, String toDate,
                                                           com.project.restaurant.domain.enumEntity.ReservationStatus status) {
        var context = SecurityContextHolder.getContext();
        String userName = context.getAuthentication().getName();

        Sort sort = "asc".equalsIgnoreCase(sortDir)
                ? Sort.by(Sort.Direction.ASC,  "startTime")
                : Sort.by(Sort.Direction.DESC, "startTime");

        java.time.LocalDateTime from = (fromDate != null && !fromDate.isBlank())
                ? java.time.LocalDate.parse(fromDate).atStartOfDay() : null;
        java.time.LocalDateTime to = (toDate != null && !toDate.isBlank())
                ? java.time.LocalDate.parse(toDate).atTime(23, 59, 59) : null;

        return reservationRepository.findByUserNamePaged(
                userName, status,
                from != null, from != null ? from : java.time.LocalDateTime.of(2000, 1, 1, 0, 0),
                to   != null, to   != null ? to   : java.time.LocalDateTime.of(2099, 12, 31, 23, 59),
                PageRequest.of(page, size, sort));
    }

    @Override
    @PreAuthorize("hasAnyRole('CUSTOMER', 'ADMIN')")
    public List<ReservationEntity> getByTableNameAndDate(String tableName, LocalDate date) {
        List<ReservationStatus> excludedStatuses = List.of(ReservationStatus.CANCELLED);
        List<ReservationEntity> result = new ArrayList<>(reservationRepository.findByTableNameAndDate(
                tableName,
                date.atStartOfDay(),
                date.plusDays(1).atStartOfDay(),
                excludedStatuses
        ));
        // Luôn kèm reservation ARRIVED (nếu có) — khách có thể đang ngồi
        // từ ngày hôm qua hoặc quá giờ endTime dự kiến
        reservationRepository.findArrivedByTableName(tableName).ifPresent(arrived -> {
            boolean alreadyIncluded = result.stream()
                    .anyMatch(r -> r.getReservationId().equals(arrived.getReservationId()));
            if (!alreadyIncluded) result.add(arrived);
        });
        return result;
    }

    /**
     * [ADMIN] Xóa vĩnh viễn một reservation.
     * - Nếu ARRIVED: giải phóng các bàn về AVAILABLE.
     * - Nếu chưa phải terminal (CANCELLED/COMPLETED/NO_SHOW): reset validToReserve.
     * - Null FK reservation_id trong các order liên kết để tránh constraint violation.
     */
    @Override
    @Transactional
    @org.springframework.security.access.prepost.PreAuthorize("hasRole('ADMIN')")
    public void deleteReservation(UUID reservationId) {
        ReservationEntity reservation = reservationRepository.findById(reservationId)
                .orElseThrow(() -> new AppException(ErrorCode.RESERVATION_NOT_EXISTED));

        ReservationStatus status = reservation.getReservationStatus();

        // Giải phóng bàn nếu khách đang ngồi
        if (status == ReservationStatus.ARRIVED) {
            List<TableEntity> tables = reservation.getReservationTables()
                    .stream().map(rt -> rt.getTable()).toList();
            tables.forEach(t -> t.setTableStatus(TableStatus.AVAILABLE));
            tableRepository.saveAll(tables);
        }

        // Reset validToReserve nếu chưa kết thúc
        boolean isTerminal = status == ReservationStatus.CANCELLED
                || status == ReservationStatus.COMPLETED
                || status == ReservationStatus.NO_SHOW;
        if (!isTerminal) {
            userRepository.findById(reservation.getUser().getUserID())
                    .ifPresent(u -> { u.setValidToReserve(true); userRepository.save(u); });
        }

        // Null FK trong orders liên kết để tránh foreign-key constraint khi xóa
        orderRepository.findByReservation_ReservationId(reservationId)
                .forEach(o -> { o.setReservation(null); orderRepository.save(o); });

        reservationRepository.delete(reservation);
    }

}
