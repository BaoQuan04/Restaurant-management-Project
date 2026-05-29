package com.project.restaurant.repositories;

import com.project.restaurant.domain.entities.TableEntity;
import com.project.restaurant.domain.enumEntity.TableStyle;
import org.springframework.data.repository.CrudRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface TableRepository extends CrudRepository<TableEntity, UUID> {

    List<TableEntity> findAllByMaxSlot(Long maxSlot);

    List<TableEntity> findAllByTableTypeTableStyle(TableStyle tableStyle);

    boolean existsByTableName(String tableName);

    TableEntity findByTableName(String tableName);
}
