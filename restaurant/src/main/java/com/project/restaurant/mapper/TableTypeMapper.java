package com.project.restaurant.mapper;

import com.project.restaurant.domain.dto.TableTypeDto;
import com.project.restaurant.domain.entities.TableTypeEntity;
import org.mapstruct.ReportingPolicy;

@org.mapstruct.Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface TableTypeMapper extends Mapper<TableTypeEntity, TableTypeDto> {
}
