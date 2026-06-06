package com.project.restaurant.repositories;

import com.project.restaurant.domain.entities.ProductEntity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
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

    // Tìm kiếm theo tên (không phân biệt hoa/thường, chứa chuỗi con) — dùng khi có ?name=
    // Spring Data tự sinh: WHERE LOWER(name) LIKE LOWER('%?%') LIMIT ? OFFSET ?
    Page<ProductEntity> findByNameContainingIgnoreCase(String name, Pageable pageable);

    // Tìm kiếm theo tên trong một category cụ thể — dùng khi có ?name= + category filter
    // Spring Data tự sinh: WHERE category_id = ? AND LOWER(name) LIKE LOWER('%?%') LIMIT ? OFFSET ?
    Page<ProductEntity> findByCategory_CategoryIdAndNameContainingIgnoreCase(UUID id, String name, Pageable pageable);

    boolean existsByName(String name);

    ProductEntity findByName(String name);

    // Tìm tất cả Product có dùng ít nhất một trong các Ingredient vừa bị thay đổi số lượng.
    // Dùng sau khi trừ/hoàn nguyên liệu để kiểm tra lại status AVAILABLE / OUT_OF_STOCK.
    @Query("SELECT DISTINCT pi.product FROM ProductIngredientEntity pi WHERE pi.ingredient.ingredientId IN :ingredientIds")
    List<ProductEntity> findByIngredientIds(@Param("ingredientIds") Collection<UUID> ingredientIds);
}
