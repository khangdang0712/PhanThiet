-- =====================================================================
-- 001_schema.sql — cấu trúc database cho trang chuyến đi (Supabase / PostgreSQL)
-- Trạng thái: BẢN NHÁP, chưa chạy. Chạy trong SQL Editor của project thử nghiệm trước.
-- Quy ước: tên bảng/cột tiếng Anh; chú thích (-- ...) và COMMENT ON giải thích bằng tiếng Việt.
-- Tiền luôn lưu số nguyên VND (bigint), không lưu chữ như Sheet.
-- =====================================================================

-- ---------------------------------------------------------------------
-- trips: mỗi chuyến đi một dòng
-- ---------------------------------------------------------------------
create table trips (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique,        -- tên thư mục/URL, vd 'phan-thiet-2026'
  title           text not null,               -- tiêu đề hiện trên trang, vd 'Phan Thiết'
  date_range      text,                        -- chuỗi hiển thị, vd '18 → 20/12'
  people_count    int  not null,               -- số người đi, vd 7
  nights          int  not null,               -- số đêm, vd 2
  intro           text,                        -- đoạn giới thiệu lịch trình
  fund_holder_id  uuid,                        -- thành viên giữ quỹ chung (khoá ngoại thêm sau, vì cần bảng members trước)
  created_at      timestamptz not null default now()
);
comment on table trips is 'Một chuyến đi';
comment on column trips.slug is 'Tên dùng trong URL, vd phan-thiet-2026';
comment on column trips.people_count is 'Số người đi; dùng để chia đều khoản chi chung';
comment on column trips.fund_holder_id is 'Ai đang giữ tiền cọc quỹ chung';

-- ---------------------------------------------------------------------
-- members: thành viên của một chuyến
-- ---------------------------------------------------------------------
create table members (
  id              uuid primary key default gen_random_uuid(),
  trip_id         uuid not null references trips(id) on delete cascade,
  name            text not null,               -- tên hiển thị, vd 'Quỳnh'
  deposit_amount  bigint not null default 0,   -- số tiền đã cọc vào quỹ chung (VND)
  unique (trip_id, name)                       -- một chuyến không có hai người trùng tên
);
comment on table members is 'Thành viên đi chuyến';
comment on column members.deposit_amount is 'Tiền cọc đã đóng (VND); vào quỹ chung';

alter table trips add constraint trips_fund_holder_fk
  foreign key (fund_holder_id) references members(id) on delete set null;

-- ---------------------------------------------------------------------
-- days: các ngày trong lịch trình
-- ---------------------------------------------------------------------
create table days (
  id               uuid primary key default gen_random_uuid(),
  trip_id          uuid not null references trips(id) on delete cascade,
  day_number       int  not null,              -- thứ tự ngày: 1, 2, 3...
  date_label       text,                       -- vd 'Thứ Sáu 18/12'
  theme            text,                       -- chủ đề ngày, vd 'Ngày đầu tiên'
  color            text,                       -- màu ngày trên bản đồ, vd '#0e7c8c'
  starts_at_base   boolean not null default true,   -- true: xuất phát từ chỗ ở
  ends_at_base     boolean not null default false,  -- true: cuối ngày quay về chỗ ở
  unique (trip_id, day_number)
);
comment on table days is 'Một ngày trong lịch trình';
comment on column days.starts_at_base is 'Ngày bắt đầu từ chỗ ở (để vẽ đường trên bản đồ)';
comment on column days.ends_at_base is 'Ngày kết thúc về chỗ ở';

-- ---------------------------------------------------------------------
-- slots: khung giờ trong ngày (vd 08:30 Ăn sáng)
-- ---------------------------------------------------------------------
create table slots (
  id              uuid primary key default gen_random_uuid(),
  day_id          uuid not null references days(id) on delete cascade,
  position        int  not null,              -- thứ tự khung giờ trong ngày
  time_label      text,                       -- giờ hiển thị, vd '08:30'
  title           text not null,              -- tiêu đề khung giờ
  kind            text check (kind in ('optional', 'rest')),  -- null = bình thường; optional = tuỳ chọn; rest = nghỉ ngơi
  note            text,                       -- ghi chú
  map_query       text,                       -- chuỗi tìm trên Google Maps (nút Chỉ đường)
  map_label       text,                       -- tên ngắn hiện cạnh ghim trên bản đồ
  lat             double precision,           -- vĩ độ
  lng             double precision,           -- kinh độ
  is_approximate  boolean not null default false, -- true: toạ độ chỉ gần đúng
  price_text      text,                       -- giá tham khảo dạng chữ
  cost_text       text                        -- chi phí phát sinh dạng chữ (hiện màu cam)
);
comment on table slots is 'Khung giờ trong một ngày';
comment on column slots.position is 'Thứ tự hiển thị trong ngày';
comment on column slots.kind is 'optional = tuỳ chọn (không nằm trên đường đi); rest = nghỉ ngơi; null = bình thường';
comment on column slots.is_approximate is 'true = ghim gần đúng, không phải toạ độ chính xác';

-- ---------------------------------------------------------------------
-- choices: lựa chọn A/B/C trong một khung giờ
-- ---------------------------------------------------------------------
create table choices (
  id              uuid primary key default gen_random_uuid(),
  slot_id         uuid not null references slots(id) on delete cascade,
  position        int  not null,              -- A = 1, B = 2, C = 3
  name            text not null,              -- tên lựa chọn
  note            text,
  map_query       text,
  map_label       text,
  lat             double precision,
  lng             double precision,
  is_approximate  boolean not null default false,
  price_text      text,
  cost_text       text
);
comment on table choices is 'Lựa chọn A/B/C trong một khung giờ';
comment on column choices.position is '1 = A, 2 = B, 3 = C';

-- ---------------------------------------------------------------------
-- stops: điểm dừng của một lựa chọn là cả tuyến nhiều điểm
-- ---------------------------------------------------------------------
create table stops (
  id              uuid primary key default gen_random_uuid(),
  choice_id       uuid not null references choices(id) on delete cascade,
  position        int  not null,              -- thứ tự điểm trên tuyến
  name            text not null,              -- tên điểm dừng
  map_query       text,
  map_label       text,
  lat             double precision,
  lng             double precision,
  is_approximate  boolean not null default false
);
comment on table stops is 'Điểm dừng trên tuyến của một lựa chọn';

-- ---------------------------------------------------------------------
-- images: ảnh gắn với khung giờ hoặc lựa chọn (chỉ lưu link, không lưu file)
-- ---------------------------------------------------------------------
create table images (
  id              uuid primary key default gen_random_uuid(),
  slot_id         uuid references slots(id) on delete cascade,
  choice_id       uuid references choices(id) on delete cascade,
  position        int  not null default 0,
  src             text not null,              -- link ảnh trên mạng
  label           text,                       -- tiêu đề ảnh
  credit          text,                       -- nguồn ảnh, vd 'Ảnh: Mia.vn'
  source_page     text,                       -- trang gốc của ảnh
  place_name      text,                       -- quán gợi ý hiện dưới ảnh
  place_address   text,
  place_hours     text,
  place_note      text,
  place_price     text,
  check (num_nonnulls(slot_id, choice_id) = 1) -- ảnh thuộc đúng một trong hai
);
comment on table images is 'Ảnh (link) gắn vào khung giờ hoặc lựa chọn';
comment on column images.src is 'Link ảnh; ảnh không lưu trong database';

-- ---------------------------------------------------------------------
-- costs: MỌI khoản tiền, cả ước tính lẫn thực tế
-- ---------------------------------------------------------------------
create table costs (
  id                  uuid primary key default gen_random_uuid(),
  trip_id             uuid not null references trips(id) on delete cascade,
  kind                text not null check (kind in ('estimate', 'actual')),  -- ước tính hay thực tế
  day_number          int,                    -- ngày (nếu khoản gắn với khung giờ)
  time_label          text,                   -- giờ (nếu gắn với khung giờ)
  group_name          text not null default 'Khác',  -- nhóm hiển thị, vd 'Ăn uống'
  label               text not null,          -- tên khoản chi, vd 'Xăng đi và về'
  amount_vnd          bigint not null check (amount_vnd >= 0),  -- số tiền cả nhóm (VND)
  payer_member_id     uuid references members(id) on delete set null,  -- ai trả trước
  is_fund_payment     boolean not null default false,  -- true: trả bằng quỹ chung (không tính cho ai)
  is_optional         boolean not null default false,  -- khoản tuỳ chọn
  position            int not null default 0
);
comment on table costs is 'Khoản chi. kind = estimate (ước tính, tab Ước tính) hoặc actual (thực tế, tab Thực tế). Hai loại tính riêng.';
comment on column costs.kind is 'estimate = ước tính; actual = thực tế (không gắn khung giờ, không cộng vào ước tính)';
comment on column costs.amount_vnd is 'Số tiền cả nhóm, đơn vị VND, số nguyên';
comment on column costs.payer_member_id is 'Thành viên đã trả khoản này trước; null nếu trả bằng quỹ hoặc chưa chọn';
comment on column costs.is_fund_payment is 'true = trả bằng tiền quỹ chung; khoản này không tính vào ai';
comment on column costs.is_optional is 'true = khoản tuỳ chọn, có thể bỏ khi tính tổng';

-- ---------------------------------------------------------------------
-- cost_excluded_members: ai KHÔNG đóng khoản nào (vd xăng: Hồ không đóng)
-- ---------------------------------------------------------------------
create table cost_excluded_members (
  cost_id    uuid not null references costs(id) on delete cascade,
  member_id  uuid not null references members(id) on delete cascade,
  primary key (cost_id, member_id)
);
comment on table cost_excluded_members is 'Thành viên được miễn khoản chi (không chia phần của họ)';

-- ---------------------------------------------------------------------
-- cost_settings: thiết lập chung của phần chi phí
-- ---------------------------------------------------------------------
create table cost_settings (
  trip_id                 uuid primary key references trips(id) on delete cascade,
  intro                   text,               -- đoạn giới thiệu tab Chi phí
  reserve_percent         numeric(5,2) not null default 0,  -- % dự phòng cộng thêm, vd 10 = 10%
  itinerary_group_name    text not null default 'Ăn uống',  -- nhóm mặc định cho khoản gắn lịch trình
  note                    text                -- ghi chú cuối tab Chi phí
);
comment on table cost_settings is 'Thiết lập chung của tab Chi phí cho một chuyến';
comment on column cost_settings.reserve_percent is 'Dự phòng (%), cộng thêm vào tổng chi phí rồi chia đều cả nhóm';

-- ---------------------------------------------------------------------
-- Bảo mật: bật RLS, tạm cho mọi người đọc. Ghi dữ liệu chưa mở (làm ở bước sau).
-- ---------------------------------------------------------------------
alter table trips enable row level security;
alter table members enable row level security;
alter table days enable row level security;
alter table slots enable row level security;
alter table choices enable row level security;
alter table stops enable row level security;
alter table images enable row level security;
alter table costs enable row level security;
alter table cost_excluded_members enable row level security;
alter table cost_settings enable row level security;

create policy "public read" on trips for select using (true);
create policy "public read" on members for select using (true);
create policy "public read" on days for select using (true);
create policy "public read" on slots for select using (true);
create policy "public read" on choices for select using (true);
create policy "public read" on stops for select using (true);
create policy "public read" on images for select using (true);
create policy "public read" on costs for select using (true);
create policy "public read" on cost_excluded_members for select using (true);
create policy "public read" on cost_settings for select using (true);
