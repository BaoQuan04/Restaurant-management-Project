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
  { id: 1, name: 'Nguyễn Minh Anh', rating: 5, text: '"Best pho in the city. The broth is incredibly rich and authentic. Tastes just like my grandmother\'s recipe back home in Hanoi!"' },
  { id: 2, name: 'Sarah Thompson',   rating: 5, text: '"A hidden gem! The Viet Green experience is unlike no other. Every dish tells a story of Vietnamese heritage. My favourite is the Pho Dac Biet!"' },
  { id: 3, name: 'Trần Hoàng Long',  rating: 5, text: '"Mình đã thử qua rất nhiều quán phở ở Hà Nội nhưng Viet Green vẫn là số 1. Không khí ấm cúng, phục vụ nhanh và món ăn cực ngon!"' },
];

const stats = [
  { value: '24+', label: 'Years of Experience' },
  { value: '150+', label: 'Signature Dishes' },
  { value: '50K+', label: 'Happy Customers' },
  { value: '4.9★', label: 'Average Rating' },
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
          <p className="hero-sub-label">✦ Authentic Vietnamese Cuisine</p>
          <h1 className="hero-title">Viet Green<br />Restaurant</h1>
          <p className="hero-desc">
            A culinary journey through the heart of Hanoi —<br />
            where every bowl tells a story of tradition and love.
          </p>
          <div className="hero-btns">
            <button className="btn-primary" onClick={() => navigate('/menu')}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17" />
                <circle cx="9" cy="20" r="1" /><circle cx="20" cy="20" r="1" />
              </svg>
              View Menu
            </button>
            <button className="btn-outline" onClick={() => navigate('/reservation')}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              Reserve Table
            </button>
          </div>
        </div>

        {/* Scroll indicator */}
        <div className="hero-scroll">
          <span>Scroll to explore</span>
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
            <span className="section-eyebrow">About Us</span>
            <h2 className="section-title">A Culinary Journey<br />Through Vietnam</h2>
            <p className="about-para">
              Founded in the heart of Hanoi's Old Quarter, Viet Green was born from a simple belief — that great food connects people. Our chefs have spent decades perfecting recipes passed down through generations, using only the freshest local ingredients and time-honoured techniques.
            </p>
            <p className="about-para">
              From the fragrant depths of our signature pho broth, slow-simmered for 24 hours, to the delicate balance of herbs in our summer rolls, every dish is an invitation to experience the soul of Vietnamese cuisine.
            </p>
            <button className="btn-green-outline" onClick={() => navigate('/menu')}>
              Explore Menu
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" />
              </svg>
            </button>
          </div>
          <div className="about-image-wrap">
            <img src="/pexels-quang-nguyen-vinh-222549-29000057.jpg" alt="Restaurant interior with lanterns" className="about-image" />
            <div className="about-image-badge">
              <span className="badge-number">24+</span>
              <span className="badge-text">Years of<br />Excellence</span>
            </div>
          </div>
        </div>
      </section>

      {/* ── STORY ── */}
      <section className="story-section">
        <div className="story-inner">
          <div className="story-image-wrap">
            <img src="/images2362953_11a.jpg" alt="Chef cooking traditional Vietnamese food" className="story-image" />
            <div className="story-tag-badge">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
              </svg>
              Award Winning Chef
            </div>
          </div>
          <div className="story-text">
            <span className="section-eyebrow">Our Story</span>
            <h2 className="section-title">A Story of Tradition<br />and Freshness</h2>
            <p className="story-para">
              Head Chef Nguyễn Văn Phúc brings over 20 years of culinary mastery to every bowl and plate. Trained in Hanoi's finest restaurants and enriched by travels across Vietnam's diverse regions, he has crafted a menu that honours the past while embracing the present.
            </p>
            <p className="story-para">
              "Food is memory. Every spoonful of pho should bring you home," says Chef Phúc. That philosophy drives our kitchen each and every day — from the first simmer at 4:00 AM to the last table served at night.
            </p>
            <div className="story-features">
              {['Farm-to-table ingredients', 'Traditional family recipes', '100% natural broths', 'No MSG, no shortcuts'].map(f => (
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
              <span className="section-eyebrow">Our Specialties</span>
              <h2 className="section-title" style={{ marginTop: 6 }}>Signature Selection</h2>
            </div>
            <button className="btn-green-outline" onClick={() => navigate('/menu')}>
              View All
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
            <span className="section-eyebrow">What Our Guests Say</span>
            <h2 className="section-title" style={{ marginTop: 8 }}>Guest Experiences</h2>
            <button className="btn-green-outline" style={{ marginTop: 16, color: '#fff', borderColor: '#fff' }} onClick={() => navigate('/reviews')}>
              Xem tất cả đánh giá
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
          <h2 className="cta-title">Ready for an Authentic<br />Vietnamese Experience?</h2>
          <p className="cta-sub">Book your table today and let us take you on a journey through the flavours of Vietnam.</p>
          <div className="cta-btns">
            <button className="btn-primary" onClick={() => navigate('/menu')}>
              Order Now
            </button>
            <button className="btn-outline-white" onClick={() => navigate('/reservation')}>
              Make a Reservation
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
            <p className="footer-tagline">Authentic Vietnamese cuisine<br />from the heart of Hanoi.</p>
            <div className="footer-socials">
              {['f', 'in', 'ig'].map(s => (
                <button key={s} className="social-btn">{s}</button>
              ))}
            </div>
          </div>

          <div className="footer-links-group">
            <h4>Navigate</h4>
            <ul>
              <li><button onClick={() => navigate('/')}>Trang chủ</button></li>
              <li><button onClick={() => navigate('/menu')}>Thực đơn</button></li>
              <li><button onClick={() => navigate('/reservation')}>Đặt bàn</button></li>
              <li><button>About</button></li>
            </ul>
          </div>

          <div className="footer-links-group">
            <h4>Contact</h4>
            <ul>
              <li>📍 12 Hàng Gai, Hoàn Kiếm, Hà Nội</li>
              <li>📞 +84 24 3825 1234</li>
              <li>✉️ hello@vietgreen.vn</li>
              <li>🕐 7:00 AM – 10:00 PM daily</li>
            </ul>
          </div>

          <div className="footer-reserve">
            <h4>Reserve a Table</h4>
            <p>Experience authentic Vietnamese cuisine in a warm, welcoming atmosphere.</p>
            <button className="btn-primary" style={{ marginTop: 14, padding: '10px 24px' }} onClick={() => navigate('/reservation')}>
              Reserve Now
            </button>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 Viet Green Restaurant. All rights reserved.</span>
        </div>
      </footer>
    </div>
  );
}
