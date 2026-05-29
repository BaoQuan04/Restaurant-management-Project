package com.project.restaurant.domain.dto;

import com.project.restaurant.domain.enumEntity.TableStyle;
import jakarta.validation.constraints.Min;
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
public class TableTypeDto {

    private UUID tableTypeId;

    @NotNull(message = "TABLE_STYLE_INVALID")
    private TableStyle tableStyle;

    @NotNull(message = "TABLE_PRICE_INVALID")
    @Min(value = 0, message = "TABLE_PRICE_INVALID")
    private Double additionalFee;
}
