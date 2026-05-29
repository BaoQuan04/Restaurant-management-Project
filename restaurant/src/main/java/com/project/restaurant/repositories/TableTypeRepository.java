package com.project.restaurant.repositories;

import com.project.restaurant.domain.entities.TableTypeEntity;
import com.project.restaurant.domain.enumEntity.TableStyle;
import org.springframework.data.repository.CrudRepository;
import org.springframework.stereotype.Repository;

import java.util.UUID;

@Repository
public interface TableTypeRepository extends CrudRepository<TableTypeEntity, UUID> {

    boolean existsByTableStyle(TableStyle tableStyle);

    TableTypeEntity findByTableStyle(TableStyle tableStyle);
}
