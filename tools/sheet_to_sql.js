// Chuyển lịch trình + chi phí từ Google Sheet sang file SQL để chạy trong Supabase SQL Editor.
// Cách dùng: node tools/sheet_to_sql.js <slug>   → ghi db/seed_<slug>.sql
// Không ghi thẳng vào database: bạn xem file rồi tự chạy. File có "delete from trips" nên chạy lại được (xoá chuyến cũ rồi nạp lại).
// Chưa chuyển: routes.js, photos.js, phòng/khách sạn (PLACES), các phương án (scenarios). Khoản "Chia cho" (split) không có cột trong schema — được cảnh báo.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), vm = require('vm');
const root = path.join(__dirname, '..');
const slug = process.argv[2];
if (!slug) { console.error('Cách dùng: node tools/sheet_to_sql.js <slug>'); process.exit(1); }

const sandbox = {};
vm.runInNewContext(fs.readFileSync(path.join(root, 'trips', slug, 'data.js'), 'utf8') + '\n;__out = { TRIP, COSTS };', sandbox);
const { TRIP } = sandbox.__out;
const TripSheet = require(path.join(root, 'core/v1/sheet.js'));

(async () => {
  if (!TRIP.sheet) throw new Error('TRIP.sheet trống — chuyến này không dùng Google Sheet');
  const d = await TripSheet.load(TRIP.sheet);
  const warnings = [...(d.errors || [])];
  const warn = m => warnings.push(m);

  // ---- helper tạo SQL ----
  const q = s => (s == null || s === '' ? 'null' : "'" + String(s).replace(/'/g, "''") + "'");
  const num = v => (v == null || Number.isNaN(v) ? 'null' : String(v));
  const int = v => num(v == null ? null : Math.round(v));
  const bool = v => (v ? 'true' : 'false');
  const uuid = () => crypto.randomUUID();
  const tables = {};   // tên bảng → { cols, rows }
  const add = (table, cols, row) => { (tables[table] ||= { cols, rows: [] }).rows.push(row); };
  const isFund = p => /^quỹ(\s|$)/i.test((p || '').trim());

  // ---- trips + members ----
  const tripId = uuid();
  add('trips', ['id', 'slug', 'title', 'date_range', 'people_count', 'nights', 'intro'],
    [q(tripId), q(slug), q(TRIP.title), q(TRIP.dateRange), int(TRIP.people), int(TRIP.nights), q(d.intro)]);

  const memberIds = new Map();
  for (const name of d.members || []) {
    const mid = uuid();
    memberIds.set(name.trim().toLowerCase(), mid);
    add('members', ['id', 'trip_id', 'name', 'deposit_amount'], [q(mid), q(tripId), q(name), int((d.deposits || {})[name] || 0)]);
  }
  const memberOf = name => {
    if (!name) return null;
    const mid = memberIds.get(name.trim().toLowerCase());
    if (!mid) warn(`Không thấy thành viên "${name}" trong tab Thành viên`);
    return mid || null;
  };
  const fundHolderId = d.fundHolder ? memberOf(d.fundHolder) : null;

  // ---- lịch trình ----
  const base = TRIP.base?.ll;
  const coord = ll => {
    const v = ll === 'base' ? base : ll;
    return v ? [num(v[0]), num(v[1])] : ['null', 'null'];
  };
  const addImages = (list, slotId, choiceId) => (list || []).forEach((im, i) => {
    const p = im.place || {};
    add('images', ['id', 'slot_id', 'choice_id', 'position', 'src', 'label', 'credit', 'source_page', 'place_name', 'place_address', 'place_hours', 'place_note', 'place_price'],
      [q(uuid()), q(slotId), q(choiceId), int(i), q(im.src), q(im.label), q(im.credit), q(im.page),
        q(p.name), q(p.addr), q(p.hours), q(p.note), q(p.price)]);
  });

  // Chi phí gắn khung giờ: lưu ở bảng costs với day_number + time_label
  const costExcludes = [];   // { costId, names }
  const addCost = (fields, exclude) => {
    const cid = uuid();
    const payerId = fields.payer && !isFund(fields.payer) ? memberOf(fields.payer) : null;
    add('costs', ['id', 'trip_id', 'kind', 'day_number', 'time_label', 'group_name', 'label', 'amount_vnd', 'payer_member_id', 'is_fund_payment', 'is_optional', 'position'],
      [q(cid), q(tripId), q(fields.kind), int(fields.day), q(fields.time), q(fields.group || 'Khác'), q(fields.label),
        int(fields.amount), q(payerId), bool(isFund(fields.payer)), bool(fields.optional), int(fields.position || 0)]);
    if (exclude?.length) costExcludes.push({ costId: cid, names: exclude });
  };

  d.days.forEach((day, di) => {
    const dayId = uuid();
    add('days', ['id', 'trip_id', 'day_number', 'date_label', 'theme', 'color', 'starts_at_base', 'ends_at_base'],
      [q(dayId), q(tripId), int(di + 1), q(day.date), q(day.theme), q(day.color), bool(day.mapStart !== false), bool(day.mapEnd)]);

    day.slots.forEach((sl, si) => {
      const slotId = uuid();
      const [lat, lng] = coord(sl.ll);
      const kind = sl.kind === 'opt' ? 'optional' : sl.kind === 'rest' ? 'rest' : null;
      add('slots', ['id', 'day_id', 'position', 'time_label', 'title', 'kind', 'note', 'map_query', 'map_label', 'lat', 'lng', 'is_approximate', 'price_text', 'cost_text'],
        [q(slotId), q(dayId), int(si + 1), q(sl.time), q(sl.title), q(kind), q(sl.note), q(sl.map), q(sl.label),
          lat, lng, bool(sl.approx), q(sl.price), q(sl.cost)]);
      addImages(sl.images, slotId, null);

      (sl.choices || []).forEach((c, ci) => {
        const choiceId = uuid();
        const [clat, clng] = coord(c.ll);
        add('choices', ['id', 'slot_id', 'position', 'name', 'note', 'map_query', 'map_label', 'lat', 'lng', 'is_approximate', 'price_text', 'cost_text'],
          [q(choiceId), q(slotId), int(ci + 1), q(c.name), q(c.note), q(c.map), q(c.label), clat, clng, bool(c.approx), q(c.price), q(c.cost)]);
        addImages(c.images, null, choiceId);
        (c.stops || []).forEach((st, pi) => {
          const [tlat, tlng] = coord(st.ll);
          add('stops', ['id', 'choice_id', 'position', 'name', 'map_query', 'map_label', 'lat', 'lng', 'is_approximate'],
            [q(uuid()), q(choiceId), int(pi + 1), q(st.name), q(st.map), q(st.label), tlat, tlng, bool(st.approx)]);
        });
      });

      if (sl.amount) addCost({ kind: 'estimate', day: di + 1, time: sl.time, group: sl.costGroup || d.costs.itineraryGroup || 'Theo lịch trình',
        label: sl.title, amount: sl.amount, payer: sl.payer, optional: sl.optional, position: si }, sl.exclude);
      if (sl.split) warn(`Khoản "${sl.title}" có "Chia cho" = ${sl.split} — schema chưa có cột này, bỏ qua`);
    });
  });

  // ---- chi phí cố định (ước tính) và thực tế ----
  (d.costs.items || []).forEach((it, i) => {
    addCost({ kind: 'estimate', group: it.group, label: it.label, amount: it.amount, payer: it.payer, optional: it.optional, position: 1000 + i }, it.exclude);
    if (it.split) warn(`Khoản "${it.label}" có "Chia cho" = ${it.split} — schema chưa có cột này, bỏ qua`);
  });
  (d.actual || []).forEach((it, i) => {
    addCost({ kind: 'actual', group: it.group, label: it.label, amount: it.amount, payer: it.payer, optional: false, position: i }, it.exclude);
    if (it.split) warn(`Khoản thực tế "${it.label}" có "Chia cho" — bỏ qua`);
  });
  if (d.costs.scenarios?.length) warn('Có phương án tổng (scenarios) — chưa chuyển');

  for (const { costId, names } of costExcludes) {
    for (const name of names) {
      const mid = memberOf(name);
      if (mid) add('cost_excluded_members', ['cost_id', 'member_id'], [q(costId), q(mid)]);
    }
  }

  add('cost_settings', ['trip_id', 'intro', 'reserve_percent', 'itinerary_group_name', 'note'],
    [q(tripId), q(d.costs.intro), num(Math.round((d.costs.reserve || 0) * 10000) / 100), q(d.costs.itineraryGroup || 'Ăn uống'), q(d.costs.note)]);

  // ---- ghi file SQL ----
  const order = ['trips', 'members', 'days', 'slots', 'choices', 'stops', 'images', 'costs', 'cost_excluded_members', 'cost_settings'];
  const lines = [
    `-- Nạp dữ liệu chuyến "${slug}" từ Google Sheet. Tạo bởi tools/sheet_to_sql.js — không sửa tay.`,
    `-- Chạy file này SAU khi đã chạy db/001_schema.sql. Chạy lại được: xoá chuyến cũ rồi nạp lại.`,
    'begin;',
    `delete from trips where slug = ${q(slug)};`,
  ];
  for (const t of order) {
    const tb = tables[t];
    if (!tb?.rows.length) continue;
    lines.push('', `-- ${t}: ${tb.rows.length} dòng`);
    lines.push(`insert into ${t} (${tb.cols.join(', ')}) values`);
    lines.push(tb.rows.map(r => '  (' + r.join(', ') + ')').join(',\n') + ';');
  }
  if (fundHolderId) lines.push('', `update trips set fund_holder_id = ${q(fundHolderId)} where id = ${q(tripId)};`);
  lines.push('', 'commit;', '');
  const outFile = path.join(root, 'db', `seed_${slug}.sql`);
  fs.writeFileSync(outFile, lines.join('\n'), 'utf8');

  console.log(`Đã ghi ${path.relative(root, outFile)}`);
  for (const t of order) if (tables[t]) console.log(`  ${t}: ${tables[t].rows.length} dòng`);
  if (warnings.length) { console.log('Cảnh báo:'); warnings.forEach(w => console.log('  - ' + w)); }
})().catch(e => { console.error(e); process.exit(1); });
