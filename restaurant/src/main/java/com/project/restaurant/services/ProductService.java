package com.project.restaurant.services;

import com.project.restaurant.domain.entities.ProductEntity;
import org.springframework.data.domain.Page;

import java.util.List;
import java.util.UUID;

public interface ProductService {

    // Lấy toàn bộ sản phẩm (dùng ở chỗ không cần phân trang, vd admin load hết)
    List<ProductEntity> findAll();

    /**
     * Lấy sản phẩm theo trang.
     * @param page  trang hiện tại (0-indexed: trang 1 của FE → gửi 0 lên đây)
     * @param size  số sản phẩm mỗi trang
     * @return Page chứa danh sách + metadata: totalPages, totalElements, ...
     */
    Page<ProductEntity> findAllPaged(int page, int size);

    ProductEntity saveProductWithIngredients(ProductEntity productEntity);

    ProductEntity fullUpdate(ProductEntity productEntity);

    ProductEntity findOne(UUID id);

    ProductEntity findById(UUID id);

    boolean isExists(UUID id);

    ProductEntity partialUpdate(UUID id, ProductEntity productEntity);

    void delete(UUID id);

    // Lấy toàn bộ sản phẩm theo category (không phân trang)
    List<ProductEntity> findByCategory(UUID categoryId);

    /**
     * Lấy sản phẩm theo category + trang.
     * @param categoryId ID của category cần lọc
     * @param page       trang (0-indexed)
     * @param size       số sản phẩm mỗi trang
     */
    Page<ProductEntity> findByCategoryPaged(UUID categoryId, int page, int size);
}
