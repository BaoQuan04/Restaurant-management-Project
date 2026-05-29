package com.project.restaurant.controller;

import com.project.restaurant.domain.dto.TableDto;
import com.project.restaurant.domain.dto.response.ApiResponse;
import com.project.restaurant.domain.entities.TableEntity;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.mapper.Mapper;
import com.project.restaurant.services.TableService;
import jakarta.validation.Valid;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Repository;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TableController {

    Mapper<TableEntity, TableDto> tableMapper;
    TableService tableService;

    //=========================READ=============================
    @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
    @GetMapping(path = "/tables")
    public ResponseEntity<ApiResponse<List<TableDto>>> getAll(
            ){

        List<TableEntity> tables = tableService.getAll();

        return new ResponseEntity<>(ApiResponse.<List<TableDto>>
                builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(tables.stream().map(tableMapper::mapTo).toList())
                .build()
        , HttpStatus.CREATED);
    }

    @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
    @GetMapping(path = "/tables/{tableId}")
    public ResponseEntity<ApiResponse<TableDto>> getOne(
            @PathVariable UUID tableId
            ){

        TableEntity tableEntity = tableService.getOne(tableId);

        return new ResponseEntity<>(ApiResponse.<TableDto>
                        builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(tableMapper.mapTo(tableEntity))
                .build()
                , HttpStatus.CREATED);
    }

    //========================PARTIAL UPDATE========================

    @PreAuthorize("hasAnyRole('ADMIN')")
    @PatchMapping(path = "/tables/{tableId}")
    public ResponseEntity<ApiResponse<TableDto>> partialUpdate(
            @RequestBody @Valid TableDto tableDto,
            @PathVariable UUID tableId
    ){

        TableEntity tableEntity = tableMapper.mapFrom(tableDto);

        TableEntity savedTable = tableService.partialUpdate(tableId, tableEntity );

        return new ResponseEntity<>(ApiResponse.<TableDto>
                        builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(tableMapper.mapTo(savedTable))
                .build()
                , HttpStatus.CREATED);
    }





}
