import React, { useState, useRef, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import api from '../services/apiService';
import './ChatWidget.css';

const WELCOME = 'Ciao! Tôi là trợ lý của La Verde Ristorante 🍝\nBạn có thể hỏi tôi về menu, bàn trống, hoặc đặt chỗ.';

// Parse AI message to extract food card items
// Matches: `1. [**]Name[**] - Description (Price VNĐ)\n![...](url)`
// Bold markers (**) are optional
function parseFoodItems(text) {
  const pattern = /\d+\.\s+\*{0,2}([^*\n]+?)\*{0,2}\s*[-–]\s*([^(\n]+)\(([^)\n]*(?:VNĐ|VND|đ|₫)[^)\n]*)\)\s*\n!\[[^\]]*\]\(([^)\n]+)\)/g;
  const items = [];
  let firstIndex = -1;
  let lastIndex = 0;
  let match;

  while ((match = pattern.exec(text)) !== null) {
    if (firstIndex === -1) firstIndex = match.index;
    items.push({
      name: match[1].replace(/\*\*/g, '').trim(),
      description: match[2].trim(),
      price: match[3].trim(),
      image: match[4].trim(),
    });
    lastIndex = match.index + match[0].length;
  }

  if (items.length === 0) return null;

  return {
    before: text.slice(0, firstIndex).trim(),
    items,
    after: text.slice(lastIndex).trim(),
  };
}

function TextContent({ text }) {
  return text.split('\n').map((line, j, arr) => (
    <React.Fragment key={j}>
      {line.split(/\*\*([^*]+)\*\*/g).map((part, k) =>
        k % 2 === 1 ? <strong key={k}>{part}</strong> : part
      )}
      {j < arr.length - 1 && <br />}
    </React.Fragment>
  ));
}

export default function ChatWidget() {
  const [open, setOpen]         = useState(false);
  const [messages, setMessages] = useState([{ role: 'ai', text: WELCOME }]);
  const [input, setInput]       = useState('');
  const [loading, setLoading]   = useState(false);
  const bottomRef               = useRef(null);
  const inputRef                = useRef(null);
  const location                = useLocation();
  const isTablePage             = location.pathname.startsWith('/table/');

  useEffect(() => {
    if (open) bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 120);
  }, [open]);

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || loading) return;

    setMessages(prev => [...prev, { role: 'user', text }]);
    setInput('');
    setLoading(true);

    try {
      const data = await api.ai.chat(text);
      setMessages(prev => [...prev, { role: 'ai', text: data.reply }]);
    } catch (err) {
      const errMsg = err?.message?.includes('429')
        ? 'Bạn gửi quá nhiều tin nhắn. Vui lòng chờ một chút rồi thử lại.'
        : 'Xin lỗi, tôi đang gặp sự cố. Vui lòng thử lại sau.';
      setMessages(prev => [...prev, { role: 'ai', text: errMsg }]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const renderMessage = (msg, i) => {
    if (msg.role === 'user') {
      return (
        <div key={i} className="chat-bubble chat-bubble--user">
          {msg.text}
        </div>
      );
    }

    const parsed = parseFoodItems(msg.text);

    if (!parsed) {
      return (
        <div key={i} className="chat-bubble chat-bubble--ai">
          <TextContent text={msg.text} />
        </div>
      );
    }

    return (
      <div key={i} className="chat-ai-group">
        {parsed.before && (
          <div className="chat-bubble chat-bubble--ai">
            <TextContent text={parsed.before} />
          </div>
        )}
        <div className="chat-food-grid">
          {parsed.items.map((item, j) => (
            <div key={j} className="chat-food-card">
              <div className="chat-food-img-wrap">
                <img
                  src={item.image}
                  alt={item.name}
                  className="chat-food-img"
                  onError={e => { e.target.style.display = 'none'; }}
                />
              </div>
              <div className="chat-food-body">
                <div className="chat-food-name">{item.name}</div>
                <div className="chat-food-desc">{item.description}</div>
                <div className="chat-food-price">{item.price}</div>
              </div>
            </div>
          ))}
        </div>
        {parsed.after && (
          <div className="chat-bubble chat-bubble--ai">
            <TextContent text={parsed.after} />
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Floating button */}
      <button
        className={`chat-fab ${open ? 'chat-fab--open' : ''} ${isTablePage ? 'chat-fab--left' : ''}`}
        onClick={() => setOpen(v => !v)}
        aria-label="Mở trợ lý AI"
      >
        {open
          ? <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          : <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
            </svg>
        }
      </button>

      {/* Chat panel */}
      {open && (
        <div className={`chat-panel ${isTablePage ? 'chat-panel--left' : ''}`}>
          <div className="chat-header">
            <div className="chat-header__info">
              <span className="chat-header__dot" />
              <div>
                <div className="chat-header__title">La Verde Ristorante</div>
                <div className="chat-header__subtitle">Trợ lý AI · Luôn sẵn sàng</div>
              </div>
            </div>
            <button className="chat-header__close" onClick={() => setOpen(false)} aria-label="Đóng">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>

          <div className="chat-messages">
            {messages.map((msg, i) => renderMessage(msg, i))}

            {loading && (
              <div className="chat-bubble chat-bubble--ai chat-bubble--loading">
                <span /><span /><span />
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <div className="chat-input-area">
            <div className="chat-input-row">
              <textarea
                ref={inputRef}
                className="chat-input"
                rows={2}
                maxLength={500}
                placeholder="Nhập câu hỏi... (Enter để gửi)"
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={loading}
              />
              <button
                className="chat-send-btn"
                onClick={sendMessage}
                disabled={loading || !input.trim()}
                aria-label="Gửi"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="22" y1="2" x2="11" y2="13"/>
                  <polygon points="22 2 15 22 11 13 2 9 22 2"/>
                </svg>
              </button>
            </div>
            <div className="chat-char-count">{input.length}/500</div>
          </div>
        </div>
      )}
    </>
  );
}
