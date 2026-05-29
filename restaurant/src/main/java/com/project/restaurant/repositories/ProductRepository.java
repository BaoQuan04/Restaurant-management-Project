package com.project.restaurant.repositories;

import com.project.restaurant.domain.entities.ProductEntity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

/**
 * JpaRepository mở rộng CrudRepository — không mất method nào cũ.
 * Thêm: findAll(Pageable) → trả Page<T> (Spring tự sinh SQL LIMIT/OFFSET)
 */
@Repository
public interface ProductRepository extends JpaRepository<ProductEntity, UUID> {

    // Dùng khi cần lấy toàn bộ sản phẩm của category (không phân trang)
    List<ProductEntity> findByCategory_CategoryId(UUID id);

    // Overload phân trang: Spring sinh "WHERE category_id = ? LIMIT ? OFFSET ?"
    Page<ProductEntity> findByCategory_CategoryId(UUID id, Pageable pageable);

    boolean existsByName(String name);

    ProductEntity findByName(String name);
}
