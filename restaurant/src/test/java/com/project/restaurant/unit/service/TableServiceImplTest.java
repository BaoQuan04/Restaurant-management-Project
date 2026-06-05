package com.project.restaurant.unit.service;

import com.project.restaurant.domain.entities.TableEntity;
import com.project.restaurant.domain.entities.TableTypeEntity;
import com.project.restaurant.domain.enumEntity.TableStatus;
import com.project.restaurant.exception.AppException;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.repositories.TableRepository;
import com.project.restaurant.services.impl.TableServiceImpl;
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
class TableServiceImplTest {

    @Mock
    TableRepository tableRepository;

    @InjectMocks
    TableServiceImpl tableService;

    // ─── GET ALL ──────────────────────────────────────────────────────────────────

    @Test
    void getAll_returnsAllTables() {
        TableEntity t1 = TableEntity.builder().tableId(UUID.randomUUID()).tableName("N-01").build();
        TableEntity t2 = TableEntity.builder().tableId(UUID.randomUUID()).tableName("V-01").build();
        when(tableRepository.findAll()).thenReturn(List.of(t1, t2));

        List<TableEntity> result = tableService.getAll();

        assertThat(result).hasSize(2);
        assertThat(result).extracting(TableEntity::getTableName).containsExactly("N-01", "V-01");
    }

    @Test
    void getAll_emptyDb_returnsEmptyList() {
        when(tableRepository.findAll()).thenReturn(List.of());

        assertThat(tableService.getAll()).isEmpty();
    }

    // ─── GET ONE ──────────────────────────────────────────────────────────────────

    @Test
    void getOne_found_returnsEntity() {
        UUID id = UUID.randomUUID();
        TableEntity table = TableEntity.builder().tableId(id).tableName("N-01")
                .tableStatus(TableStatus.AVAILABLE).maxSlot(4L).build();
        when(tableRepository.findById(id)).thenReturn(Optional.of(table));

        TableEntity result = tableService.getOne(id);

        assertThat(result.getTableId()).isEqualTo(id);
        assertThat(result.getTableStatus()).isEqualTo(TableStatus.AVAILABLE);
    }

    @Test
    void getOne_notFound_throwsTableNotExisted() {
        UUID id = UUID.randomUUID();
        when(tableRepository.findById(id)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> tableService.getOne(id))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.TABLE_NOT_EXISTED));
    }

    // ─── PARTIAL UPDATE ───────────────────────────────────────────────────────────

    @Test
    void partialUpdate_updatesStatus_keepsOtherFields() {
        UUID id = UUID.randomUUID();
        TableTypeEntity tableType = TableTypeEntity.builder().tableTypeId(UUID.randomUUID())
                .additionalFee(1.0).build();
        TableEntity existing = TableEntity.builder()
                .tableId(id).tableName("N-01").tableStatus(TableStatus.AVAILABLE)
                .maxSlot(4L).tableType(tableType).build();

        TableEntity patch = TableEntity.builder().tableStatus(TableStatus.OCCUPIED).build();

        when(tableRepository.findById(id)).thenReturn(Optional.of(existing));
        when(tableRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        TableEntity result = tableService.partialUpdate(id, patch);

        assertThat(result.getTableStatus()).isEqualTo(TableStatus.OCCUPIED);
        assertThat(result.getMaxSlot()).isEqualTo(4L);
        assertThat(result.getTableType()).isEqualTo(tableType);
    }

    @Test
    void partialUpdate_updatesMaxSlot_keepsStatus() {
        UUID id = UUID.randomUUID();
        TableEntity existing = TableEntity.builder()
                .tableId(id).tableName("N-02").tableStatus(TableStatus.AVAILABLE).maxSlot(4L).build();
        TableEntity patch = TableEntity.builder().maxSlot(8L).build();

        when(tableRepository.findById(id)).thenReturn(Optional.of(existing));
        when(tableRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        TableEntity result = tableService.partialUpdate(id, patch);

        assertThat(result.getMaxSlot()).isEqualTo(8L);
        assertThat(result.getTableStatus()).isEqualTo(TableStatus.AVAILABLE);
    }

    @Test
    void partialUpdate_notFound_throwsTableNotExisted() {
        UUID id = UUID.randomUUID();
        when(tableRepository.findById(id)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> tableService.partialUpdate(id, new TableEntity()))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.TABLE_NOT_EXISTED));
    }
}
