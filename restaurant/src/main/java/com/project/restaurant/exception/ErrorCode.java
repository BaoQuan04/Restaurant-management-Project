package com.project.restaurant.exception;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;

@Getter
@AllArgsConstructor
@NoArgsConstructor
public enum ErrorCode {
    //=============SYSTEM====================
    UNCATEGORIZED_EXCEPTION(9999, "Uncategorize Exception", HttpStatus.INTERNAL_SERVER_ERROR),
    SUCCESS(1000, "Success", HttpStatus.ACCEPTED),

    //===============USER====================
    USER_EXISTED(1001, "User existed", HttpStatus.BAD_REQUEST),
    PASSWORD_INVALID(1002,"Password must be at least 8 characters", HttpStatus.BAD_REQUEST),
    USERNAME_INVALID(1003, "Username must be at least 5 characters", HttpStatus.BAD_REQUEST),
    INVALID_KEY(1004, "Invalid message key", HttpStatus.BAD_REQUEST),
    UNAUTHENTICATED(1005, "Unauthenticated", HttpStatus.UNAUTHORIZED),
    USER_NOT_EXISTED(1006, "User dose not exist", HttpStatus.NOT_FOUND),
    UNAUTHORIZED(1007, "You do not have that permission", HttpStatus.UNAUTHORIZED),
    DISPLAYNAME_INVALID(1008, "DisplayName must be at least 5 characters", HttpStatus.BAD_REQUEST),
    USERNAME_NOT_BLANK(1009, "UserName must not be blank", HttpStatus.BAD_REQUEST),
    PASSWORD_NOT_BLANK(1010, "Password must not be blank", HttpStatus.BAD_REQUEST),
    DISPLAYNAME_NOT_BLANK(1011, "DisplayName must not be blank", HttpStatus.BAD_REQUEST),
    EMAIL_NOT_BLANK(1012, "Email must not be blank", HttpStatus.BAD_REQUEST),
    EMAIL_MAX_SIZE(1013, "Email at maximum 30 characters", HttpStatus.BAD_REQUEST),
    PHONE_NOT_BLANK(1014, "Phone must not be blank", HttpStatus.BAD_REQUEST),
    PHONE_SIZE(1015, "Phone size must between 10 and 11 numbers", HttpStatus.BAD_REQUEST),
    CANNOT_RESERVED(1016, "User cannot take a reservation", HttpStatus.BAD_REQUEST),
    CANNOT_ORDER(1017, "User cannot place an order", HttpStatus.BAD_REQUEST),
    EMAIL_EXISTED(1018, "Email already in use", HttpStatus.BAD_REQUEST),
    PHONE_EXISTED(1019, "Phone number already in use", HttpStatus.BAD_REQUEST),
    WRONG_PASSWORD(1020, "Current password is incorrect", HttpStatus.BAD_REQUEST),
    NEW_PASSWORD_SAME(1021, "New password must be different from current password", HttpStatus.BAD_REQUEST),


    //===================CATEGORY======================
    CATEGORY_EXISTED(2001, "Category Existed", HttpStatus.BAD_REQUEST),
    CATEGORY_NOT_EXISTED(2004, "Category not existed", HttpStatus.NOT_FOUND),
    CATEGORY_NAME_NOT_BLANK(2002, "Category Name must not be blank", HttpStatus.BAD_REQUEST),
    CATEGORY_TYPE_NOT_BLANK(2003, "Category Type must not be blank", HttpStatus.BAD_REQUEST),

    //=================INGREDIENT=====================
    INGREDIENT_EXISTED(3001, "Ingredient Existed", HttpStatus.BAD_REQUEST),
    INGREDIENT_NOT_EXISTED(3004, "Ingredient not existed", HttpStatus.NOT_FOUND),
    INGREDIENT_NAME_NOT_BLANK(3002, "Ingredient Name must not be blank", HttpStatus.BAD_REQUEST),
    INGREDIENT_QUANTITY_NOT_BLANK(3003, "Ingredient quantity must not be blank", HttpStatus.BAD_REQUEST),

    //=============================PRODUCT================================
    PRODUCT_EXISTED(4001, "Product Existed", HttpStatus.BAD_REQUEST),
    PRODUCT_NOT_EXISTED(4002, "Product not existed", HttpStatus.NOT_FOUND),
    PRODUCT_NAME_NOT_BLANK(4003, "Product Name must not be blank", HttpStatus.BAD_REQUEST),
    PRODUCT_UNIT_NAME_NOT_BLANK(4004, "Product UnitName must not be blank", HttpStatus.BAD_REQUEST),
    PRODUCT_STATUS_NOT_BLANK(4005, "Product Status must not be blank", HttpStatus.BAD_REQUEST),
    PRODUCT_IMAGE_URL_NOT_BLANK(4006, "Product Image Url must not be blank", HttpStatus.BAD_REQUEST),
    PRODUCT_PRICE_NOT_BLANK(4007, "Product Price must not be blank", HttpStatus.BAD_REQUEST),
    PRODUCT_DESCRIPTION_NOT_BLANK(4008, "Product Description must not be blank", HttpStatus.BAD_REQUEST),
    PRODUCT_INGREDIENTS_NOT_BLANK(4009, "Product list of ingredients must not be blank", HttpStatus.BAD_REQUEST),

    //===========================REVIEW======================================
    REVIEW_EXISTED(5001, "Review Existed", HttpStatus.BAD_REQUEST),
    REVIEW_NOT_EXISTED(5002, "Review not existed", HttpStatus.NOT_FOUND),
    REVIEW_TITLE_INVALID(5003, "Review Title must not be blank and maximum 100 characters", HttpStatus.BAD_REQUEST),
    REVIEW_COMMENT_INVALID(5004, "Review Comment must not be blank and maximum 1000 characters", HttpStatus.BAD_REQUEST),

    //=========================ORDER_ITEM======================================
    ORDER_ITEM_EXISTED(6001, "OrderItem Existed", HttpStatus.BAD_REQUEST),
    ORDER_ITEM_NOT_EXISTED(6002, "OrderItem not existed", HttpStatus.NOT_FOUND),
    PRICE_IN_PURCHASE_INVALID(6003, "OrderItem Price in purchase must not be blank", HttpStatus.BAD_REQUEST),
    QUANTITY_INVALID(6004, "OrderItem Quantity must not be blank ", HttpStatus.BAD_REQUEST),
    PRODUCT_IN_ORDER_ITEM_INVALID(6005, "Product in OrderItem must not be blank", HttpStatus.BAD_REQUEST),

//=========================ORDER=======================================
    ORDER_NOT_EXISTED(7001, "Order does not exist", HttpStatus.NOT_FOUND),
    ORDER_ITEMS_EMPTY(7002, "Order must have at least one item", HttpStatus.BAD_REQUEST),
    TOTAL_PRICE_INVALID(7003, "Total price must be a positive number", HttpStatus.BAD_REQUEST),
    PAYMENT_TIME_INVALID(7004, "Payment time cannot be in the future", HttpStatus.BAD_REQUEST),
    ORDER_USER_INVALID(7005, "Order must belong to a valid user", HttpStatus.BAD_REQUEST),
    OUT_OF_INGREDIENT_INVALID(7006, "Ingredients are not enough to meet the order", HttpStatus.BAD_REQUEST),
    INVALID_TO_ORDER(7007, "Customer must complete the payment to continue a new order", HttpStatus.BAD_REQUEST),
    INVALID_TO_DELETE_ORDER(7008, "You cannot cancel this order while it has been confirmed", HttpStatus.BAD_REQUEST),
    ORDER_STATUS_INVALID(7009, "Order Status must not be null or has a valid form ", HttpStatus.BAD_REQUEST),
    INVALID_ORDER_STATUS_TRANSITION(7010, "The order transition of the staus is not valid", HttpStatus.BAD_REQUEST),
    CANNOT_CANCEL_ORDER(7011,"You cannot cancel the order while it is in preparing !", HttpStatus.BAD_REQUEST),
    MULTI_TABLE_PAYMENT_REQUIRES_OWNER(7012, "Only the person who made this multi-table reservation can pay for it", HttpStatus.FORBIDDEN),
    MULTI_TABLE_ORDER_MUST_PAY_ALL(7013, "Orders belonging to a multi-table reservation must be paid together via bulk checkout", HttpStatus.BAD_REQUEST),

    //=================================TABLE_TYPE====================================
    TABLE_TYPE_NOT_EXISTED(8001, "Table type does not exist", HttpStatus.NOT_FOUND),
    TABLE_STYLE_INVALID(8002, "Invalid table style", HttpStatus.BAD_REQUEST),
    TABLE_PRICE_INVALID(8003, "Price must be greater than or equal to 0", HttpStatus.BAD_REQUEST),
    TABLE_TYPE_ALREADY_EXISTED(8004, "This table type/style already exists", HttpStatus.CONFLICT),
    TABLE_TYPE_IN_USE(8005, "Cannot delete table type because it is currently assigned to tables", HttpStatus.CONFLICT),

    //===============================TABLE===========================================
    TABLE_NOT_EXISTED(9001, "Table type does not exist", HttpStatus.NOT_FOUND),
    TABLE_MAX_SLOT_INVALID(9002, "Max_slot must be a positive number", HttpStatus.BAD_REQUEST),
    TABLE_STATUS_INVALID(9003, "Table Status must AVAILABLE or OCCUPIED", HttpStatus.BAD_REQUEST),
    TABLE_ALREADY_EXISTED(9004, "This table has already existed", HttpStatus.CONFLICT),
    TABLE_IS_OCCUPIED(9005, "Table is occupied by another order", HttpStatus.CONFLICT),
    TABLE_TYPE_MUST_BE_SAME(9006, "When booking multiple tables, they must be of the same type", HttpStatus.BAD_REQUEST),

    //=========================ORDER_TABLE (Mapping)===========================
    ORDER_TABLE_NOT_EXISTED(10001, "Order Table mapping does not exist", HttpStatus.NOT_FOUND),
    ORDER_TABLE_ALREADY_JOINED(10002, "This table is already joined to this order", HttpStatus.BAD_REQUEST),
    CANNOT_RELEASE_TABLE(10003, "Cannot release table while order is not completed or cancelled", HttpStatus.BAD_REQUEST),
    ORDER_TABLE_LIST_EMPTY(10004, "Order must be assigned to at least one table", HttpStatus.BAD_REQUEST),
    INVALID_TABLE_FOR_ORDER(10005, "The selected table is not suitable for this order", HttpStatus.BAD_REQUEST),

    //=========================RESERVATION=======================================
    RESERVATION_NOT_EXISTED(11001, "Reservation does not exist", HttpStatus.NOT_FOUND),
    RESERVATION_TIME_INVALID(11002, "Reservation time must be in the future", HttpStatus.BAD_REQUEST),
    RESERVATION_STATUS_INVALID(11003, "Invalid reservation status transition", HttpStatus.BAD_REQUEST),
    RESERVATION_USER_INVALID(11004, "Only Customers can make a reservation", HttpStatus.FORBIDDEN),
    RESERVATION_CONFLICT(11005, "The table is already booked or occupied during this time", HttpStatus.CONFLICT),
    RESERVATION_DEPOSIT_REQUIRED(11006, "Deposit is required to confirm this reservation", HttpStatus.PAYMENT_REQUIRED),
    RESERVATION_EXPIRED(11007, "Reservation has expired (exceeded check-in buffer time)", HttpStatus.GONE),
    RESERVATION_CANNOT_CANCEL(11008, "Chỉ được huỷ bàn trước 2 tiếng so với giờ nhận bàn.", HttpStatus.BAD_REQUEST),
    RESERVATION_GUESTS_INVALID(11009, "Number of guests must be at least 1", HttpStatus.BAD_REQUEST),
    RESERVATION_ALREADY_CHECKED_IN(11010, "This reservation has already been checked in", HttpStatus.BAD_REQUEST),
    RESERVATION_DEPOSIT_INVALID(11011, "Deposit amount cannot be negative", HttpStatus.BAD_REQUEST),

    //=========================RESERVATION_TABLE (Mapping)=======================
    RESERVATION_TABLE_NOT_EXISTED(12001, "Reservation table mapping does not exist", HttpStatus.NOT_FOUND),
    RESERVATION_TABLE_LIST_EMPTY(12002, "At least one table must be selected for reservation", HttpStatus.BAD_REQUEST),
    RESERVATION_TABLE_TYPE_MISMATCH(12003, "All selected tables must be of the same type", HttpStatus.BAD_REQUEST),
    TABLE_NOT_AVAILABLE_FOR_RESERVATION(12004, "Selected table is not available for this time slot", HttpStatus.CONFLICT),
    RESERVATION_TABLE_CAPACITY_INSUFFICIENT(12005, "Selected tables do not have enough seats for all guests", HttpStatus.BAD_REQUEST),

    //=========================PAYMENT (MoMo)=======================================
    MOMO_PAYMENT_INIT_FAILED(13001, "Failed to initiate MoMo payment, please try again", HttpStatus.BAD_GATEWAY),
    MOMO_SIGNATURE_INVALID(13002, "MoMo IPN signature is invalid", HttpStatus.UNAUTHORIZED),
    MOMO_ORDER_NOT_PAYABLE(13003, "Order is not in a payable state for MoMo", HttpStatus.BAD_REQUEST),
    PAYMENT_METHOD_MOMO_REQUIRED(13004, "This order must be paid via MoMo payment gateway", HttpStatus.BAD_REQUEST),

    //=========================TRANSACTION=======================================
    TRANSACTION_NOT_EXISTED(14001, "Transaction does not exist", HttpStatus.NOT_FOUND),
    ;

    private int code;
    private String message;
    private HttpStatusCode statusCode;

}
