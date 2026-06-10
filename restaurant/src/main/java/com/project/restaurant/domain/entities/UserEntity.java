package com.project.restaurant.domain.entities;

import com.fasterxml.jackson.annotation.JsonManagedReference;
import com.project.restaurant.domain.enumEntity.UserRole;
import jakarta.persistence.*;
import jakarta.validation.constraints.Max;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.SQLDelete;
import org.hibernate.annotations.SQLRestriction;

import java.util.List;
import java.util.UUID;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
@Entity
@Table(name = "users", uniqueConstraints = {
        @UniqueConstraint(name = "uk_user_name_is_deleted", columnNames = {"user_name", "is_deleted"}),
        @UniqueConstraint(name = "uk_email_is_deleted", columnNames = {"email", "is_deleted"}),
        @UniqueConstraint(name = "uk_google_id_is_deleted", columnNames = {"google_id", "is_deleted"})
})
@SQLDelete(sql = "UPDATE users SET is_deleted = extract(epoch from now()) * 1000 WHERE user_id = ?")
@SQLRestriction("is_deleted = 0")
public class UserEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "user_id")
    private UUID userID;

    @Column(name = "user_name")
    private String userName;

    @Column(name = "password")
    private String password;

    @Column(name = "display_name")
    private String displayName;

    @Column(name = "email")
    private String email;

    @Column(name = "phone")
    private String phone;

    @Enumerated(EnumType.STRING)
    @Column(name = "role")
    private UserRole role;

    @Column(name = "is_valid_to_order")
    private Boolean validToOrder;

    @Column(name = "is_valid_to_reserve")
    private Boolean validToReserve;

    // [Google Login] Google account ID (sub claim) — null với user đăng ký thường
    @Column(name = "google_id")
    private String googleId;

    // [Google Login] URL ảnh đại diện lấy từ Google profile
    @Column(name = "avatar_url")
    private String avatarUrl;

    @OneToMany(mappedBy = "user")
    @JsonManagedReference("orders")
    private List<OrderEntity> orders;

    @OneToMany(mappedBy = "user")
    @JsonManagedReference("user-transactions")
    private List<TransactionEntity> transactions;

    @OneToMany(mappedBy = "userEntity")
    @JsonManagedReference("user-reviews")
    private List<ReviewEntity> reviews;

    @OneToMany(mappedBy = "user")
    @JsonManagedReference("user-reservation")
    private List<ReservationEntity> reservations;

    @Builder.Default
    @Column(name = "is_deleted", nullable = false, columnDefinition = "bigint default 0")
    private Long isDeleted = 0L;

}
