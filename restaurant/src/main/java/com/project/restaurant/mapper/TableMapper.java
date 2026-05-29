package com.project.restaurant.mapper;

import com.project.restaurant.domain.dto.TableDto;
import com.project.restaurant.domain.entities.TableEntity;
import org.mapstruct.ReportingPolicy;

@org.mapstruct.Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface TableMapper extends Mapper<TableEntity, TableDto> {
}
