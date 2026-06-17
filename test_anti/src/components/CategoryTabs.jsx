import React, { useRef } from 'react';
import './CategoryTabs.css';

export default function CategoryTabs({ active, onChange, searchQuery, onSearch, categories = [] }) {
  const inputRef = useRef(null);

  return (
    <div className="category-bar">
      <div className="category-tabs">
        {categories.map(cat => (
          <button
            key={cat}
            className={`category-tab ${active === cat ? 'active' : ''}`}
            onClick={() => onChange(cat)}
          >
            {cat}
          </button>
        ))}
      </div>
      <div className="search-box">
        <svg
          className="search-icon"
          width="17" height="17" viewBox="0 0 24 24"
          fill="none" stroke="currentColor" strokeWidth="2.2"
          strokeLinecap="round" strokeLinejoin="round"
          onClick={() => inputRef.current?.focus()}
        >
          <circle cx="11" cy="11" r="8"/>
          <line x1="21" y1="21" x2="16.65" y2="16.65"/>
        </svg>
        <input
          ref={inputRef}
          type="text"
          placeholder="Tìm món ăn..."
          value={searchQuery}
          onChange={e => onSearch(e.target.value)}
          className="search-input"
        />
      </div>
    </div>
  );
}
