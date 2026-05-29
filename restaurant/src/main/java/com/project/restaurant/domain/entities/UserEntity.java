package com.project.restaurant.domain.entities;

import com.fasterxml.jackson.annotation.JsonManagedReference;
import com.project.restaurant.domain.enumEntity.UserRole;
import jakarta.persistence.*;
import jakarta.validation.constraints.Max;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.UUID;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
@Entity
@Table(name = "users")
public class UserEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "user_id")
    private UUID userID;

    @Column(name = "user_name", unique = true)
    private String userName;

    @Column(name = "password")
    private String password;

    @Column(name = "display_name")
    private String displayName;

    @Column(name = "email", unique = true)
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
    @Column(name = "google_id", unique = true)
    private String googleId;

    // [Google Login] URL ảnh đại diện lấy từ Google profile
    @Column(name = "avatar_url", columnDefinition = "TEXT")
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

}
