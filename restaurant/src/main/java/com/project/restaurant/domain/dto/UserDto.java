package com.project.restaurant.domain.dto;

import com.project.restaurant.domain.enumEntity.UserRole;
import com.project.restaurant.exception.ErrorCode;
import jakarta.persistence.Column;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.Email;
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
public class UserDto {

    private UUID userId;

    @NotBlank(message = "USERNAME_NOT_BLANK")
    @Size(min = 5, message ="USERNAME_INVALID" )
    private String userName;

    @NotBlank(message = "PASSWORD_NOT_BLANK")
    @Size(min = 8, message = "PASSWORD_INVALID")
    private String password;

    @NotBlank(message = "DISPLAYNAME_NOT_BLANK")
    @Size(min = 5, message = "DISPLAYNAME_INVALID")
    private String displayName;

    @NotBlank(message = "EMAIL_NOT_BLANK")
    @Size(max = 30, message = "EMAIL_MAX_SIZE")
    @Email(message = "EMAIL_INVALID")
    private String email;

    @NotBlank(message = "PHONE_NOT_BLANK")
    @Size(min = 10,max = 11, message = "PHONE_SIZE")
    private String phone;

    private Boolean validToOrder;

    private Boolean validToReserve;

    private UserRole role;

    private String avatarUrl;

}
