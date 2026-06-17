package com.project.restaurant.services.impl;

import com.project.restaurant.domain.entities.UserEntity;
import com.project.restaurant.domain.enumEntity.UserRole;
import com.project.restaurant.exception.AppException;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.repositories.UserRepository;
import com.project.restaurant.services.UserService;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.StreamSupport;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class UserServiceImpl implements UserService {

    PasswordEncoder passwordEncoder;
    UserRepository userRepository;

    @Override
    public UserEntity createUser(UserEntity userEntity) {

        if(userRepository.existsByUserName(userEntity.getUserName())){
            throw new AppException(ErrorCode.USER_EXISTED);
        }
        if(userRepository.existsByEmail(userEntity.getEmail())){
            throw new AppException(ErrorCode.EMAIL_EXISTED);
        }
        if(userRepository.existsByPhone(userEntity.getPhone())){
            throw new AppException(ErrorCode.PHONE_EXISTED);
        }

        userEntity.setPassword(passwordEncoder.encode(userEntity.getPassword()));
        userEntity.setValidToOrder(true);
        userEntity.setValidToReserve(true);
        userEntity.setRole(UserRole.CUSTOMER);

        return userRepository.save(userEntity);
    }

    @Override
    public UserEntity fullUpdate(UUID userId, UserEntity userEntity) {
        if(!userRepository.existsById(userId)){
            throw new AppException(ErrorCode.USER_NOT_EXISTED);
        }

        userEntity.setPassword(passwordEncoder.encode(userEntity.getPassword()));
        userEntity.setRole(UserRole.CUSTOMER);

        return userRepository.save(userEntity);
    }

    @Override
    @PreAuthorize("hasRole('ADMIN')")
    public List<UserEntity> findAll() {
        return StreamSupport.stream(userRepository.findAll()
                .spliterator(),
                false).collect(Collectors.toList());
    }

    @Override
    @PreAuthorize("hasRole('ADMIN')")
    public UserEntity findOne(UUID userId) {
        return userRepository.findById(userId)
                .orElseThrow( () ->  new AppException(ErrorCode.USER_NOT_EXISTED) );
    }

    @Override
    public boolean isExists(UUID userId) {
        return userRepository.existsById(userId);
    }

    @Override
    public UserEntity partialUpdate(UserEntity userEntity) {

        var context = SecurityContextHolder.getContext();
        String userName = context.getAuthentication().getName();

        UserEntity user = userRepository.findByUserName(userName);

        if(user == null){
            throw new AppException(ErrorCode.USER_NOT_EXISTED);
        }

            Optional.ofNullable(userEntity.getUserName()) //userName
                    .ifPresent(user::setUserName);
            Optional.ofNullable(userEntity.getPhone()) //phone
                    .ifPresent(user::setPhone);
            Optional.ofNullable(userEntity.getEmail()) //email
                    .ifPresent(user::setEmail);
            Optional.ofNullable(userEntity.getDisplayName()) //displayName
                    .ifPresent(user::setDisplayName);
            Optional.ofNullable(userEntity.getAvatarUrl()) //avatarUrl
                    .ifPresent(user::setAvatarUrl);

            if(userEntity.getPassword() != null){
                user.setPassword(passwordEncoder.encode(userEntity.getPassword()));
            }

            return userRepository.save(user);


    }

    @Override
    @PreAuthorize("hasRole('ADMIN')")
    public UserEntity partialUpdateByAdmin(UUID userId, UserEntity userEntity) {
        // Tìm user theo ID (không dùng JWT) — chỉ admin được gọi endpoint này
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new AppException(ErrorCode.USER_NOT_EXISTED));

        Optional.ofNullable(userEntity.getPhone())
                .ifPresent(user::setPhone);
        Optional.ofNullable(userEntity.getEmail())
                .ifPresent(user::setEmail);
        Optional.ofNullable(userEntity.getDisplayName())
                .ifPresent(user::setDisplayName);
        Optional.ofNullable(userEntity.getAvatarUrl())
                .ifPresent(user::setAvatarUrl);
        // Cờ phân quyền: cho phép admin bật/tắt khả năng gọi món và đặt bàn của user
        Optional.ofNullable(userEntity.getValidToOrder())
                .ifPresent(user::setValidToOrder);
        Optional.ofNullable(userEntity.getValidToReserve())
                .ifPresent(user::setValidToReserve);

        // Chỉ hash và cập nhật password khi admin truyền vào (không bắt buộc)
        if (userEntity.getPassword() != null && !userEntity.getPassword().isBlank()) {
            user.setPassword(passwordEncoder.encode(userEntity.getPassword()));
        }

        return userRepository.save(user);
    }

    @Override
    @PreAuthorize("hasAnyRole('ADMIN','CUSTOMER')")
    public void changePassword(String oldPassword, String newPassword) {
        String userName = SecurityContextHolder.getContext().getAuthentication().getName();
        UserEntity user = userRepository.findByUserName(userName);

        if (user == null) {
            throw new AppException(ErrorCode.USER_NOT_EXISTED);
        }
        if (!passwordEncoder.matches(oldPassword, user.getPassword())) {
            throw new AppException(ErrorCode.WRONG_PASSWORD);
        }
        if (passwordEncoder.matches(newPassword, user.getPassword())) {
            throw new AppException(ErrorCode.NEW_PASSWORD_SAME);
        }

        user.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(user);
    }

    @Override
    public void delete(UUID userId) {

        if(!userRepository.existsById(userId)){
            throw new AppException(ErrorCode.USER_NOT_EXISTED);
        }

        userRepository.deleteById(userId);
    }

    @Override
    public UserEntity getMyInfo() {
        var context = SecurityContextHolder.getContext();

        String name = context.getAuthentication().getName();

        if(!userRepository.existsByUserName(name)){
            throw new AppException(ErrorCode.USER_NOT_EXISTED);
        }

        UserEntity user = userRepository.findByUserName(name);

        return user;

    }
}
