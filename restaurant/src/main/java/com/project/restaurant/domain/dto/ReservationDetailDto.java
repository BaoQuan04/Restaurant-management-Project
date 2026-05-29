package com.project.restaurant.domain.dto;

import java.time.LocalDateTime;
import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class ReservationDetailDto {
    
    private ReservationDto reservation;
    private String customerName;
    private String customerPhone;
    private List<TableDto> tables;
    private List<OrderDto> orders;
    private LocalDateTime bufferStartTime;
}
