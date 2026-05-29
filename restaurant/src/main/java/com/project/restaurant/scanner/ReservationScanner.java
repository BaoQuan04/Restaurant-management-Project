package com.project.restaurant.scanner;

import com.project.restaurant.domain.entities.ReservationEntity;
import com.project.restaurant.domain.entities.UserEntity;
import com.project.restaurant.domain.enumEntity.ReservationStatus;
import com.project.restaurant.repositories.ReservationRepository;
import com.project.restaurant.repositories.UserRepository;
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

    UserRepository userRepository;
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
                reservationService.freeTable(reservation);

                UserEntity user = reservation.getUser();
                if(user != null){
                    user.setValidToReserve(true);
                    userRepository.save(user);
                }
            }
        }

        reservationRepository.saveAll(latedReservation);

    }

}
