package com.project.restaurant.unit.service;

import com.project.restaurant.domain.dto.request.ReservationStatusChangeRequest;
import com.project.restaurant.domain.entities.*;
import com.project.restaurant.domain.enumEntity.ReservationStatus;
import com.project.restaurant.domain.enumEntity.TableStatus;
import com.project.restaurant.exception.AppException;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.repositories.*;
import com.project.restaurant.services.impl.ReservationServiceImpl;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ReservationServiceImplTest {

    @Mock ReservationRepository reservationRepository;
    @Mock ReservationTableRepository reservationTableRepository;
    @Mock UserRepository userRepository;
    @Mock TableRepository tableRepository;

    @InjectMocks
    ReservationServiceImpl reservationService;

    private static final String TEST_USER = "customer01";

    @BeforeEach
    void setUpSecurityContext() {
        Authentication auth = mock(Authentication.class);
        SecurityContext ctx = mock(SecurityContext.class);
        when(ctx.getAuthentication()).thenReturn(auth);
        when(auth.getName()).thenReturn(TEST_USER);
        SecurityContextHolder.setContext(ctx);
    }

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    // ─── Helpers ─────────────────────────────────────────────────────────────────

    private UserEntity buildUser(boolean validToReserve) {
        return UserEntity.builder()
                .userID(UUID.randomUUID()).userName(TEST_USER)
                .validToReserve(validToReserve).build();
    }

    private TableEntity buildTable(TableStatus status, long maxSlot) {
        return TableEntity.builder()
                .tableId(UUID.randomUUID()).tableStatus(status).maxSlot(maxSlot).build();
    }

    private ReservationEntity buildReservationInput(LocalDateTime start, LocalDateTime end,
                                                    long guests, List<TableEntity> tables) {
        List<ReservationTableEntity> rts = tables.stream()
                .map(t -> ReservationTableEntity.builder().table(t).build())
                .toList();
        return ReservationEntity.builder()
                .startTime(start).endTime(end)
                .reservedDate(start)
                .numberOfGuests(guests)
                .reservationTables(new ArrayList<>(rts))
                .build();
    }

    // ─── CREATE RESERVATION ───────────────────────────────────────────────────────

    @Test
    void createReservation_success_setsStatusPendingAndLockUser() {
        UserEntity user = buildUser(true);
        TableEntity table = buildTable(TableStatus.AVAILABLE, 4L);
        LocalDateTime start = LocalDateTime.now().plusDays(1);
        LocalDateTime end = start.plusHours(2);
        ReservationEntity input = buildReservationInput(start, end, 2L, List.of(table));
        ReservationEntity saved = ReservationEntity.builder()
                .reservationId(UUID.randomUUID())
                .reservationStatus(ReservationStatus.PENDING).build();

        when(userRepository.findByUserName(TEST_USER)).thenReturn(user);
        when(reservationRepository.countOverlappingReservation(any(), any(), any(), any())).thenReturn(0L);
        when(tableRepository.findAllById(any())).thenReturn(List.of(table));
        when(reservationRepository.save(any())).thenReturn(saved);

        ReservationEntity result = reservationService.createReservation(input);

        assertThat(result.getReservationStatus()).isEqualTo(ReservationStatus.PENDING);
        // user.validToReserve phải bị set false
        assertThat(user.getValidToReserve()).isFalse();
        verify(reservationRepository).save(any());
    }

    @Test
    void createReservation_userNotFound_throwsUserNotExisted() {
        when(userRepository.findByUserName(TEST_USER)).thenReturn(null);
        TableEntity table = buildTable(TableStatus.AVAILABLE, 4L);
        LocalDateTime start = LocalDateTime.now().plusDays(1);
        ReservationEntity input = buildReservationInput(start, start.plusHours(2), 2L, List.of(table));

        assertThatThrownBy(() -> reservationService.createReservation(input))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.USER_NOT_EXISTED));
    }

    @Test
    void createReservation_cannotReserve_throwsCannotReserved() {
        UserEntity user = buildUser(false); // validToReserve=false
        when(userRepository.findByUserName(TEST_USER)).thenReturn(user);
        TableEntity table = buildTable(TableStatus.AVAILABLE, 4L);
        LocalDateTime start = LocalDateTime.now().plusDays(1);
        ReservationEntity input = buildReservationInput(start, start.plusHours(2), 2L, List.of(table));

        assertThatThrownBy(() -> reservationService.createReservation(input))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.CANNOT_RESERVED));
    }

    @Test
    void createReservation_endBeforeStart_throwsTimeInvalid() {
        UserEntity user = buildUser(true);
        when(userRepository.findByUserName(TEST_USER)).thenReturn(user);
        TableEntity table = buildTable(TableStatus.AVAILABLE, 4L);
        LocalDateTime start = LocalDateTime.now().plusDays(1);
        ReservationEntity input = buildReservationInput(start, start.minusHours(1), 2L, List.of(table));

        assertThatThrownBy(() -> reservationService.createReservation(input))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.RESERVATION_TIME_INVALID));
    }

    @Test
    void createReservation_overlappingConflict_throwsReservationConflict() {
        UserEntity user = buildUser(true);
        when(userRepository.findByUserName(TEST_USER)).thenReturn(user);
        TableEntity table = buildTable(TableStatus.AVAILABLE, 4L);
        LocalDateTime start = LocalDateTime.now().plusDays(1);
        ReservationEntity input = buildReservationInput(start, start.plusHours(2), 2L, List.of(table));

        when(reservationRepository.countOverlappingReservation(any(), any(), any(), any())).thenReturn(1L);

        assertThatThrownBy(() -> reservationService.createReservation(input))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.RESERVATION_CONFLICT));
    }

    @Test
    void createReservation_invalidGuestCount_throwsCapacityInsufficient() {
        UserEntity user = buildUser(true);
        when(userRepository.findByUserName(TEST_USER)).thenReturn(user);
        TableEntity table = buildTable(TableStatus.AVAILABLE, 4L);
        LocalDateTime start = LocalDateTime.now().plusDays(1);
        ReservationEntity input = buildReservationInput(start, start.plusHours(2), 0L, List.of(table));

        when(reservationRepository.countOverlappingReservation(any(), any(), any(), any())).thenReturn(0L);

        assertThatThrownBy(() -> reservationService.createReservation(input))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.RESERVATION_TABLE_CAPACITY_INSUFFICIENT));
    }

    @Test
    void createReservation_tableNotFoundInDb_throwsTableNotExisted() {
        UserEntity user = buildUser(true);
        when(userRepository.findByUserName(TEST_USER)).thenReturn(user);
        TableEntity table = buildTable(TableStatus.AVAILABLE, 4L);
        LocalDateTime start = LocalDateTime.now().plusDays(1);
        ReservationEntity input = buildReservationInput(start, start.plusHours(2), 2L, List.of(table));

        when(reservationRepository.countOverlappingReservation(any(), any(), any(), any())).thenReturn(0L);
        // DB returns empty list → sizes mismatch
        when(tableRepository.findAllById(any())).thenReturn(List.of());

        assertThatThrownBy(() -> reservationService.createReservation(input))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.TABLE_NOT_EXISTED));
    }


    @Test
    void createReservation_guestsExceedCapacity_throwsCapacityInsufficient() {
        UserEntity user = buildUser(true);
        when(userRepository.findByUserName(TEST_USER)).thenReturn(user);
        TableEntity table = buildTable(TableStatus.AVAILABLE, 2L); // maxSlot=2
        LocalDateTime start = LocalDateTime.now().plusDays(1);
        ReservationEntity input = buildReservationInput(start, start.plusHours(2), 5L, List.of(table)); // 5 guests

        when(reservationRepository.countOverlappingReservation(any(), any(), any(), any())).thenReturn(0L);
        when(tableRepository.findAllById(any())).thenReturn(List.of(table));

        assertThatThrownBy(() -> reservationService.createReservation(input))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.RESERVATION_TABLE_CAPACITY_INSUFFICIENT));
    }

    // ─── FIND ALL ─────────────────────────────────────────────────────────────────

    @Test
    void findAll_returnsAllReservations() {
        ReservationEntity r1 = ReservationEntity.builder().reservationId(UUID.randomUUID()).build();
        ReservationEntity r2 = ReservationEntity.builder().reservationId(UUID.randomUUID()).build();
        when(reservationRepository.findAll()).thenReturn(List.of(r1, r2));

        List<ReservationEntity> result = reservationService.findAll();

        assertThat(result).hasSize(2);
    }

    // ─── FIND ONE ─────────────────────────────────────────────────────────────────

    @Test
    void findOne_found_returnsEntity() {
        UUID id = UUID.randomUUID();
        ReservationEntity entity = ReservationEntity.builder()
                .reservationId(id).reservationStatus(ReservationStatus.PENDING).build();
        when(reservationRepository.findById(id)).thenReturn(Optional.of(entity));

        ReservationEntity result = reservationService.findOne(id);

        assertThat(result.getReservationId()).isEqualTo(id);
    }

    @Test
    void findOne_notFound_throwsReservationNotExisted() {
        UUID id = UUID.randomUUID();
        when(reservationRepository.findById(id)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> reservationService.findOne(id))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.RESERVATION_NOT_EXISTED));
    }

    // ─── CHANGE STATUS ────────────────────────────────────────────────────────────

    @Test
    void changeStatus_pendingToConfirmed_succeeds() {
        UUID id = UUID.randomUUID();
        ReservationEntity reservation = ReservationEntity.builder()
                .reservationId(id).reservationStatus(ReservationStatus.PENDING).build();
        ReservationStatusChangeRequest req = ReservationStatusChangeRequest.builder()
                .reservationStatus(ReservationStatus.CONFIRMED).build();

        when(reservationRepository.findById(id)).thenReturn(Optional.of(reservation));
        when(reservationRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        ReservationEntity result = reservationService.changeStatus(id, req);

        assertThat(result.getReservationStatus()).isEqualTo(ReservationStatus.CONFIRMED);
    }

    @Test
    void changeStatus_confirmedToArrived_succeeds() {
        UUID id = UUID.randomUUID();
        TableEntity table = buildTable(TableStatus.AVAILABLE, 4L);
        ReservationTableEntity rt = ReservationTableEntity.builder().table(table).build();
        ReservationEntity reservation = ReservationEntity.builder()
                .reservationId(id).reservationStatus(ReservationStatus.CONFIRMED)
                .reservationTables(List.of(rt)).build();
        ReservationStatusChangeRequest req = ReservationStatusChangeRequest.builder()
                .reservationStatus(ReservationStatus.ARRIVED).build();

        when(reservationRepository.findById(id)).thenReturn(Optional.of(reservation));
        when(reservationRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        ReservationEntity result = reservationService.changeStatus(id, req);

        assertThat(result.getReservationStatus()).isEqualTo(ReservationStatus.ARRIVED);
    }

    @Test
    void changeStatus_cancelPending_withinTimeLimit_succeeds() {
        UUID id = UUID.randomUUID();
        UserEntity user = buildUser(false);
        // startTime = 3 hours from now → còn hơn 2 giờ trước khi bắt đầu → được hủy
        ReservationEntity reservation = ReservationEntity.builder()
                .reservationId(id).reservationStatus(ReservationStatus.PENDING)
                .startTime(LocalDateTime.now().plusHours(3))
                .user(user).build();
        ReservationStatusChangeRequest req = ReservationStatusChangeRequest.builder()
                .reservationStatus(ReservationStatus.CANCELLED).build();

        // Mock SecurityContext to avoid NPE
        SecurityContext securityContext = mock(SecurityContext.class);
        Authentication authentication = mock(Authentication.class);
        when(securityContext.getAuthentication()).thenReturn(authentication);
        SecurityContextHolder.setContext(securityContext);

        when(reservationRepository.findById(id)).thenReturn(Optional.of(reservation));
        when(reservationRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        ReservationEntity result = reservationService.changeStatus(id, req);

        assertThat(result.getReservationStatus()).isEqualTo(ReservationStatus.CANCELLED);
        assertThat(user.getValidToReserve()).isTrue();
    }

    @Test
    void changeStatus_cancelPending_afterTwoHours_throwsCannotCancel() {
        UUID id = UUID.randomUUID();
        UserEntity user = buildUser(false);
        // startTime = 1 hour from now → chưa tới 2 giờ trước khi bắt đầu → không được hủy
        ReservationEntity reservation = ReservationEntity.builder()
                .reservationId(id).reservationStatus(ReservationStatus.PENDING)
                .startTime(LocalDateTime.now().plusHours(1))
                .user(user).build();
        ReservationStatusChangeRequest req = ReservationStatusChangeRequest.builder()
                .reservationStatus(ReservationStatus.CANCELLED).build();

        // Mock SecurityContext to simulate normal user
        SecurityContext securityContext = mock(SecurityContext.class);
        Authentication authentication = mock(Authentication.class);
        when(securityContext.getAuthentication()).thenReturn(authentication);
        SecurityContextHolder.setContext(securityContext);

        when(reservationRepository.findById(id)).thenReturn(Optional.of(reservation));

        assertThatThrownBy(() -> reservationService.changeStatus(id, req))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.RESERVATION_CANNOT_CANCEL));
    }

    @Test
    void changeStatus_cancelArrived_throwsStatusInvalid() {
        UUID id = UUID.randomUUID();
        // ARRIVED không cho cancel
        ReservationEntity reservation = ReservationEntity.builder()
                .reservationId(id).reservationStatus(ReservationStatus.ARRIVED).build();
        ReservationStatusChangeRequest req = ReservationStatusChangeRequest.builder()
                .reservationStatus(ReservationStatus.CANCELLED).build();

        when(reservationRepository.findById(id)).thenReturn(Optional.of(reservation));

        assertThatThrownBy(() -> reservationService.changeStatus(id, req))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.RESERVATION_STATUS_INVALID));
    }

    @Test
    void changeStatus_confirmedToConfirmed_throwsStatusInvalid() {
        UUID id = UUID.randomUUID();
        // Đang CONFIRMED, cố CONFIRMED lại
        ReservationEntity reservation = ReservationEntity.builder()
                .reservationId(id).reservationStatus(ReservationStatus.CONFIRMED).build();
        ReservationStatusChangeRequest req = ReservationStatusChangeRequest.builder()
                .reservationStatus(ReservationStatus.CONFIRMED).build();

        when(reservationRepository.findById(id)).thenReturn(Optional.of(reservation));

        assertThatThrownBy(() -> reservationService.changeStatus(id, req))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.RESERVATION_STATUS_INVALID));
    }

    @Test
    void changeStatus_notFound_throwsReservationNotExisted() {
        UUID id = UUID.randomUUID();
        when(reservationRepository.findById(id)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> reservationService.changeStatus(id,
                ReservationStatusChangeRequest.builder().reservationStatus(ReservationStatus.CONFIRMED).build()))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.RESERVATION_NOT_EXISTED));
    }

    // ─── FREE TABLE ───────────────────────────────────────────────────────────────

    @Test
    void freeTable_success_setsTablesAvailable() {
        UserEntity user = buildUser(false);
        TableEntity table = buildTable(TableStatus.OCCUPIED, 4L);
        ReservationTableEntity rt = ReservationTableEntity.builder().table(table).build();
        ReservationEntity reservation = ReservationEntity.builder()
                .reservationId(UUID.randomUUID())
                .user(user)
                .reservationTables(List.of(rt)).build();

        when(tableRepository.saveAll(any())).thenReturn(List.of(table));

        reservationService.freeTable(reservation);

        assertThat(table.getTableStatus()).isEqualTo(TableStatus.AVAILABLE);
        assertThat(user.getValidToReserve()).isTrue();
    }

    @Test
    void freeTable_emptyTableList_throwsReservationTableNotExisted() {
        UserEntity user = buildUser(false);
        ReservationEntity reservation = ReservationEntity.builder()
                .reservationId(UUID.randomUUID())
                .user(user)
                .reservationTables(List.of()).build();

        assertThatThrownBy(() -> reservationService.freeTable(reservation))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.RESERVATION_TABLE_NOT_EXISTED));
    }

    // ─── GET MY RESERVATIONS ──────────────────────────────────────────────────────

    @Test
    void getMyReservations_returnsUserReservations() {
        ReservationEntity r1 = ReservationEntity.builder().reservationId(UUID.randomUUID()).build();
        ReservationEntity r2 = ReservationEntity.builder().reservationId(UUID.randomUUID()).build();
        when(reservationRepository.findByUser_UserName(TEST_USER)).thenReturn(List.of(r1, r2));

        List<ReservationEntity> result = reservationService.getMyReservations();

        assertThat(result).hasSize(2);
    }

    @Test
    void getMyReservations_noReservations_returnsEmpty() {
        when(reservationRepository.findByUser_UserName(TEST_USER)).thenReturn(List.of());

        assertThat(reservationService.getMyReservations()).isEmpty();
    }

    // ─── GET BY TABLE AND DATE ────────────────────────────────────────────────────

    @Test
    void getByTableNameAndDate_returnsMatchingReservations() {
        ReservationEntity r = ReservationEntity.builder().reservationId(UUID.randomUUID()).build();
        when(reservationRepository.findByTableNameAndDate(any(), any(), any(), any()))
                .thenReturn(List.of(r));

        List<ReservationEntity> result = reservationService.getByTableNameAndDate("N-01", LocalDate.now());

        assertThat(result).hasSize(1);
    }
}
