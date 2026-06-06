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
    tag: item.badge ?? (item.status === 'OUT_OF_STOCK' ? 'OUT OF STOCK' : null),
  };
}

const FALLBACK_REVIEWS = [
  { id: 1, name: 'Nguyễn Minh Anh', rating: 5, text: '"Pasta ở đây ngon nhất Hà Nội! Sốt carbonara đậm đà, mỳ vừa chín tới, không thể tin được đây là ẩm thực Ý chính hiệu ngay giữa lòng thành phố."' },
  { id: 2, name: 'Trần Thu Hà',   rating: 5, text: '"Một trải nghiệm tuyệt vời! Pizza từ lò nướng củi thơm lừng, đế giòn rụm nhưng phần nhân lại mềm và đầy ắp topping. Sẽ quay lại nhiều lần nữa!"' },
  { id: 3, name: 'Lê Hoàng Phúc',  rating: 5, text: '"Không gian nhà hàng rất lãng mạn, thích hợp cho các buổi hẹn hò. Tiramisu ở đây là món tráng miệng ngon nhất mình từng ăn, không hề bị ngấy!"' },
];

const stats = [
  { value: '15+', label: 'Năm Kinh Nghiệm' },
  { value: '80+', label: 'Món Ý Đặc Sắc' },
  { value: '30K+', label: 'Thực Khách Hài Lòng' },
  { value: '4.9★', label: 'Đánh Giá Trung Bình' },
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

export default function HomePage() {
  const navigate = useNavigate();
  const [heroVisible, setHeroVisible] = useState(false);
  const [signatureDishes, setSignatureDishes] = useState([]);
  const [loadingDishes, setLoadingDishes] = useState(true);
  const [reviews, setReviews] = useState(FALLBACK_REVIEWS);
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

  useEffect(() => {
    let mounted = true;

    api.reviews.getAll()
      .then(data => {
        if (!mounted) return;
        if (Array.isArray(data) && data.length > 0) {
          setReviews(data.map(r => ({
            id: r.reviewId,
            name: r.userDto?.displayName || r.userDto?.userName || 'Khách hàng',
            rating: r.rating ?? 5,
            text: `"${r.comment}"`,
          })));
        }
      })
      .catch(() => {})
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
          <p className="hero-sub-label">✦ Ẩm Thực Ý Chính Hiệu</p>
          <h1 className="hero-title">La Verde<br />Ristorante</h1>
          <p className="hero-desc">
            Hành trình ẩm thực đến trái tim nước Ý —<br />
            nơi mỗi món ăn kể câu chuyện về truyền thống và đam mê.
          </p>
          <div className="hero-btns">
            <button className="btn-primary" onClick={() => navigate('/menu')}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17" />
                <circle cx="9" cy="20" r="1" /><circle cx="20" cy="20" r="1" />
              </svg>
              Xem Thực Đơn
            </button>
            <button className="btn-outline" onClick={() => navigate('/reservation')}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              Đặt Bàn Ngay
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
            <span className="section-eyebrow">Về Chúng Tôi</span>
            <h2 className="section-title">Hành Trình Ẩm Thực<br />Đến Nước Ý</h2>
            <p className="about-para">
              Ra đời với niềm tin rằng ẩm thực Ý chính hiệu có thể chạm đến trái tim mọi người, La Verde được thành lập bởi những người yêu mến văn hóa Địa Trung Hải. Đội ngũ đầu bếp của chúng tôi đã trải qua nhiều năm tu nghiệp tại Ý để mang về những công thức cổ điển được truyền qua nhiều thế hệ.
            </p>
            <p className="about-para">
              Từ những chiếc pizza nướng trong lò củi truyền thống giòn rụm thơm lừng, đến những đĩa pasta tươi trộn sốt carbonara béo ngậy — mỗi món ăn là một lời mời khám phá linh hồn của ẩm thực Ý.
            </p>
            <button className="btn-green-outline" onClick={() => navigate('/menu')}>
              Khám Phá Thực Đơn
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" />
              </svg>
            </button>
          </div>
          <div className="about-image-wrap">
            <img src="/pexels-quang-nguyen-vinh-222549-29000057.jpg" alt="Không gian nhà hàng Ý ấm cúng" className="about-image" />
            <div className="about-image-badge">
              <span className="badge-number">15+</span>
              <span className="badge-text">Năm<br />Kinh Nghiệm</span>
            </div>
          </div>
        </div>
      </section>

      {/* ── STORY ── */}
      <section className="story-section">
        <div className="story-inner">
          <div className="story-image-wrap">
            <img src="/images2362953_11a.jpg" alt="Đầu bếp chế biến món Ý truyền thống" className="story-image" />
            <div className="story-tag-badge">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
              </svg>
              Đầu Bếp Đạt Giải Thưởng
            </div>
          </div>
          <div className="story-text">
            <span className="section-eyebrow">Câu Chuyện Của Chúng Tôi</span>
            <h2 className="section-title">Truyền Thống Ẩm Thực Ý<br />Và Nguyên Liệu Tươi Ngon</h2>
            <p className="story-para">
              Bếp trưởng Marco Rossi mang đến hơn 20 năm kinh nghiệm ẩm thực từ các nhà hàng danh tiếng tại Rome và Florence. Được đào tạo bài bản tại Học viện Ẩm thực Ý, ông đã tạo nên một thực đơn tôn vinh di sản culinary lâu đời của đất nước hình chiếc ủng.
            </p>
            <p className="story-para">
              "Ẩm thực Ý không chỉ là đồ ăn — đó là cách người Ý yêu thương nhau," Chef Marco chia sẻ. Triết lý đó thắp sáng bếp của chúng tôi mỗi ngày — từ mẻ bột pasta được nhào lúc 5 giờ sáng đến chiếc pizza cuối cùng ra lò lúc đêm muộn.
            </p>
            <div className="story-features">
              {['Nguyên liệu nhập khẩu từ Ý', 'Công thức gia truyền chính gốc', 'Lò nướng củi truyền thống', 'Không dùng chất bảo quản'].map(f => (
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
              <span className="section-eyebrow">Món Đặc Biệt</span>
              <h2 className="section-title" style={{ marginTop: 6 }}>Tinh Hoa Ẩm Thực Ý</h2>
            </div>
            <button className="btn-green-outline" onClick={() => navigate('/menu')}>
              Xem Tất Cả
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

      {/* ── GUEST REVIEWS ── */}
      <section className="reviews-home-section">
        <div className="reviews-home-inner">
          <div style={{ textAlign: 'center', marginBottom: 40 }}>
            <span className="section-eyebrow">Thực Khách Nói Gì</span>
            <h2 className="section-title" style={{ marginTop: 8 }}>Cảm Nhận Của Thực Khách</h2>
            <button className="btn-green-outline" style={{ marginTop: 16, color: '#fff', borderColor: '#fff' }} onClick={() => navigate('/reviews')}>
              Xem Tất Cả Đánh Giá
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" />
              </svg>
            </button>
          </div>
          <div className="reviews-home-grid">
            {loadingReviews
              ? Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="review-home-card sig-card-skeleton" style={{ minHeight: 160 }}>
                    <div className="sig-skeleton-line" style={{ width: '40%', height: 14, marginBottom: 12 }} />
                    <div className="sig-skeleton-line" style={{ width: '90%', height: 12, marginBottom: 6 }} />
                    <div className="sig-skeleton-line" style={{ width: '70%', height: 12, marginBottom: 20 }} />
                    <div className="sig-skeleton-line" style={{ width: '35%', height: 12 }} />
                  </div>
                ))
              : reviews.map(r => (
                  <div key={r.id} className="review-home-card">
                    <StarRow count={r.rating} />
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
        </div>
      </section>

      {/* ── CTA BANNER ── */}
      <section className="cta-section">
        <div className="cta-inner">
          <h2 className="cta-title">Sẵn Sàng Cho Một Trải Nghiệm<br />Ẩm Thực Ý Chính Hiệu?</h2>
          <p className="cta-sub">Đặt bàn ngay hôm nay và để chúng tôi đưa bạn vào hành trình khám phá hương vị Địa Trung Hải đích thực.</p>
          <div className="cta-btns">
            <button className="btn-primary" onClick={() => navigate('/menu')}>
              Đặt Món Ngay
            </button>
            <button className="btn-outline-white" onClick={() => navigate('/reservation')}>
              Đặt Bàn Trước
            </button>
          </div>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer className="home-footer">
        <div className="footer-inner">
          <div className="footer-brand">
            <div className="footer-logo">
              <span>🍕</span>
              <span className="footer-logo-text">La Verde</span>
            </div>
            <p className="footer-tagline">Ẩm thực Ý chính hiệu<br />giữa lòng Hà Nội.</p>
            <div className="footer-socials">
              {['f', 'in', 'ig'].map(s => (
                <button key={s} className="social-btn">{s}</button>
              ))}
            </div>
          </div>

          <div className="footer-links-group">
            <h4>Điều Hướng</h4>
            <ul>
              <li><button onClick={() => navigate('/')}>Trang Chủ</button></li>
              <li><button onClick={() => navigate('/menu')}>Thực Đơn</button></li>
              <li><button onClick={() => navigate('/reservation')}>Đặt Bàn</button></li>
              <li><button onClick={() => navigate('/reviews')}>Đánh Giá</button></li>
            </ul>
          </div>

          <div className="footer-links-group">
            <h4>Liên Hệ</h4>
            <ul>
              <li>📍 18 Tràng Tiền, Hoàn Kiếm, Hà Nội</li>
              <li>📞 +84 24 3936 5678</li>
              <li>✉️ hello@laverde.vn</li>
              <li>🕐 11:00 – 22:00 hàng ngày</li>
            </ul>
          </div>

          <div className="footer-reserve">
            <h4>Đặt Bàn Trước</h4>
            <p>Trải nghiệm ẩm thực Ý đích thực trong không gian ấm cúng và lãng mạn.</p>
            <button className="btn-primary" style={{ marginTop: 14, padding: '10px 24px' }} onClick={() => navigate('/reservation')}>
              Đặt Bàn Ngay
            </button>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 La Verde Ristorante. Bảo lưu mọi quyền.</span>
        </div>
      </footer>
    </div>
  );
}
