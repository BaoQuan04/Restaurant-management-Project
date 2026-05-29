package com.project.restaurant.domain.dto;

import com.project.restaurant.domain.entities.TableTypeEntity;
import com.project.restaurant.domain.enumEntity.TableStatus;
import com.project.restaurant.exception.ErrorCode;
import jakarta.persistence.*;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;


@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class TableDto {

    private UUID tableId;

    @Min(value = 0, message = "TABLE_MAX_SLOT_INVALID")
    private Long maxSlot;

    @NotBlank
    private String tableName;

    @Enumerated(EnumType.STRING)
    @NotNull(message = "TABLE_STATUS_INVALID")
    private TableStatus tableStatus;

    private TableTypeDto tableType;

}
