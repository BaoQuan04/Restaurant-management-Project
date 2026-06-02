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
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import java.util.ArrayList;
import java.util.Comparator;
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

        long maxSlot = 0L;
        for (TableEntity dbTable : dbTables) {
            if(dbTable.getTableStatus() == TableStatus.OCCUPIED){
                throw new AppException(ErrorCode.TABLE_IS_OCCUPIED);
            }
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
        List<ReservationEntity> all = StreamSupport
                .stream(reservationRepository.findAll().spliterator(), false)
                .sorted(Comparator.comparing(ReservationEntity::getStartTime, Comparator.reverseOrder()))
                .collect(Collectors.toList());
        int start = page * size;
        int end = Math.min(start + size, all.size());
        List<ReservationEntity> content = start >= all.size() ? new ArrayList<>() : all.subList(start, end);
        return new PageImpl<>(content, PageRequest.of(page, size), all.size());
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

        if(newStatus == ReservationStatus.CONFIRMED){
            if(oldStatus == ReservationStatus.PENDING){
                reservationEntity.setReservationStatus(ReservationStatus.CONFIRMED);
            }
            else throw new AppException(ErrorCode.RESERVATION_STATUS_INVALID);
        }
        else if(newStatus == ReservationStatus.ARRIVED){
            if(oldStatus == ReservationStatus.CONFIRMED){
                reservationEntity.setReservationStatus(ReservationStatus.ARRIVED);
            }
            else throw new AppException(ErrorCode.RESERVATION_STATUS_INVALID);
        }
        else if(newStatus == ReservationStatus.CANCELLED){
                handleCancelled(reservationEntity, oldStatus);
        }

        return reservationRepository.save(reservationEntity);

    }


    private void handleCancelled(ReservationEntity reservationEntity, ReservationStatus oldStatus){
        if(oldStatus == ReservationStatus.PENDING ||
                oldStatus == ReservationStatus.CONFIRMED
        ){
            //khong cho huy don neu nhu qua 2 gio ke tu luc dat ban
            if(LocalDateTime.now().isAfter(reservationEntity.getReservedDate().plusHours(2))){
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

    /**
     * Lấy reservation của user hiện tại có phân trang, lọc ngày, và sắp xếp.
     * sortDir = "asc" → cũ nhất trước; bất kỳ giá trị khác → mới nhất trước (desc).
     */
    @Override
    @PreAuthorize("hasAnyRole('CUSTOMER', 'ADMIN')")
    public Page<ReservationEntity> getMyReservationsPaged(int page, int size, LocalDate date, String sortDir) {
        var context = SecurityContextHolder.getContext();
        String userName = context.getAuthentication().getName();

        LocalDateTime startOfDay = date != null ? date.atStartOfDay() : null;
        LocalDateTime endOfDay   = date != null ? date.plusDays(1).atStartOfDay() : null;

        Sort sort = "asc".equalsIgnoreCase(sortDir)
                ? Sort.by(Sort.Direction.ASC,  "startTime")
                : Sort.by(Sort.Direction.DESC, "startTime");

        return reservationRepository.findByUserNamePaged(
                userName, startOfDay, endOfDay,
                PageRequest.of(page, size, sort));
    }

    @Override
    @PreAuthorize("hasAnyRole('CUSTOMER', 'ADMIN')")
    public List<ReservationEntity> getByTableNameAndDate(String tableName, LocalDate date) {
        List<ReservationStatus> excludedStatuses = List.of(ReservationStatus.CANCELLED);
        return reservationRepository.findByTableNameAndDate(
                tableName,
                date.atStartOfDay(),
                date.plusDays(1).atStartOfDay(),
                excludedStatuses
        );
    }

}
