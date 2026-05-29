package com.project.restaurant.domain.entities;

import com.project.restaurant.domain.enumEntity.TableStyle;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
@Entity
@Table(name = "table_type")
public class TableTypeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "table_type_id")
    private UUID tableTypeId;

    @Column(name = "table_style")
    @Enumerated(EnumType.STRING)
    private TableStyle tableStyle;

    @Column(name = "additional_fee_percentage")
    private Double additionalFee;

}
