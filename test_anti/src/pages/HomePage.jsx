import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/apiService';
import { allItems } from '../data/menuData';
import './HomePage.css';

const fallbackSignatureDishes = allItems
  .filter(item => ['SIGNATURE', 'POPULAR'].includes(item.badge))
  .slice(0, 4)
  .map(item => ({
    id: item.id,
    name: item.name,
    desc: item.description,
    price: item.price,
    image: item.image,
    rating: item.rating,
    tag: item.badge,
  }));

function mapMenuDish(item) {
  return {
    id: item.productId ?? item.id,
    name: item.name,
    desc: item.description,
    price: item.price,
    image: item.imageUrl ?? item.image,
    rating: item.rating ?? 4.5,
    tag: item.badge ?? (item.status === 'OUT_OF_STOCK' ? 'HẾT HÀNG' : null),
  };
}

const fallbackReviews = [
  { id: 1, name: 'Nguyễn Minh Anh', rating: 5, text: '"Best pho in the city. The broth is incredibly rich and authentic. Tastes just like my grandmother\'s recipe back home in Hanoi!"' },
  { id: 2, name: 'Sarah Thompson', rating: 5, text: '"A hidden gem! The Viet Green experience is unlike no other. Every dish tells a story of Vietnamese heritage. My favourite is the Pho Dac Biet!"' },
  { id: 3, name: 'Trần Hoàng Long', rating: 5, text: '"Mình đã thử qua rất nhiều quán phở ở Hà Nội nhưng Viet Green vẫn là số 1. Không khí ấm cúng, phục vụ nhanh và món ăn cực ngon!"' },
];

const stats = [
  { value: '24+', label: 'Năm kinh nghiệm' },
  { value: '150+', label: 'Món đặc trưng' },
  { value: '50K+', label: 'Khách hài lòng' },
  { value: '4.9★', label: 'Điểm trung bình' },
];

function StarRow({ count = 5 }) {
  return (
    <div className="star-row">
      {Array.from({ length: count }).map((_, i) => (
        <svg key={i} width="16" height="16" viewBox="0 0 24 24" fill="#f4a023" stroke="#f4a023" strokeWidth="1.5">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      ))}
    </div>
  );
}

function SigCardSkeleton() {
  return (
    <div className="sig-card sig-card-skeleton">
      <div className="sig-skeleton-img" />
      <div className="sig-card-body" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="sig-skeleton-line" style={{ width: '40%', height: 12 }} />
        <div className="sig-skeleton-line" style={{ width: '75%', height: 16 }} />
        <div className="sig-skeleton-line" style={{ width: '60%', height: 12 }} />
        <div className="sig-skeleton-line" style={{ width: '45%', height: 14, marginTop: 4 }} />
      </div>
    </div>
  );
}

function ReviewCardSkeleton() {
  return (
    <div className="review-home-card" style={{ pointerEvents: 'none' }}>
      <div style={{ display: 'flex', gap: 3 }}>
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} style={{ width: 16, height: 16, borderRadius: 4, background: 'rgba(255,255,255,0.15)' }} />
        ))}
      </div>
      <div style={{ height: 14, width: '90%', borderRadius: 6, background: 'rgba(255,255,255,0.12)' }} />
      <div style={{ height: 14, width: '70%', borderRadius: 6, background: 'rgba(255,255,255,0.10)' }} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4 }}>
        <div style={{ width: 38, height: 38, borderRadius: '50%', background: 'rgba(255,255,255,0.12)' }} />
        <div style={{ height: 13, width: 100, borderRadius: 6, background: 'rgba(255,255,255,0.12)' }} />
      </div>
    </div>
  );
}

export default function HomePage() {
  const navigate = useNavigate();
  const [heroVisible, setHeroVisible] = useState(false);
  const [signatureDishes, setSignatureDishes] = useState([]);
  const [loadingDishes, setLoadingDishes] = useState(true);
  const [homeReviews, setHomeReviews] = useState([]);
  const [loadingReviews, setLoadingReviews] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setHeroVisible(true), 100);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    let mounted = true;

    api.products.getAll()
      .then(data => {
        if (!mounted) return;
        const dishes = Array.isArray(data) && data.length > 0
          ? data.filter(i => i.status !== 'OUT_OF_STOCK').slice(0, 4).map(mapMenuDish)
          : fallbackSignatureDishes;
        setSignatureDishes(dishes);
      })
      .catch(() => { if (mounted) setSignatureDishes(fallbackSignatureDishes); })
      .finally(() => { if (mounted) setLoadingDishes(false); });

    return () => { mounted = false; };
  }, []);

  /* ── Fetch real reviews from DB ── */
  useEffect(() => {
    let mounted = true;

    api.reviews.getAll()
      .then(data => {
        if (!mounted) return;
        const list = Array.isArray(data) ? data : [];
        if (list.length > 0) {
          // Map DB reviews to display format, take latest 3
          const mapped = list.slice(0, 3).map(r => ({
            id: r.reviewId,
            name: r.userDto?.displayName || r.userDto?.userName || 'Khách hàng',
            rating: r.rating || 5,
            text: `"${r.comment}"`,
            stars: r.rating || 5,
            avatarUrl: r.userDto?.avatarUrl || null,
          }));
          setHomeReviews(mapped);
        } else {
          setHomeReviews(fallbackReviews);
        }
      })
      .catch(() => { if (mounted) setHomeReviews(fallbackReviews); })
      .finally(() => { if (mounted) setLoadingReviews(false); });

    return () => { mounted = false; };
  }, []);

  return (
    <div className="home-page">

      {/* ── HERO ── */}
      <section className="hero-section">
        <div className="hero-bg" style={{ backgroundImage: 'url(/canva-bustling-hanoi-street-scene-with-rickshaw-MAG69eFCJ68.jpg)' }} />
        <div className="hero-overlay" />
        <div className={`hero-content ${heroVisible ? 'visible' : ''}`}>
          <p className="hero-sub-label">✦ Ẩm thực Việt Nam chuẩn vị</p>
          <h1 className="hero-title">Viet Green<br />Restaurant</h1>
          <p className="hero-desc">
            Hành trình ẩm thực giữa lòng Hà Nội,<br />
            nơi mỗi món ăn kể một câu chuyện về truyền thống và sự tận tâm.
          </p>
          <div className="hero-btns">
            <button className="btn-primary" onClick={() => navigate('/menu')}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17" />
                <circle cx="9" cy="20" r="1" /><circle cx="20" cy="20" r="1" />
              </svg>
              Xem thực đơn
            </button>
            <button className="btn-outline" onClick={() => navigate('/reservation')}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              Đặt bàn
            </button>
          </div>
        </div>

        {/* Scroll indicator */}
        <div className="hero-scroll">
          <span>Cuộn để khám phá</span>
          <div className="scroll-dot" />
        </div>
      </section>

      {/* ── STATS BAR ── */}
      <section className="stats-bar">
        {stats.map((s, i) => (
          <div key={i} className="stat-item">
            <span className="stat-value">{s.value}</span>
            <span className="stat-label">{s.label}</span>
          </div>
        ))}
      </section>

      {/* ── ABOUT ── */}
      <section className="about-section">
        <div className="about-inner">
          <div className="about-text">
            <span className="section-eyebrow">Về chúng tôi</span>
            <h2 className="section-title">Hành trình ẩm thực<br />qua Việt Nam</h2>
            <p className="about-para">
              Viet Green ra đời giữa lòng phố cổ Hà Nội từ một niềm tin giản dị: món ăn ngon có thể kết nối con người. Đội ngũ bếp của chúng tôi dành nhiều năm hoàn thiện các công thức truyền thống, sử dụng nguyên liệu địa phương tươi mới và kỹ thuật nấu nướng chuẩn mực.
            </p>
            <p className="about-para">
              Từ nồi nước dùng phở được hầm chậm trong 24 giờ đến hương vị thanh mát của gỏi cuốn, mỗi món ăn là một lời mời cảm nhận tinh thần ẩm thực Việt.
            </p>
            <button className="btn-green-outline" onClick={() => navigate('/menu')}>
              Khám phá thực đơn
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" />
              </svg>
            </button>
          </div>
          <div className="about-image-wrap">
            <img src="/pexels-quang-nguyen-vinh-222549-29000057.jpg" alt="Restaurant interior with lanterns" className="about-image" />
            <div className="about-image-badge">
              <span className="badge-number">24+</span>
              <span className="badge-text">Năm<br />tận tâm</span>
            </div>
          </div>
        </div>
      </section>

      {/* ── STORY ── */}
      <section className="story-section">
        <div className="story-inner">
          <div className="story-image-wrap">
            <img src="/images2362953_11a.jpg" alt="Đầu bếp đang nấu món Việt truyền thống" className="story-image" />
            <div className="story-tag-badge">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
              </svg>
              Đầu bếp được vinh danh
            </div>
          </div>
          <div className="story-text">
            <span className="section-eyebrow">Câu chuyện của chúng tôi</span>
            <h2 className="section-title">Câu chuyện về truyền thống<br />và sự tươi mới</h2>
            <p className="story-para">
              Bếp trưởng Nguyễn Văn Phúc mang hơn 20 năm kinh nghiệm vào từng món ăn. Từng làm việc tại các nhà hàng nổi tiếng ở Hà Nội và đi qua nhiều vùng miền Việt Nam, anh xây dựng thực đơn tôn trọng truyền thống nhưng vẫn phù hợp với khẩu vị hiện đại.
            </p>
            <p className="story-para">
              "Food is memory. Every spoonful of pho should bring you home," says Chef Phúc. That philosophy drives our kitchen each and every day — from the first simmer at 4:00 AM to the last table served at night.
            </p>
            <div className="story-features">
              {['Nguyên liệu tươi từ địa phương', 'Công thức gia truyền', 'Nước dùng tự nhiên 100%', 'Không bột ngọt, không làm tắt'].map(f => (
                <div key={f} className="story-feature">
                  <span className="feature-check">✓</span>
                  {f}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── SIGNATURE SELECTION ── */}
      <section className="signature-section">
        <div className="signature-inner">
          <div className="signature-header">
            <div>
              <span className="section-eyebrow">Món đặc trưng</span>
              <h2 className="section-title" style={{ marginTop: 6 }}>Lựa chọn nổi bật</h2>
            </div>
            <button className="btn-green-outline" onClick={() => navigate('/menu')}>
              Xem tất cả
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" />
              </svg>
            </button>
          </div>

          <div className="signature-grid">
            {loadingDishes
              ? Array.from({ length: 4 }).map((_, i) => <SigCardSkeleton key={i} />)
              : signatureDishes.map(dish => (
                <div key={dish.id} className="sig-card" onClick={() => navigate(`/menu/${dish.id}`)}>
                  <div className="sig-card-img-wrap">
                    <img src={dish.image} alt={dish.name} className="sig-card-img" />
                    {dish.tag && <span className="sig-tag">{dish.tag}</span>}
                  </div>
                  <div className="sig-card-body">
                    <div className="sig-card-rating">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="#f4a023" stroke="#f4a023" strokeWidth="1.5">
                        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                      </svg>
                      <span>{dish.rating}</span>
                    </div>
                    <h3 className="sig-card-name">{dish.name}</h3>
                    <p className="sig-card-desc">{dish.desc}</p>
                    <p className="sig-card-price">{dish.price.toLocaleString('vi-VN')} VND</p>
                  </div>
                </div>
              ))
            }
          </div>
        </div>
      </section>

      {/* ── GUEST REVIEWS (from database) ── */}
      <section className="reviews-home-section">
        <div className="reviews-home-inner">
          <div style={{ textAlign: 'center', marginBottom: 40 }}>
            <span className="section-eyebrow">Khách hàng nói gì</span>
            <h2 className="section-title" style={{ marginTop: 8 }}>Trải nghiệm của khách</h2>
          </div>
          <div className="reviews-home-grid">
            {loadingReviews
              ? Array.from({ length: 3 }).map((_, i) => <ReviewCardSkeleton key={i} />)
              : homeReviews.map(r => (
                <div key={r.id} className="review-home-card">
                  <StarRow count={r.stars || r.rating || 5} />
                  <p className="review-home-text">{r.text}</p>
                  <div className="review-home-author">
                    <div className="review-home-avatar">
                      {r.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                    </div>
                    <span className="review-home-name">{r.name}</span>
                  </div>
                </div>
              ))
            }
          </div>
          {/* ── "Xem tất cả đánh giá" button ── */}
          <div style={{ textAlign: 'center', marginTop: 40 }}>
            <button
              className="btn-outline"
              onClick={() => navigate('/reviews')}
              style={{
                borderColor: 'rgba(255,255,255,0.45)',
                fontSize: 14.5,
                padding: '12px 28px',
              }}
            >
              Xem tất cả đánh giá
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" />
              </svg>
            </button>
          </div>
        </div>
      </section>

      {/* ── CTA BANNER ── */}
      <section className="cta-section">
        <div className="cta-inner">
          <h2 className="cta-title">Sẵn sàng cho một trải nghiệm<br />ẩm thực Việt chuẩn vị?</h2>
          <p className="cta-sub">Đặt bàn ngay hôm nay và để chúng tôi đưa bạn vào hành trình hương vị Việt Nam.</p>
          <div className="cta-btns">
            <button className="btn-primary" onClick={() => navigate('/menu')}>
              Gọi món ngay
            </button>
            <button className="btn-outline-white" onClick={() => navigate('/reservation')}>
              Đặt bàn
            </button>
          </div>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer className="home-footer">
        <div className="footer-inner">
          <div className="footer-brand">
            <div className="footer-logo">
              <span>🌿</span>
              <span className="footer-logo-text">Viet Green</span>
            </div>
            <p className="footer-tagline">Ẩm thực Việt Nam chuẩn vị<br />từ trái tim Hà Nội.</p>
            <div className="footer-socials">
              {['f', 'in', 'ig'].map(s => (
                <button key={s} className="social-btn">{s}</button>
              ))}
            </div>
          </div>

          <div className="footer-links-group">
            <h4>Điều hướng</h4>
            <ul>
              <li><button onClick={() => navigate('/')}>Trang chủ</button></li>
              <li><button onClick={() => navigate('/menu')}>Thực đơn</button></li>
              <li><button onClick={() => navigate('/reservation')}>Đặt bàn</button></li>
              <li><button onClick={() => navigate('/reviews')}>Đánh giá</button></li>
            </ul>
          </div>

          <div className="footer-links-group">
            <h4>Liên hệ</h4>
            <ul>
              <li>📍 12 Hàng Gai, Hoàn Kiếm, Hà Nội</li>
              <li>📞 +84 24 3825 1234</li>
              <li>✉️ hello@vietgreen.vn</li>
              <li>🕐 7:00 AM – 10:00 PM daily</li>
            </ul>
          </div>

          <div className="footer-reserve">
            <h4>Đặt bàn</h4>
            <p>Thưởng thức ẩm thực Việt chuẩn vị trong không gian ấm cúng và thân thiện.</p>
            <button className="btn-primary" style={{ marginTop: 14, padding: '10px 24px' }} onClick={() => navigate('/reservation')}>
              Đặt ngay
            </button>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 Nhà hàng Viet Green. Bảo lưu mọi quyền.</span>
        </div>
      </footer>
    </div>
  );
}
