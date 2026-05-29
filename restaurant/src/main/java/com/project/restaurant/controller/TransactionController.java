package com.project.restaurant.controller;

import com.project.restaurant.domain.dto.TransactionDto;
import com.project.restaurant.domain.dto.response.ApiResponse;
import com.project.restaurant.domain.entities.TransactionEntity;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.mapper.Mapper;
import com.project.restaurant.repositories.TransactionRepository;
import com.project.restaurant.repositories.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/**
 * Controller xem lịch sử giao dịch.
 *
 * GET /transactions/order/{orderId}  → Admin / chủ order xem giao dịch theo đơn hàng
 * GET /transactions/my               → Customer xem tất cả giao dịch của mình
 */
@RestController
@RequestMapping("/transactions")
@RequiredArgsConstructor
public class TransactionController {

    private final TransactionRepository transactionRepository;
    private final UserRepository userRepository;
    private final Mapper<TransactionEntity, TransactionDto> transactionMapper;

    /**
     * [ADMIN] Lấy toàn bộ giao dịch, phân trang, sắp xếp theo thời gian mới nhất.
     */
    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping
    public ResponseEntity<ApiResponse<Page<TransactionDto>>> getAllTransactions(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {

        Page<TransactionEntity> txPage = transactionRepository.findAll(
                PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "paymentTime")));
        Page<TransactionDto> result = txPage.map(transactionMapper::mapTo);

        return new ResponseEntity<>(ApiResponse.<Page<TransactionDto>>builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(result)
                .build(), HttpStatus.OK);
    }

    /**
     * Lấy danh sách giao dịch theo đơn hàng.
     * ADMIN có thể xem bất kỳ đơn, CUSTOMER chỉ xem đơn của mình (bảo mật sẽ bổ sung ở service nếu cần).
     */
    @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
    @GetMapping("/order/{orderId}")
    public ResponseEntity<ApiResponse<List<TransactionDto>>> getTransactionsByOrder(
            @PathVariable UUID orderId) {

        List<TransactionEntity> transactions = transactionRepository.findByOrder_OrderId(orderId);

        return new ResponseEntity<>(ApiResponse.<List<TransactionDto>>builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(transactions.stream().map(transactionMapper::mapTo).toList())
                .build(), HttpStatus.OK);
    }

    /**
     * Lấy tất cả giao dịch của người dùng đang đăng nhập.
     */
    @PreAuthorize("hasAnyRole('CUSTOMER', 'ADMIN')")
    @GetMapping("/my")
    public ResponseEntity<ApiResponse<List<TransactionDto>>> getMyTransactions() {

        var context = SecurityContextHolder.getContext();
        String userName = context.getAuthentication().getName();

        var user = userRepository.findByUserName(userName);
        if (user == null) {
            return new ResponseEntity<>(ApiResponse.<List<TransactionDto>>builder()
                    .code(ErrorCode.USER_NOT_EXISTED.getCode())
                    .message(ErrorCode.USER_NOT_EXISTED.getMessage())
                    .build(), HttpStatus.NOT_FOUND);
        }

        List<TransactionEntity> transactions = transactionRepository.findByUser_UserID(user.getUserID());

        return new ResponseEntity<>(ApiResponse.<List<TransactionDto>>builder()
                .code(ErrorCode.SUCCESS.getCode())
                .message(ErrorCode.SUCCESS.getMessage())
                .result(transactions.stream().map(transactionMapper::mapTo).toList())
                .build(), HttpStatus.OK);
    }
}
