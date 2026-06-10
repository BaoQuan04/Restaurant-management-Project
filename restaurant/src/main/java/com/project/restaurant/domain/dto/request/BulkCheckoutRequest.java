package com.project.restaurant.domain.dto.request;

import lombok.Data;
import java.util.List;
import java.util.UUID;

@Data
public class BulkCheckoutRequest {
    private List<UUID> orderIds;
    private String paymentMethod; // "CASH"
}
