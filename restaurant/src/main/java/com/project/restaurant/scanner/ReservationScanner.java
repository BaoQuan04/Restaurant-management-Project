package com.project.restaurant.scanner;

import com.project.restaurant.domain.entities.ReservationEntity;
import com.project.restaurant.domain.enumEntity.ReservationStatus;
import com.project.restaurant.repositories.ReservationRepository;
import com.project.restaurant.services.ReservationService;
import jakarta.transaction.Transactional;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.List;

@Component
@RequiredArgsConstructor
@FieldDefaults(makeFinal = true, level = AccessLevel.PRIVATE)
public class ReservationScanner {

    ReservationRepository reservationRepository;
    ReservationService reservationService;

    @Transactional
    @Scheduled(fixedRate = 900000)
    public void scanNoShowReservation(){

        LocalDateTime limitTime = LocalDateTime.now().minusMinutes(30);

        List<ReservationEntity> latedReservation = reservationRepository
                .findAllByReservationStatusAndStartTimeBefore(ReservationStatus.CONFIRMED, limitTime);

        if(!latedReservation.isEmpty()){
            for(ReservationEntity reservation : latedReservation){
                reservation.setReservationStatus(ReservationStatus.NO_SHOW);
                // [FIX EDGE-4] freeTable() already sets validToReserve = true on the user
                // and saves the tables. Removed the duplicate userRepository.save() that
                // was operating on a potentially detached proxy entity from reservation.getUser().
                reservationService.freeTable(reservation);
            }
        }

        reservationRepository.saveAll(latedReservation);

    }

}
