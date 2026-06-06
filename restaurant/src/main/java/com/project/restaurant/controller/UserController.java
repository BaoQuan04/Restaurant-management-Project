package com.project.restaurant.controller;

import com.project.restaurant.domain.dto.UserDto;
import com.project.restaurant.domain.dto.request.ChangePasswordRequest;
import com.project.restaurant.domain.dto.response.ApiResponse;
import com.project.restaurant.domain.entities.UserEntity;
import com.project.restaurant.domain.enumEntity.UserRole;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.mapper.Mapper;
import com.project.restaurant.services.UserService;
import jakarta.validation.Valid;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@Slf4j
public class UserController {

    private Mapper<UserEntity, UserDto> userMapper;
    private UserService userService;
    private PasswordEncoder passwordEncoder;

    public UserController(Mapper<UserEntity, UserDto> userMapper, UserService userService, PasswordEncoder passwordEncoder){
        this.userMapper = userMapper;
        this.userService = userService;
        this.passwordEncoder = passwordEncoder;
    }

    //========================CREATE=======================
    @PostMapping(path = "/users")
    public ResponseEntity<ApiResponse<UserDto>> createUser(
            @RequestBody @Valid UserDto userDto
    ){
        UserEntity userEntity = userMapper.mapFrom(userDto);

        UserEntity savedUser = userService.createUser(userEntity);

        return new ResponseEntity<>(ApiResponse.<UserDto>builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(userMapper.mapTo(savedUser))
                .build(), HttpStatus.CREATED);
    }

    //===================READ=====================
    @PreAuthorize("hasAnyRole('ADMIN')")
    @GetMapping(path = "/users")
    public ResponseEntity<ApiResponse<List<UserDto>>> listUsers(

    ){
        var authentication = SecurityContextHolder.getContext().getAuthentication();

        log.info("Username: {}", authentication.getName());
        authentication.getAuthorities().forEach(grantedAuthority -> log.info(grantedAuthority.getAuthority()));

        List<UserEntity> users = userService.findAll();

        return new ResponseEntity<>(
                ApiResponse.<List<UserDto>>builder()
                        .code(ErrorCode.SUCCESS.getCode())
                        .message(ErrorCode.SUCCESS.getMessage())
                        .result(users.stream().map(userMapper::mapTo).toList())
                        .build()
                , HttpStatus.OK
        );

    }

    @PreAuthorize("hasAnyRole('ADMIN')")
    @GetMapping(path = "/users/{userId}")
    public ResponseEntity<ApiResponse<UserDto>> getUser(
        @PathVariable UUID userId
    ){
        UserEntity userEntity = userService.findOne(userId);

        return new ResponseEntity<>(
                ApiResponse.<UserDto>builder()
                        .code(ErrorCode.SUCCESS.getCode())
                        .message(ErrorCode.SUCCESS.getMessage())
                        .result(userMapper.mapTo(userEntity))
                        .build()
        ,       HttpStatus.OK);
    }

    //===================UPDATE=======================

//    @PutMapping(path = "/users/{userId}")
//    public ResponseEntity<ApiResponse<UserDto>> fullUpdate(
//            @PathVariable UUID userId,
//            @RequestBody UserDto userDto
//    ){
//
//        UserEntity userEntity = userMapper.mapFrom(userDto);
//        UserEntity savedUser = userService.fullUpdate(userId, userEntity);
//
//        return new ResponseEntity<>(
//                ApiResponse.<UserDto>builder()
//                        .code(ErrorCode.SUCCESS.getCode())
//                        .message(ErrorCode.SUCCESS.getMessage())
//                        .result(userMapper.mapTo(savedUser))
//                        .build()
//        ,       HttpStatus.OK);
//    }

    // Cập nhật profile của chính người dùng đang đăng nhập (dùng JWT để xác định)
    @PreAuthorize("hasAnyRole('ADMIN','CUSTOMER')")
    @PatchMapping(path = "/users")
    public ResponseEntity<ApiResponse<UserDto>> partialUpdate(
        @RequestBody UserDto userDto
    ){
        UserEntity userEntity = userMapper.mapFrom(userDto);
        UserEntity savedUser = userService.partialUpdate(userEntity);

        return new ResponseEntity<>(
                ApiResponse.<UserDto>builder()
                        .code(ErrorCode.SUCCESS.getCode())
                        .message(ErrorCode.SUCCESS.getMessage())
                        .result(userMapper.mapTo(savedUser))
                        .build()
                ,HttpStatus.OK);
    }

    // Admin cập nhật thông tin user bất kỳ theo userId — không dựa vào JWT của admin
    @PreAuthorize("hasRole('ADMIN')")
    @PatchMapping(path = "/users/{userId}")
    public ResponseEntity<ApiResponse<UserDto>> partialUpdateByAdmin(
            @PathVariable UUID userId,
            @RequestBody UserDto userDto
    ){
        UserEntity userEntity = userMapper.mapFrom(userDto);
        UserEntity savedUser = userService.partialUpdateByAdmin(userId, userEntity);

        return new ResponseEntity<>(
                ApiResponse.<UserDto>builder()
                        .code(ErrorCode.SUCCESS.getCode())
                        .message(ErrorCode.SUCCESS.getMessage())
                        .result(userMapper.mapTo(savedUser))
                        .build()
                , HttpStatus.OK);
    }

    //========================DELETE================

//    @DeleteMapping(path = "/users/{userId}")
//    public ResponseEntity<Void> deleteUser(
//            @PathVariable UUID userId
//    ){
//        if(!userService.isExists(userId)){
//            return new ResponseEntity<>(HttpStatus.NOT_FOUND);
//        }
//
//        userService.delete(userId);
//
//        return new ResponseEntity<>(HttpStatus.NO_CONTENT);
//    }


    // User tự đổi mật khẩu — phải verify mật khẩu cũ
    @PreAuthorize("hasAnyRole('ADMIN','CUSTOMER')")
    @PostMapping(path = "/users/change-password")
    public ResponseEntity<ApiResponse<Void>> changePassword(
            @RequestBody @Valid ChangePasswordRequest request
    ) {
        userService.changePassword(request.getOldPassword(), request.getNewPassword());
        return ResponseEntity.ok(
                ApiResponse.<Void>builder()
                        .code(ErrorCode.SUCCESS.getCode())
                        .message("Đổi mật khẩu thành công")
                        .build()
        );
    }

    //==================================UTIL=======================

    @PreAuthorize("hasAnyRole('CUSTOMER', 'ADMIN')")
    @GetMapping(path = "/users/myInfo")
    ResponseEntity<ApiResponse<UserDto>> getMyInfo(){
        return new ResponseEntity<>(
                ApiResponse.<UserDto>builder()
                        .code(ErrorCode.SUCCESS.getCode())
                        .message(ErrorCode.SUCCESS.getMessage())
                        .result(userMapper.mapTo(userService.getMyInfo()))
                        .build()
                ,HttpStatus.OK);
    }


}
