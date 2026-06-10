package com.project.restaurant.services;

import com.project.restaurant.domain.entities.TableEntity;

import java.util.List;
import java.util.UUID;

public interface TableService {

    List<TableEntity> getAll();

    TableEntity getOne(UUID tableId);

    TableEntity partialUpdate(UUID tableId, TableEntity tableEntity);

    TableEntity markOccupied(UUID tableId);

    TableEntity releaseTable(UUID tableId);
}
