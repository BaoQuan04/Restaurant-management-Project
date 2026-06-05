package com.project.restaurant.unit.service;

import com.project.restaurant.domain.entities.ReviewEntity;
import com.project.restaurant.domain.entities.UserEntity;
import com.project.restaurant.exception.AppException;
import com.project.restaurant.exception.ErrorCode;
import com.project.restaurant.repositories.ReviewRepository;
import com.project.restaurant.repositories.UserRepository;
import com.project.restaurant.services.impl.ReviewServiceImpl;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ReviewServiceImplTest {

    @Mock
    ReviewRepository reviewRepository;

    @Mock
    UserRepository userRepository;

    @InjectMocks
    ReviewServiceImpl reviewService;

    private static final String TEST_USER = "customer01";

    @BeforeEach
    void setUpSecurityContext() {
        Authentication auth = mock(Authentication.class);
        SecurityContext ctx = mock(SecurityContext.class);
        when(ctx.getAuthentication()).thenReturn(auth);
        when(auth.getName()).thenReturn(TEST_USER);
        SecurityContextHolder.setContext(ctx);
    }

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    // ─── CREATE ──────────────────────────────────────────────────────────────────

    @Test
    void createReview_success_setsUserFromContext() {
        UserEntity user = UserEntity.builder().userID(UUID.randomUUID()).userName(TEST_USER).build();
        ReviewEntity input = ReviewEntity.builder().title("Ngon").comment("Rất hài lòng").rating(5).build();
        ReviewEntity saved = ReviewEntity.builder()
                .reviewId(UUID.randomUUID()).title("Ngon").comment("Rất hài lòng")
                .rating(5).userEntity(user).build();

        when(userRepository.findByUserName(TEST_USER)).thenReturn(user);
        when(reviewRepository.save(any())).thenReturn(saved);

        ReviewEntity result = reviewService.createReview(input);

        assertThat(result.getTitle()).isEqualTo("Ngon");
        assertThat(result.getUserEntity().getUserName()).isEqualTo(TEST_USER);
        verify(reviewRepository).save(any());
    }

    @Test
    void createReview_setsUserEntityOnInput() {
        UserEntity user = UserEntity.builder().userID(UUID.randomUUID()).userName(TEST_USER).build();
        ReviewEntity input = ReviewEntity.builder().title("OK").comment("Bình thường").build();

        when(userRepository.findByUserName(TEST_USER)).thenReturn(user);
        when(reviewRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        ReviewEntity result = reviewService.createReview(input);

        assertThat(result.getUserEntity()).isEqualTo(user);
    }

    // ─── FIND ALL ─────────────────────────────────────────────────────────────────

    @Test
    void findAll_returnsAllReviews() {
        ReviewEntity r1 = ReviewEntity.builder().reviewId(UUID.randomUUID()).title("A").build();
        ReviewEntity r2 = ReviewEntity.builder().reviewId(UUID.randomUUID()).title("B").build();
        when(reviewRepository.findAll()).thenReturn(List.of(r1, r2));

        List<ReviewEntity> result = reviewService.findAll();

        assertThat(result).hasSize(2);
        assertThat(result).extracting(ReviewEntity::getTitle).containsExactlyInAnyOrder("A", "B");
    }

    @Test
    void findAll_empty_returnsEmptyList() {
        when(reviewRepository.findAll()).thenReturn(List.of());

        assertThat(reviewService.findAll()).isEmpty();
    }

    // ─── FIND ONE ─────────────────────────────────────────────────────────────────

    @Test
    void findOne_found_returnsEntity() {
        UUID id = UUID.randomUUID();
        ReviewEntity entity = ReviewEntity.builder().reviewId(id).title("Tuyệt").build();
        when(reviewRepository.findById(id)).thenReturn(Optional.of(entity));

        ReviewEntity result = reviewService.findOne(id);

        assertThat(result.getReviewId()).isEqualTo(id);
    }

    @Test
    void findOne_notFound_throwsReviewNotExisted() {
        UUID id = UUID.randomUUID();
        when(reviewRepository.findById(id)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> reviewService.findOne(id))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.REVIEW_NOT_EXISTED));
    }

    // ─── IS EXISTS ────────────────────────────────────────────────────────────────

    @Test
    void isExists_existingId_returnsTrue() {
        UUID id = UUID.randomUUID();
        when(reviewRepository.existsById(id)).thenReturn(true);

        assertThat(reviewService.isExists(id)).isTrue();
    }

    @Test
    void isExists_missingId_returnsFalse() {
        UUID id = UUID.randomUUID();
        when(reviewRepository.existsById(id)).thenReturn(false);

        assertThat(reviewService.isExists(id)).isFalse();
    }

    // ─── FULL UPDATE ──────────────────────────────────────────────────────────────

    @Test
    void fullUpdate_found_returnsSavedEntity() {
        UUID id = UUID.randomUUID();
        ReviewEntity updated = ReviewEntity.builder().reviewId(id).title("Edited").comment("Updated").build();
        when(reviewRepository.existsById(id)).thenReturn(true);
        when(reviewRepository.save(updated)).thenReturn(updated);

        ReviewEntity result = reviewService.fullUpdate(id, updated);

        assertThat(result.getTitle()).isEqualTo("Edited");
    }

    @Test
    void fullUpdate_notFound_throwsReviewNotExisted() {
        UUID id = UUID.randomUUID();
        when(reviewRepository.existsById(id)).thenReturn(false);

        assertThatThrownBy(() -> reviewService.fullUpdate(id, new ReviewEntity()))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.REVIEW_NOT_EXISTED));
    }

    // ─── PARTIAL UPDATE ───────────────────────────────────────────────────────────

    @Test
    void partialUpdate_updatesTitle_keepsOtherFields() {
        UUID id = UUID.randomUUID();
        ReviewEntity existing = ReviewEntity.builder()
                .reviewId(id).title("Old").comment("Old comment").rating(3).build();
        ReviewEntity patch = ReviewEntity.builder().title("New Title").build();

        when(reviewRepository.findById(id)).thenReturn(Optional.of(existing));
        when(reviewRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        ReviewEntity result = reviewService.partialUpdate(id, patch);

        assertThat(result.getTitle()).isEqualTo("New Title");
        assertThat(result.getComment()).isEqualTo("Old comment");
        assertThat(result.getRating()).isEqualTo(3);
    }

    @Test
    void partialUpdate_updatesRating() {
        UUID id = UUID.randomUUID();
        ReviewEntity existing = ReviewEntity.builder()
                .reviewId(id).title("Tốt").comment("Hay").rating(3).build();
        ReviewEntity patch = ReviewEntity.builder().rating(5).build();

        when(reviewRepository.findById(id)).thenReturn(Optional.of(existing));
        when(reviewRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        ReviewEntity result = reviewService.partialUpdate(id, patch);

        assertThat(result.getRating()).isEqualTo(5);
        assertThat(result.getTitle()).isEqualTo("Tốt");
    }

    @Test
    void partialUpdate_notFound_throwsReviewNotExisted() {
        UUID id = UUID.randomUUID();
        when(reviewRepository.findById(id)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> reviewService.partialUpdate(id, new ReviewEntity()))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.REVIEW_NOT_EXISTED));
    }

    // ─── DELETE ───────────────────────────────────────────────────────────────────

    @Test
    void delete_success_callsDeleteById() {
        UUID id = UUID.randomUUID();
        when(reviewRepository.existsById(id)).thenReturn(true);

        reviewService.delete(id);

        verify(reviewRepository).deleteById(id);
    }

    @Test
    void delete_notFound_throwsReviewNotExisted() {
        UUID id = UUID.randomUUID();
        when(reviewRepository.existsById(id)).thenReturn(false);

        assertThatThrownBy(() -> reviewService.delete(id))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getErrorCode())
                        .isEqualTo(ErrorCode.REVIEW_NOT_EXISTED));

        verify(reviewRepository, never()).deleteById(any());
    }

    // ─── GET MY REVIEWS ───────────────────────────────────────────────────────────

    @Test
    void getMyReviews_returnsReviewsOfCurrentUser() {
        UserEntity user = UserEntity.builder().userID(UUID.randomUUID()).userName(TEST_USER).build();
        ReviewEntity r1 = ReviewEntity.builder().reviewId(UUID.randomUUID()).title("R1").userEntity(user).build();
        ReviewEntity r2 = ReviewEntity.builder().reviewId(UUID.randomUUID()).title("R2").userEntity(user).build();

        when(userRepository.findByUserName(TEST_USER)).thenReturn(user);
        when(reviewRepository.findByUserEntity(user)).thenReturn(List.of(r1, r2));

        List<ReviewEntity> result = reviewService.getMyReviews();

        assertThat(result).hasSize(2);
        assertThat(result).extracting(ReviewEntity::getTitle).containsExactlyInAnyOrder("R1", "R2");
    }

    @Test
    void getMyReviews_noReviews_returnsEmptyList() {
        UserEntity user = UserEntity.builder().userID(UUID.randomUUID()).userName(TEST_USER).build();
        when(userRepository.findByUserName(TEST_USER)).thenReturn(user);
        when(reviewRepository.findByUserEntity(user)).thenReturn(List.of());

        assertThat(reviewService.getMyReviews()).isEmpty();
    }
}
