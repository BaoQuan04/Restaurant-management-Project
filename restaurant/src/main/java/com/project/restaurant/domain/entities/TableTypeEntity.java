package com.project.restaurant.domain.entities;

import com.project.restaurant.domain.enumEntity.TableStyle;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.SQLDelete;
import org.hibernate.annotations.SQLRestriction;

import java.util.UUID;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
@Entity
@Table(name = "table_type")
@SQLDelete(sql = "UPDATE table_type SET is_deleted = extract(epoch from now()) * 1000 WHERE table_type_id = ?")
@SQLRestriction("is_deleted = 0")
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

    @Builder.Default
    @Column(name = "is_deleted", nullable = false, columnDefinition = "bigint default 0")
    private Long isDeleted = 0L;

}
