package com.project.restaurant.services;

import com.project.restaurant.domain.entities.TableTypeEntity;

import java.util.List;
import java.util.UUID;

public interface TableTypeService {

    TableTypeEntity partialUpdate(UUID tableTypeId, TableTypeEntity tableTypeEntity);

    List<TableTypeEntity> findAll();

    TableTypeEntity findOne(UUID id);
}
