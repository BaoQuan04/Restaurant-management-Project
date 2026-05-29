package com.project.restaurant.domain.dto.response;

import com.project.restaurant.domain.enumEntity.UserRole;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Set;
import java.util.UUID;


@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class UserResponse {

    private UUID userID;

    private String userName;
//
//    @Size(min = 8, message = "Password must be at least 8 characters")
//    private String password;
    //Response khong bao gom mat khau

    private String displayName;

    private String email;

    private String phone;

    private UserRole role;

}
