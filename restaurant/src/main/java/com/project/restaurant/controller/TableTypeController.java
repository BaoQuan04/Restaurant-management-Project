package com.project.restaurant.controller;

import com.project.restaurant.domain.dto.TableTypeDto;
import com.project.restaurant.domain.dto.response.ApiResponse;
import com.project.restaurant.domain.entities.TableTypeEntity;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.mapper.Mapper;
import com.project.restaurant.services.TableTypeService;
import jakarta.validation.Valid;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TableTypeController {

    Mapper<TableTypeEntity, TableTypeDto> tableTypeMapper;
    TableTypeService tableTypeService;

    //============================READ============================
    @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
    @GetMapping(path = "/tableTypes")
    public ResponseEntity<ApiResponse<List<TableTypeDto>>> getAll(
    ){

        List<TableTypeEntity> tableTypeEntityList = tableTypeService.findAll();

        return new ResponseEntity<>(ApiResponse.<List<TableTypeDto>>
                        builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(tableTypeEntityList.stream().map(tableTypeMapper::mapTo).toList())
                .build()
                , HttpStatus.CREATED);
    }

    @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
    @GetMapping(path = "/tableTypes/{tableTypeId}")
    public ResponseEntity<ApiResponse<TableTypeDto>> getOne(
            @PathVariable UUID tableTypeId
    ){

        TableTypeEntity tableTypeEntity = tableTypeService.findOne(tableTypeId);

        return new ResponseEntity<>(ApiResponse.<TableTypeDto>
                        builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(tableTypeMapper.mapTo(tableTypeEntity))
                .build()
                , HttpStatus.CREATED);
    }

    //=======================UPDATE============================

    @PreAuthorize("hasAnyRole('ADMIN')")
    @PatchMapping(path = "/tableTypes/{tableTypeId}")
    public ResponseEntity<ApiResponse<TableTypeDto>> partialUpdate(
            @RequestBody @Valid TableTypeDto tableTypeDto,
            @PathVariable UUID tableTypeId
    ){
        TableTypeEntity tableTypeEntity = tableTypeMapper.mapFrom(tableTypeDto);

        TableTypeEntity savedTableType = tableTypeService.partialUpdate(tableTypeId, tableTypeEntity);

        return new ResponseEntity<>(ApiResponse.<TableTypeDto>
                builder()
                        .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(tableTypeMapper.mapTo(savedTableType))
                .build()
        , HttpStatus.CREATED);
    }



}
