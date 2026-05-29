package com.project.restaurant.domain.dto.request;

import com.project.restaurant.domain.enumEntity.ReservationStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class ReservationStatusChangeRequest {

    private ReservationStatus reservationStatus;

}
