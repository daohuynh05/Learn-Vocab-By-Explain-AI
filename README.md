# ExplainVocab AI — Learn Vocab By Explain AI

Web App học từ vựng chuẩn khoa học kết hợp **FSRS (Thời điểm vàng)**, **Feynman Explain-to-AI**, **Đặt câu chấm Naturalness**, **Thử thách Viết/Nói 5 từ mỗi ngày** và thu thập từ 1 chạm từ **iOS Shortcut** & **Browser Extension (`Auto_Vocab_Study4`)**.

## Tính năng cốt lõi (Phase 1)

- **Vòng lặp học khoa học (`ts-fsrs` + 5 cấp độ kiểu Mochi Vocab):**
  - *Phân tầng theo FSRS:* Cấp 1 (Flashcard giàu ngữ cảnh + Active Recall gõ từ) → Cấp 2 (Explain-to-AI Feynman có tối đa 1 câu hỏi đào sâu) → Cấp 3 (Đặt câu chấm Naturalness + Native Rewrite) → Cấp 4–5 (Daily 5-Word Challenge).
  - *Chế độ Học sâu 3 bước:* Chạy liền mạch `Flashcard → Gõ từ / Explain-to-AI → Đặt câu` trong 1 phiên.
- **AI Provider Adapter (Chuyển đổi linh hoạt):**
  - Hỗ trợ **Google Gemini** (Text + Native Audio Speaking), **DeepSeek**, **OpenAI** và mọi endpoint **OpenAI-compatible** (OpenRouter, Groq, Ollama).
  - Hỗ trợ **Dual-Mode (Cá nhân ↔ SaaS):** mỗi user có thể dùng **BYOK** (API key cá nhân mã hóa AES-256-GCM) hoặc dùng **System Key** kiểm soát hạn mức theo gói.
- **Thu thập từ vựng 1 chạm (tương thích `Auto_Vocab_Study4` & iOS Shortcut):**
  - `GET /api/v1/lists`
  - `POST /api/v1/words/capture` (trả về `notificationText` cho iPhone Banner Notification)
  - `POST /api/v1/words/batch` (hỗ trợ tạo List mới & batch upsert)
- **Daily 5-Word Challenge (Writing & Speaking) + Thông báo tự động:**
  - Highlight real-time 5 từ đã xuất hiện khi gõ/nói; tự động tăng lịch FSRS & Streak khi nộp bài.
  - Notification Adapter: **Telegram Bot**, **Custom Webhook** (n8n/Make), sẵn sàng mở rộng **Zalo OA/ZNS** ở Phase 2.

## Chạy nhanh cục bộ (0 cấu hình DB)

```bash
npm install
cp .env.example .env.local
npm run dev
```

Mặc định khi chưa điền biến Supabase, ứng dụng tự chạy ở **Local Persistent Mode** (lưu dữ liệu vào `.data/local-db.json` kèm sẵn 6 từ mẫu) để bạn trải nghiệm ngay toàn bộ tính năng.

## Triển khai Cloud / SaaS (Vercel + Supabase)

1. Tạo project miễn phí trên [Supabase](https://supabase.com) và chạy file SQL [supabase/migrations/001_initial_schema.sql](supabase/migrations/001_initial_schema.sql) trong SQL Editor.
2. Điền `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `APP_ENCRYPTION_SECRET` (và `TELEGRAM_BOT_TOKEN`, `CRON_SECRET` nếu dùng nhắc học tự động) vào Vercel Environment Variables.
3. Deploy lên Vercel — `vercel.json` tự động kích hoạt cron `/api/cron/daily-notify` mỗi 30 phút.
