package com.project.restaurant.controller;

import com.project.restaurant.domain.dto.ReservationDto;
import com.project.restaurant.domain.dto.request.ReservationStatusChangeRequest;
import com.project.restaurant.domain.dto.response.ApiResponse;
import com.project.restaurant.domain.entities.ReservationEntity;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.mapper.Mapper;
import com.project.restaurant.repositories.ReservationRepository;
import com.project.restaurant.repositories.TableRepository;
import com.project.restaurant.services.ReservationService;
import jakarta.validation.Valid;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import org.springframework.data.domain.Page;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@FieldDefaults(makeFinal = true, level = AccessLevel.PRIVATE)
@RequiredArgsConstructor
public class ReservationController {

    Mapper<ReservationEntity, ReservationDto> reservationMapper;
    ReservationService reservationService;
    ReservationRepository reservationRepository;
    TableRepository tableRepository;


    //======================CREATE==========================
    @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
    @PostMapping("/reservations")
    public ResponseEntity<ApiResponse<ReservationDto>> createReservation(
            @RequestBody @Valid ReservationDto reservationDto
    ){
        ReservationEntity reservationEntity = reservationMapper.mapFrom(reservationDto);

        ReservationEntity savedReservation = reservationService.createReservation(reservationEntity);

        return new ResponseEntity<>(ApiResponse.<ReservationDto>
                builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(reservationMapper.mapTo(savedReservation))
                .build()
        , HttpStatus.CREATED);
    }

    //===================READ===============================
    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/reservations")
    public ResponseEntity<ApiResponse<Page<ReservationDto>>> getAll(
            @RequestParam(defaultValue = "0")  int page,
            @RequestParam(defaultValue = "10") int size
    ){
        Page<ReservationEntity> resultPage = reservationService.findAllPaged(page, size);
        Page<ReservationDto> dtoPage = resultPage.map(reservationMapper::mapTo);

        return new ResponseEntity<>(ApiResponse.<Page<ReservationDto>>
                        builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(dtoPage)
                .build()
                , HttpStatus.OK);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/reservations/{reservationId}")
    public ResponseEntity<ApiResponse<ReservationDto>> getOne(
            @PathVariable UUID reservationId){

        ReservationEntity foundReservation = reservationService.findOne(reservationId);

        return new ResponseEntity<>(ApiResponse.<ReservationDto>
                        builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(reservationMapper.mapTo(foundReservation))
                .build()
                , HttpStatus.OK);
    }

    @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
    @GetMapping("/reservations/my")
    public ResponseEntity<ApiResponse<Page<ReservationDto>>> getMyReservations(
            @RequestParam(defaultValue = "0")    int page,
            @RequestParam(defaultValue = "10")   int size,
            @RequestParam(defaultValue = "desc") String sort,
            @RequestParam(required = false)      String from,
            @RequestParam(required = false)      String to,
            @RequestParam(required = false)      com.project.restaurant.domain.enumEntity.ReservationStatus status
    ) {
        Page<ReservationEntity> resultPage = reservationService.getMyReservationsPaged(page, size, sort, from, to, status);

        Page<ReservationDto> dtoPage = resultPage.map(reservationMapper::mapTo);

        return new ResponseEntity<>(ApiResponse.<Page<ReservationDto>>builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(dtoPage)
                .build(), HttpStatus.OK);
    }

    @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
    @GetMapping("/reservations/table")
    public ResponseEntity<ApiResponse<List<ReservationDto>>> getByTableAndDate(
            @RequestParam String tableName,
            @RequestParam String date
    ) {
        LocalDate localDate = LocalDate.parse(date);
        List<ReservationEntity> reservations = reservationService.getByTableNameAndDate(tableName, localDate);

        return new ResponseEntity<>(ApiResponse.<List<ReservationDto>>
                builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(reservations.stream().map(reservationMapper::mapTo).toList())
                .build()
                , HttpStatus.OK);
    }

    //==============================DELETE RESERVATION (ADMIN) =============================
    @PreAuthorize("hasRole('ADMIN')")
    @DeleteMapping("/reservations/{reservationId}")
    public ResponseEntity<ApiResponse<Void>> deleteReservation(
            @PathVariable UUID reservationId) {
        reservationService.deleteReservation(reservationId);
        return ResponseEntity.ok(ApiResponse.<Void>builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message("Reservation deleted successfully")
                .build());
    }

    //==============================CHANGE RESERVATION STATUS==============================
    @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
    @PatchMapping("/reservations/{reservationId}")
    public ResponseEntity<ApiResponse<ReservationDto>> changeStatus(
            @PathVariable UUID reservationId,
            @RequestBody @Valid ReservationStatusChangeRequest request){

        ReservationEntity savedReservation = reservationService.changeStatus(reservationId, request);

        return new ResponseEntity<>(ApiResponse.<ReservationDto>
                        builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(reservationMapper.mapTo(savedReservation))
                .build()
                , HttpStatus.OK);
    }








}
