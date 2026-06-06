package com.project.restaurant.pattern.payment;

import lombok.Builder;
import lombok.Data;

import java.util.UUID;

/**
 * DTO kết quả trả về sau khi Template Method processCheckout() chạy xong.
 * Dùng chung cho cả CASH và MOMO.
 */
@Data
@Builder
public class CheckoutResult {

    /** Order ID vừa thanh toán */
    private UUID orderId;

    /** Phương thức: "CASH" hoặc "MOMO" */
    private String paymentMethod;

    /** Thông báo thành công */
    private String message;

    /**
     * Chỉ có giá trị với MOMO: URL redirect sang ví MoMo.
     * Với CASH: null.
     */
    private String payUrl;

    /** Tổng tiền đã tính */
    private Double totalAmount;
}
