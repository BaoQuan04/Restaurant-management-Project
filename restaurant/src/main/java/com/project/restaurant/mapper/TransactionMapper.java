package com.project.restaurant.mapper;

import com.project.restaurant.domain.dto.TransactionDto;
import com.project.restaurant.domain.entities.TransactionEntity;
import org.mapstruct.Mapping;
import org.mapstruct.ReportingPolicy;

@org.mapstruct.Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface TransactionMapper extends Mapper<TransactionEntity, TransactionDto> {

    @Override
    @Mapping(source = "order.orderId", target = "orderId")
    @Mapping(source = "user.userID", target = "userId")
    @Mapping(source = "user.userName", target = "userName")
    TransactionDto mapTo(TransactionEntity transactionEntity);

    @Override
    @Mapping(target = "order", ignore = true)
    @Mapping(target = "user", ignore = true)
    TransactionEntity mapFrom(TransactionDto transactionDto);
}
