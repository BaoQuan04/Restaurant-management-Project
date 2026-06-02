package com.project.restaurant.mapper;

import com.project.restaurant.domain.dto.OrderDto;
import com.project.restaurant.domain.entities.OrderEntity;
import org.mapstruct.Mapping;
import org.mapstruct.ReportingPolicy;

@org.mapstruct.Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface OrderMapper extends Mapper<OrderEntity, OrderDto> {

    // Entity → DTO: lấy UUID từ nested reservation thay vì serialize toàn bộ entity
    @Override
    @Mapping(source = "reservation.reservationId", target = "reservationId")
    OrderDto mapTo(OrderEntity entity);

    // DTO → Entity: MapStruct tạo ReservationEntity proxy shell chỉ có reservationId.
    // OrderServiceImpl.createOrder() sẽ fetch entity đầy đủ từ DB bằng UUID này.
    @Override
    @Mapping(source = "reservationId", target = "reservation.reservationId")
    OrderEntity mapFrom(OrderDto dto);
}
