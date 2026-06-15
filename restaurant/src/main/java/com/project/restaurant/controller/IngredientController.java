package com.project.restaurant.controller;

import com.project.restaurant.domain.dto.IngredientDto;
import com.project.restaurant.domain.dto.response.ApiResponse;
import com.project.restaurant.domain.entities.IngredientEntity;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.mapper.Mapper;
import com.project.restaurant.services.IngredientService;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import jakarta.validation.Valid;

import java.util.List;
import java.util.UUID;

@RestController
public class IngredientController {

    private IngredientService ingredientService;
    private Mapper<IngredientEntity, IngredientDto> ingredientMapper;

    public IngredientController(Mapper<IngredientEntity, IngredientDto> ingredientMapper, IngredientService ingredientService){
        this.ingredientService = ingredientService;
        this.ingredientMapper = ingredientMapper;
    }

    //===================CREATE========================
    @PreAuthorize("hasAnyRole('ADMIN')")
    @PostMapping(path = "/ingredients")
    public ResponseEntity<ApiResponse<IngredientDto>> createIngredient(
        @RequestBody @Valid IngredientDto ingredientDto
    ){
        IngredientEntity ingredientEntity = ingredientMapper.mapFrom(ingredientDto);
        IngredientEntity savedIngredient = ingredientService.createIngredient(ingredientEntity);

        return new ResponseEntity<>(ApiResponse.<IngredientDto>
                builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(ingredientMapper.mapTo(savedIngredient))
                .build()
        ,HttpStatus.CREATED);
    }

    //===================READ=============================
//    @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
    @GetMapping(path = "/ingredients")
    public ResponseEntity<ApiResponse<Page<IngredientDto>>> listIngredients(
            @RequestParam(defaultValue = "0")  int page,
            @RequestParam(defaultValue = "13") int size,
            @RequestParam(required = false)    String name
    ){
        Page<IngredientEntity> ingredientPage = ingredientService.findAllPaged(page, size, name);
        Page<IngredientDto> dtoPage = ingredientPage.map(ingredientMapper::mapTo);

        return new ResponseEntity<>(ApiResponse.<Page<IngredientDto>>
                        builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(dtoPage)
                .build()
                ,HttpStatus.OK);

    }

//    @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
    @GetMapping(path = "/ingredients/{ingredientId}")
    public ResponseEntity<ApiResponse<IngredientDto>> getIngredient(
        @PathVariable UUID ingredientId
    ){
        IngredientEntity foundIngredient = ingredientService.findOne(ingredientId);

        return new ResponseEntity<>(ApiResponse.<IngredientDto>
                        builder()
                        .code(ErrorCode.SUCCESS.getCode())
                        .message(ErrorCode.SUCCESS.getMessage())
                        .result(ingredientMapper.mapTo(foundIngredient))
                        .build()
                ,HttpStatus.OK);
    }

    //====================UPDATE==================================

    @PreAuthorize("hasAnyRole('ADMIN')")
    @PutMapping(path = "/ingredients/{ingredientId}")
    public ResponseEntity<ApiResponse<IngredientDto>> fullUpdate(
            @RequestBody @Valid IngredientDto ingredientDto,
            @PathVariable UUID ingredientId
    ){
        IngredientEntity ingredientEntity = ingredientMapper.mapFrom(ingredientDto);
        IngredientEntity savedIngredient = ingredientService.fullUpdate(ingredientId, ingredientEntity);

        return new ResponseEntity<>(ApiResponse.<IngredientDto>
                        builder()
                            .code(ErrorCode.SUCCESS.getCode())
                            .message(ErrorCode.SUCCESS.getMessage())
                            .result(ingredientMapper.mapTo(savedIngredient))
                            .build()
                        ,HttpStatus.OK);
    }

    @PreAuthorize("hasAnyRole('ADMIN')")
    @PatchMapping(path = "/ingredients/{ingredientId}")
    public ResponseEntity<ApiResponse<IngredientDto>> partialUpdate(
        @RequestBody @Valid IngredientDto ingredientDto,
        @PathVariable UUID ingredientId
    ){

        IngredientEntity ingredientEntity = ingredientMapper.mapFrom(ingredientDto);
        IngredientEntity savedIngredient = ingredientService.partialUpdate(ingredientId, ingredientEntity);

        return new ResponseEntity<>(ApiResponse.<IngredientDto>
                        builder()
                            .code(ErrorCode.SUCCESS.getCode())
                            .message(ErrorCode.SUCCESS.getMessage())
                            .result(ingredientMapper.mapTo(savedIngredient))
                            .build()
                            ,HttpStatus.OK);
    }

    //========================DELETE==========================
    @PreAuthorize("hasAnyRole('ADMIN')")
    @DeleteMapping(path = "/ingredients/{ingredientId}")
    public ResponseEntity<ApiResponse<Void>> deleteIngredient(
        @PathVariable UUID ingredientId
    ){

        ingredientService.delete(ingredientId);

        return new ResponseEntity<>(ApiResponse.<Void>
                        builder()
                            .code(ErrorCode.SUCCESS.getCode())
                            .message(ErrorCode.SUCCESS.getMessage())
                            .build()
                            ,HttpStatus.NO_CONTENT);
    }

}
