package com.project.restaurant.pattern.payment;

import com.project.restaurant.domain.dto.response.ApiResponse;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;


@RestController
@RequestMapping("/checkout")
public class CheckoutControllerV2 {

    private final OrderCheckoutTemplate cashProcessor;
    private final OrderCheckoutTemplate momoProcessor;

    // @Qualifier phải đặt trên constructor parameter — không dùng @RequiredArgsConstructor
    public CheckoutControllerV2(
            @Qualifier("cashCheckoutProcessor") OrderCheckoutTemplate cashProcessor,
            @Qualifier("momoCheckoutProcessor") OrderCheckoutTemplate momoProcessor) {
        this.cashProcessor = cashProcessor;
        this.momoProcessor = momoProcessor;
    }

    /**
     * POST /checkout/v2?orderId={uuid}&method=CASH|MOMO
     *
     * Gọi đúng 1 hàm processCheckout() — Template Method tự điều phối
     * các bước bên trong theo luồng đã định nghĩa.
     */
    @PreAuthorize("hasAnyRole('ADMIN', 'CUSTOMER')")
    @PostMapping("/v2")
    public ResponseEntity<ApiResponse<CheckoutResult>> checkout(
            @RequestParam UUID orderId,
            @RequestParam String method) {

        // Chọn processor phù hợp (Factory selection)
        OrderCheckoutTemplate processor = switch (method.toUpperCase()) {
            case "CASH" -> cashProcessor;
            case "MOMO" -> momoProcessor;
            default     -> throw new IllegalArgumentException(
                    "Phương thức thanh toán không hợp lệ: " + method
                    + ". Chỉ hỗ trợ: CASH, MOMO");
        };

        // Gọi Template Method — không cần biết bên trong làm gì
        CheckoutResult result = processor.processCheckout(orderId);

        return ResponseEntity.ok(
                ApiResponse.<CheckoutResult>builder()
                        .code(1000)
                        .message("Xử lý thanh toán thành công")
                        .result(result)
                        .build()
        );
    }
}
