# Lịch sử thay đổi

## 1.4.6 — 2026-12-28

- **Electron 45.8.2** (từ 45.5) trên cả macOS và Windows. Không đổi tính năng.

## 1.4.5 — 2026-12-06

- **Trần ngữ cảnh tự nhận, bỏ ô đặt tay** (macOS + Windows): widget tự biết phiên chạy 1M khi token đã vượt 200k, hoặc khi cài đặt model của Claude Code có `[1m]` (vd `"model": "opus[1m]"` trong `~/.claude/settings.json`, hoặc `.claude/settings*.json` của dự án). Không có dấu hiệu nào thì hiện ≈200k kèm “ước tính”. Bản Windows hết để cứng 1M cho mọi phiên. Khoá cấu hình cũ `contextLimit` / `contextLimitTokens` bị lờ đi.

## 1.4.4 — 2026-12-06

- **Claude · đăng xuất:** khi Claude Code đã đăng xuất (Keychain/credentials còn mục nhưng token rỗng), widget báo rõ “Claude Code đã đăng xuất — chạy `claude auth login` rồi bấm làm mới” thay cho câu mơ hồ “thiếu token”, trên cả macOS và Windows.

## 1.4.3 — 2026-12-05

- **Windows · Antigravity:** sửa lỗi `scopedLimits is not defined` làm Antigravity luôn báo lỗi khi `agy` đang chạy (lỗi từ 1.4.2); thêm test.
- **Windows · dự báo:** chỉ thêm mẫu khi có số đo THẬT mới (trước đây mỗi lượt vẽ lại 15–30 giây đều nhồi lại cùng một số, ETA hiện ra chỉ từ một bước nhảy).
- **Windows · làm mới:** lượt API 180 giây không còn ghi đè số Antigravity mới hơn; bật/tắt AI trong Cài đặt có hiệu lực ngay cả khi đang có lượt lấy số dở.
- **OpenRouter:** đọc được `export OPENROUTER_API_KEY=…` và bỏ chú thích cuối dòng trong `.env`; bản Windows đọc thêm biến môi trường và `~/.config/ai-usage-widget/openrouter.env` như macOS, tên provider trung tính `OpenRouter`.
- **Lỗi mạng:** hết thời gian chờ giờ báo đúng “mạng chậm” thay vì “không nối được mạng”.
- **Kiểm thử:** sửa bộ smoke GUI macOS (lạc hậu so với i18n) và chạy nó trên CI; thêm test Codex (macOS), Antigravity + dự báo (Windows); macOS chạy cả test i18n.
- **CI/phụ thuộc:** GitHub Action lên runtime Node 24; override `minimatch` ≥ 11.0.10 trong chuỗi electron-builder.

## 1.4.2 — 2026-12-05

- **Antigravity:** hỗ trợ agy v1.2.2 (CSRF token, dò tiến trình chắc hơn); thêm hạn mức tuần và hiển thị theo nhóm model.
- **Electron 45.5** (từ 44.0) và electron-builder 26.18 trên cả macOS và Windows.
- **Bảo mật phụ thuộc:** vá `undici`, nâng `tar` lên 8.x — `npm audit` mức high sạch.
- **CI:** chuyển máy test macOS sang `macos-15` (GitHub đã ngừng `macos-14`), nâng các GitHub Action.

## 1.4.1 — 2026-09-11

- **Nâng cấp giao diện Terminal (`layout: terminal`):** Thêm dòng phụ `  └─ ...` hiển thị chi tiết đếm ngược reset, dự báo ETA, và trạng thái offline/stale; nhóm model AI có header `// GROUP`.
- **Thẻ trạng thái đa AI (Status Chips):** Đổi từ text xám mờ sang Pill Badges bo góc có chấm LED trạng thái động.
- **Bảng màu mới:** Bổ sung `oled` (OLED Pure Black) và `tokyo-night` trên cả macOS và Windows.
- **Trang Cài đặt nâng cấp:** Toggle switches native, Live Preview Mini-Card phản chiếu tức thì khi chọn bố cục/màu sắc, công tắc hiện % trên Menu Bar macOS.
- **Icon SVG:** Thay toàn bộ ký tự text cũ bằng SVG icons sắc nét.
- **Độ ổn định macOS:** Sửa lỗi app đóng gói bị chặn khởi tạo giao diện; bổ sung `singleInstanceLock` và tự động unhide/focus khi click lại app từ Finder/Spotlight.
- **Đồng bộ song song:** Toàn bộ tính năng giao diện mới được đồng bộ 100% giữa hai nền tảng macOS và Windows.

## 1.4.0 — 2026-08-29

- Nhận token ngày từ cả Claude CLI và Claude Desktop/IDE.
- Theo dõi trạng thái làm việc của Claude CLI hoặc IDE.
- Dò đủ provider cục bộ ngay khi khởi động.
- Thêm vị trí cấu hình OpenRouter trung tính cho người dùng công khai.
- Nâng Electron và electron-builder, xử lý toàn bộ cảnh báo phụ thuộc đã biết.
- Thêm hồ sơ quyền riêng tư, bảo mật, giấy phép, CI và kiểm tra chống lộ bí mật.

## 1.3.3

- Bổ sung Claude Desktop/IDE.

## 1.3.2

- Bổ sung GPT Plus/Codex, Grok và OpenRouter.
