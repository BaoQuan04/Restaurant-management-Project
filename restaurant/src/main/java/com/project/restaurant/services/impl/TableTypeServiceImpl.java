package com.project.restaurant.services.impl;

import com.project.restaurant.domain.entities.TableTypeEntity;
import com.project.restaurant.exception.AppException;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.repositories.TableTypeRepository;
import com.project.restaurant.services.TableTypeService;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.StreamSupport;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TableTypeServiceImpl implements TableTypeService {

    TableTypeRepository tableTypeRepository;


    @Override
    @PreAuthorize("hasRole('ADMIN')")
    public TableTypeEntity partialUpdate(UUID tableTypeId, TableTypeEntity tableTypeEntity) {
        tableTypeEntity.setTableTypeId(tableTypeId);

        if(tableTypeEntity.getAdditionalFee() != null && tableTypeEntity.getAdditionalFee() < 0){
            throw new AppException(ErrorCode.TABLE_PRICE_INVALID);
        }

        return tableTypeRepository.findById(tableTypeId).map(
                existingTableType ->{
                    Optional.ofNullable(tableTypeEntity.getAdditionalFee())
                            .ifPresent(existingTableType::setAdditionalFee);

                    return tableTypeRepository.save(existingTableType);
                }
        ).orElseThrow(() -> new AppException(ErrorCode.TABLE_TYPE_NOT_EXISTED));
    }

    @Override
    @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
    public List<TableTypeEntity> findAll() {
        return StreamSupport.stream(tableTypeRepository
                .findAll()
                .spliterator()
        ,false).collect(Collectors.toList());
    }

    @Override
    @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
    public TableTypeEntity findOne(UUID id) {
        return tableTypeRepository.findById(id)
                .orElseThrow(() -> new AppException(ErrorCode.TABLE_TYPE_NOT_EXISTED));
    }
}
