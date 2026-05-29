package com.project.restaurant.domain.dto.request;

import java.util.List;
import java.util.UUID;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class CheckBatchAvailabilityRequest {
    
    private List<UUID> tableIds;
    private String date;      // YYYY-MM-DD format
    private String time;      // HH:mm format
}
