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
public class AvailabilityDto {
    
    private Boolean available;
    private LocalDateTime bufferStartTime;
    private LocalDateTime bookingStartTime;
    private LocalDateTime bookingEndTime;
    private List<ReservationDto> conflictingBookings;
}
