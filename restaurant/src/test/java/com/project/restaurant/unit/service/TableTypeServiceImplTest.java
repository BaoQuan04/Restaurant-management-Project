package com.project.restaurant.unit.service;

import com.project.restaurant.domain.entities.TableTypeEntity;
import com.project.restaurant.domain.enumEntity.TableStyle;
import com.project.restaurant.exception.AppException;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.repositories.TableTypeRepository;
import com.project.restaurant.services.impl.TableTypeServiceImpl;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class TableTypeServiceImplTest {

    @Mock
    TableTypeRepository tableTypeRepository;

    @InjectMocks
    TableTypeServiceImpl tableTypeService;

    // ─── FIND ALL ─────────────────────────────────────────────────────────────────

    @Test
    void findAll_returnsAllTableTypes() {
        TableTypeEntity standard = TableTypeEntity.builder()
                .tableTypeId(UUID.randomUUID()).tableStyle(TableStyle.STANDARD).additionalFee(1.0).build();
        TableTypeEntity vip = TableTypeEntity.builder()
                .tableTypeId(UUID.randomUUID()).tableStyle(TableStyle.VIP).additionalFee(1.2).build();
        when(tableTypeRepository.findAll()).thenReturn(List.of(standard, vip));

        List<TableTypeEntity> result = tableTypeService.findAll();

        assertThat(result).hasSize(2);
        assertThat(result).extracting(TableTypeEntity::getTableStyle)
                .containsExactlyInAnyOrder(TableStyle.STANDARD, TableStyle.VIP);
    }

    @Test
    void findAll_emptyDb_returnsEmptyList() {
        when(tableTypeRepository.findAll()).thenReturn(List.of());

        assertThat(tableTypeService.findAll()).isEmpty();
    }

    // ─── FIND ONE ─────────────────────────────────────────────────────────────────

    @Test
    void findOne_found_returnsEntity() {
        UUID id = UUID.randomUUID();
        TableTypeEntity tableType = TableTypeEntity.builder()
                .tableTypeId(id).tableStyle(TableStyle.SPECIAL).additionalFee(1.1).build();
        when(tableTypeRepository.findById(id)).thenReturn(Optional.of(tableType));

        TableTypeEntity result = tableTypeService.findOne(id);

        assertThat(result.getTableTypeId()).isEqualTo(id);
        assertThat(result.getAdditionalFee()).isEqualTo(1.1);
    }

    @Test
    void findOne_notFound_throwsTableTypeNotExisted() {
        UUID id = UUID.randomUUID();
        when(tableTypeRepository.findById(id)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> tableTypeService.findOne(id))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.TABLE_TYPE_NOT_EXISTED));
    }

    // ─── PARTIAL UPDATE ───────────────────────────────────────────────────────────

    @Test
    void partialUpdate_updatesAdditionalFee_success() {
        UUID id = UUID.randomUUID();
        TableTypeEntity existing = TableTypeEntity.builder()
                .tableTypeId(id).tableStyle(TableStyle.VIP).additionalFee(1.2).build();
        TableTypeEntity patch = TableTypeEntity.builder().additionalFee(1.5).build();

        when(tableTypeRepository.findById(id)).thenReturn(Optional.of(existing));
        when(tableTypeRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        TableTypeEntity result = tableTypeService.partialUpdate(id, patch);

        assertThat(result.getAdditionalFee()).isEqualTo(1.5);
        assertThat(result.getTableStyle()).isEqualTo(TableStyle.VIP);
    }

    @Test
    void partialUpdate_negativeAdditionalFee_throwsTablePriceInvalid() {
        UUID id = UUID.randomUUID();
        TableTypeEntity patch = TableTypeEntity.builder().additionalFee(-0.1).build();

        assertThatThrownBy(() -> tableTypeService.partialUpdate(id, patch))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.TABLE_PRICE_INVALID));

        verify(tableTypeRepository, never()).findById(any());
        verify(tableTypeRepository, never()).save(any());
    }

    @Test
    void partialUpdate_notFound_throwsTableTypeNotExisted() {
        UUID id = UUID.randomUUID();
        TableTypeEntity patch = TableTypeEntity.builder().additionalFee(1.0).build();
        when(tableTypeRepository.findById(id)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> tableTypeService.partialUpdate(id, patch))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.TABLE_TYPE_NOT_EXISTED));
    }

    @Test
    void partialUpdate_nullAdditionalFee_keepsExistingFee() {
        UUID id = UUID.randomUUID();
        TableTypeEntity existing = TableTypeEntity.builder()
                .tableTypeId(id).tableStyle(TableStyle.STANDARD).additionalFee(1.0).build();
        TableTypeEntity patch = TableTypeEntity.builder().additionalFee(null).build();

        when(tableTypeRepository.findById(id)).thenReturn(Optional.of(existing));
        when(tableTypeRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        TableTypeEntity result = tableTypeService.partialUpdate(id, patch);

        assertThat(result.getAdditionalFee()).isEqualTo(1.0);
    }
}
