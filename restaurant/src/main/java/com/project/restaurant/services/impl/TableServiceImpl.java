package com.project.restaurant.services.impl;

import com.project.restaurant.domain.entities.TableEntity;
import com.project.restaurant.domain.enumEntity.TableStatus;
import com.project.restaurant.exception.AppException;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.repositories.TableRepository;
import com.project.restaurant.services.TableService;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.StreamSupport;

@Service
@RequiredArgsConstructor
@FieldDefaults(makeFinal = true, level = AccessLevel.PRIVATE)
public class TableServiceImpl implements TableService {

    TableRepository tableRepository;

    @Override
    public List<TableEntity> getAll() {
        return StreamSupport.stream(tableRepository
                .findAll()
                .spliterator()
        , false).collect(Collectors.toList());
    }

    @Override
    public TableEntity getOne(UUID tableId) {
        return tableRepository.findById(tableId)
                .orElseThrow(() -> new AppException(ErrorCode.TABLE_NOT_EXISTED));
    }

    @Override
    public TableEntity markOccupied(UUID tableId) {
        return tableRepository.findById(tableId).map(t -> {
            t.setTableStatus(TableStatus.OCCUPIED);
            return tableRepository.save(t);
        }).orElseThrow(() -> new AppException(ErrorCode.TABLE_NOT_EXISTED));
    }

    @Override
    public TableEntity releaseTable(UUID tableId) {
        return tableRepository.findById(tableId).map(t -> {
            t.setTableStatus(TableStatus.AVAILABLE);
            return tableRepository.save(t);
        }).orElseThrow(() -> new AppException(ErrorCode.TABLE_NOT_EXISTED));
    }

    @Override
    public TableEntity partialUpdate(UUID tableId, TableEntity tableEntity) {
        tableEntity.setTableId(tableId);

        return tableRepository.findById(tableId).map(
                existingTable ->{
                    Optional.ofNullable(tableEntity.getTableStatus())
                            .ifPresent(existingTable::setTableStatus);
                    Optional.ofNullable(tableEntity.getTableType())
                            .ifPresent(existingTable::setTableType);
                    Optional.ofNullable(tableEntity.getMaxSlot())
                            .ifPresent(existingTable::setMaxSlot);

                    return tableRepository.save(existingTable);
                }
        ).orElseThrow(() -> new AppException(ErrorCode.TABLE_NOT_EXISTED));
    }
}
