import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import ImageField from '../components/ImageField'
import { Loading, ErrorMsg, Empty, formatDate } from '../components/ui'

const emptyValue = (f) => (f.type === 'checkbox' ? Boolean(f.default) : f.default ?? '')

// Нийтийн агуулгын CRUD (зөвхөн админ; эрхийг RLS серверт шалгана)
function AdminCrud({ table, title, fields, orderBy, titleKey = 'title', meta, editParam }) {
  const blank = useMemo(() => Object.fromEntries(fields.map((f) => [f.name, emptyValue(f)])), [fields])
  const [rows, setRows] = useState(null)
  const [form, setForm] = useState(blank)
  const [editId, setEditId] = useState(null)
  const [options, setOptions] = useState({})
  const [msg, setMsg] = useState({ text: '', ok: false })
  const [busy, setBusy] = useState(false)
  const [q, setQ] = useState('')
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let query = supabase.from(table).select('*')
    for (const o of [].concat(orderBy)) query = query.order(o.col, { ascending: o.asc })
    query.then(({ data, error }) => (error ? setMsg({ text: error.message }) : setRows(data)))
  }, [table, tick])

  // ?edit=<id> холбоосоор шууд засах горимд орно
  useEffect(() => {
    if (!rows || !editParam) return
    const r = rows.find((x) => x.id === editParam)
    if (r) edit(r)
  }, [rows, editParam])

  useEffect(() => {
    fields.filter((f) => f.optionsFrom).forEach((f) =>
      supabase.from(f.optionsFrom.table).select('*').then(({ data }) =>
        setOptions((o) => ({ ...o, [f.name]: (data ?? []).map((r) => ({ value: r.id, label: r[f.optionsFrom.label] })) }))))
  }, [])

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  async function save(e) {
    e.preventDefault(); setMsg({ text: '' })
    for (const f of fields)
      if (f.required && !String(form[f.name] ?? '').trim()) return setMsg({ text: `"${f.label}" талбар заавал шаардлагатай.` })
    const bad = fields.find((f) => f.type === 'email' && form[f.name] && !/^\S+@\S+\.\S+$/.test(form[f.name]))
    if (bad) return setMsg({ text: `"${bad.label}" буруу форматтай байна.` })
    const payload = Object.fromEntries(fields.map((f) => {
      const v = form[f.name]
      if (f.type === 'checkbox') return [f.name, Boolean(v)]
      return [f.name, v === '' ? null : f.type === 'number' ? Number(v) : typeof v === 'string' ? v.trim() : v]
    }))
    setBusy(true)
    const { error } = editId
      ? await supabase.from(table).update(payload).eq('id', editId)
      : await supabase.from(table).insert(payload)
    setBusy(false)
    if (error) return setMsg({ text: error.message })
    setMsg({ text: editId ? 'Амжилттай шинэчлэгдлээ.' : 'Амжилттай нэмэгдлээ.', ok: true })
    setForm(blank); setEditId(null); setTick((t) => t + 1)
  }

  async function remove(id) {
    if (!confirm('Устгахдаа итгэлтэй байна уу? Энэ үйлдлийг буцаах боломжгүй.')) return
    const { error } = await supabase.from(table).delete().eq('id', id)
    if (error) setMsg({ text: error.message }); else { setMsg({ text: 'Устгагдлаа.', ok: true }); setTick((t) => t + 1) }
  }

  function edit(r) {
    setEditId(r.id); setMsg({ text: '' })
    setForm(Object.fromEntries(fields.map((f) => [f.name, r[f.name] ?? emptyValue(f)])))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const shown = (rows ?? []).filter((r) => !q || String(r[titleKey] ?? '').toLowerCase().includes(q.toLowerCase()))

  return (
    <section className="admin-block">
      <h2>{editId ? `${title} — засах` : `${title} — шинээр нэмэх`}</h2>
      <form className="form" onSubmit={save} noValidate>
        {fields.map((f) => {
          if (f.type === 'image')
            return <ImageField key={f.name} label={f.label} value={form[f.name]} onChange={(url) => setForm({ ...form, [f.name]: url })} folder={table} />
          if (f.type === 'checkbox')
            return (
              <label key={f.name} className="check">
                <input type="checkbox" checked={Boolean(form[f.name])} onChange={set(f.name)} /> {f.label}
              </label>
            )
          return (
            <div className="field" key={f.name}>
              <label>{f.label}{f.required && ' *'}</label>
              {f.type === 'textarea' ? <textarea rows={f.rows ?? 4} value={form[f.name]} onChange={set(f.name)} />
                : f.type === 'select'
                  ? <select value={form[f.name]} onChange={set(f.name)}><option value="">— сонгох —</option>{options[f.name]?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
                  : <input type={f.type ?? 'text'} value={form[f.name]} onChange={set(f.name)} placeholder={f.placeholder} />}
              {f.hint && <small className="muted">{f.hint}</small>}
            </div>
          )
        })}
        {msg.text && <p className={`state ${msg.ok ? 'ok' : 'error'}`}>{msg.text}</p>}
        <div className="actions">
          <button className="btn" disabled={busy}>{busy ? 'Хадгалж байна…' : editId ? 'Шинэчлэх' : 'Нэмэх'}</button>
          {editId && <button type="button" className="btn ghost" onClick={() => { setEditId(null); setForm(blank) }}>Болих</button>}
        </div>
      </form>

      <div className="between">
        <h3>Бүртгэлтэй ({rows?.length ?? 0})</h3>
        <input className="search-sm" placeholder="Жагсаалтаас хайх…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {!rows ? <Loading /> : !shown.length ? <Empty /> : (
        <div className="table-wrap"><table className="table">
          <tbody>
            {shown.map((r) => (
              <tr key={r.id} className={editId === r.id ? 'editing' : ''}>
                <td><b>{r[titleKey] || '—'}</b>{meta && <div className="muted small">{meta(r)}</div>}</td>
                <td className="right">
                  <button className="btn ghost sm" onClick={() => edit(r)}>Засах</button>{' '}
                  <button className="btn danger sm" onClick={() => remove(r.id)}>Устгах</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
    </section>
  )
}

function Overview({ go }) {
  const [c, setC] = useState(null)
  useEffect(() => {
    const items = [
      ['news', 'Мэдээ'], ['exhibits', 'Үзмэр'], ['teachers', 'Багш'], ['events', 'Арга хэмжээ'],
      ['event_photos', 'Зураг'], ['profiles', 'Хэрэглэгч'],
    ]
    Promise.all(items.map(([t]) => supabase.from(t).select('*', { count: 'exact', head: true })))
      .then((res) => setC(items.map(([t, label], i) => ({ t, label, n: res[i].count ?? 0 }))))
  }, [])
  const tabOf = { event_photos: 'photos', profiles: 'users' }
  return (
    <section className="admin-block">
      <h2>Тойм</h2>
      {!c ? <Loading /> : (
        <div className="stat-grid">
          {c.map((x) => (
            <button key={x.t} className="stat-card" onClick={() => go(tabOf[x.t] ?? x.t)}>
              <b>{x.n}</b><span>{x.label}</span>
            </button>
          ))}
        </div>
      )}
      <div className="actions" style={{ marginTop: 16 }}>
        <button className="btn" onClick={() => go('news')}>+ Мэдээ нэмэх</button>
        <button className="btn ghost" onClick={() => go('events')}>+ Арга хэмжээ нэмэх</button>
        <button className="btn ghost" onClick={() => go('teachers')}>Багш нар засах</button>
      </div>
    </section>
  )
}

function ExhibitModeration() {
  const [rows, setRows] = useState(null)
  const [err, setErr] = useState('')
  const [filter, setFilter] = useState('')
  const load = () => supabase.from('exhibits').select('id,title,status,created_at,profiles(display_name)').order('created_at', { ascending: false })
    .then(({ data, error }) => (error ? setErr(error.message) : setRows(data)))
  useEffect(() => { load() }, [])

  async function setStatus(id, status) {
    const { error } = await supabase.from('exhibits').update({ status }).eq('id', id)
    if (error) setErr(error.message); else load()
  }
  async function remove(id) {
    if (!confirm('Устгах уу?')) return
    const { error } = await supabase.from('exhibits').delete().eq('id', id)
    if (error) setErr(error.message); else load()
  }
  const shown = (rows ?? []).filter((r) => !filter || r.status === filter)

  return (
    <section className="admin-block">
      <div className="between">
        <h2>Үзмэрийн хяналт</h2>
        <select className="search-sm" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">Бүх төлөв</option><option value="published">Нийтлэгдсэн</option>
          <option value="draft">Ноорог</option><option value="hidden">Нуусан</option>
        </select>
      </div>
      <ErrorMsg message={err} />
      {!rows ? <Loading /> : !shown.length ? <Empty /> : (
        <div className="table-wrap"><table className="table"><tbody>
          {shown.map((r) => (
            <tr key={r.id}>
              <td><Link to={`/exhibits/${r.id}`}>{r.title}</Link><div className="muted small">{r.profiles?.display_name ?? '—'} · {formatDate(r.created_at)}</div></td>
              <td>
                <select value={r.status} onChange={(e) => setStatus(r.id, e.target.value)}>
                  <option value="published">Нийтлэгдсэн</option><option value="draft">Ноорог</option><option value="hidden">Нуусан</option>
                </select>
              </td>
              <td className="right"><button className="btn danger sm" onClick={() => remove(r.id)}>Устгах</button></td>
            </tr>
          ))}
        </tbody></table></div>
      )}
    </section>
  )
}

// Хэрэглэгчийн эрх удирдах: creator ↔ admin. protect_role trigger серверт хамгаална.
function Users() {
  const { user, refreshProfile } = useAuth()
  const [rows, setRows] = useState(null)
  const [err, setErr] = useState('')
  const [q, setQ] = useState('')
  const load = () => supabase.from('profiles').select('id,display_name,email,role,created_at').order('created_at')
    .then(({ data, error }) => (error ? setErr(error.message) : setRows(data)))
  useEffect(() => { load() }, [])

  async function setRole(r, role) {
    const verb = role === 'admin' ? 'админ эрх олгох' : 'админ эрхийг хасах'
    if (!confirm(`${r.display_name ?? r.email}: ${verb} уу?`)) return
    setErr('')
    const { error } = await supabase.from('profiles').update({ role }).eq('id', r.id)
    if (error) setErr(error.message)
    await load(); refreshProfile()
  }

  const shown = (rows ?? []).filter((r) => !q || [r.display_name, r.email].some((v) => v?.toLowerCase().includes(q.toLowerCase())))
  return (
    <section className="admin-block">
      <div className="between">
        <h2>Хэрэглэгчид ба эрх</h2>
        <input className="search-sm" placeholder="Нэр, и-мэйлээр хайх…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <p className="muted small">Админ нь мэдээ, багш, арга хэмжээ, зурагт цомог, ангилал, түүхийг удирдаж, бүх үзмэрийг хянана. Өөрийн админ эрхийг хасах боломжгүй.</p>
      <ErrorMsg message={err} />
      {!rows ? <Loading /> : !shown.length ? <Empty /> : (
        <div className="table-wrap"><table className="table"><tbody>
          {shown.map((r) => (
            <tr key={r.id}>
              <td><b>{r.display_name ?? '—'}</b>{r.id === user.id && <span className="pill">Та</span>}<div className="muted small">{r.email ?? 'и-мэйл тодорхойгүй'} · {formatDate(r.created_at)}</div></td>
              <td><span className={`pill ${r.role === 'admin' ? 'admin' : ''}`}>{r.role === 'admin' ? 'Админ' : 'Бүтээгч'}</span></td>
              <td className="right">
                {r.role === 'admin'
                  ? <button className="btn ghost sm" disabled={r.id === user.id} onClick={() => setRole(r, 'creator')}>Эрх хасах</button>
                  : <button className="btn sm" onClick={() => setRole(r, 'admin')}>Админ болгох</button>}
              </td>
            </tr>
          ))}
        </tbody></table></div>
      )}
    </section>
  )
}

const TABS = {
  overview: { label: 'Тойм' },
  news: { label: 'Мэдээ', render: (p) => (
    <AdminCrud {...p} key="news" table="news" title="Мэдээ" orderBy={[{ col: 'is_pinned', asc: false }, { col: 'created_at', asc: false }]}
      meta={(r) => `${r.is_published ? 'Нийтлэгдсэн' : 'Ноорог'}${r.is_pinned ? ' · 📌 Онцлох' : ''} · ${formatDate(r.created_at)}`}
      fields={[
        { name: 'title', label: 'Гарчиг', required: true },
        { name: 'summary', label: 'Товч агуулга', type: 'textarea', rows: 2, hint: 'Жагсаалт болон нүүр хуудсанд харагдана.' },
        { name: 'body', label: 'Дэлгэрэнгүй', type: 'textarea', rows: 8 },
        { name: 'cover_image_url', label: 'Нүүр зураг', type: 'image' },
        { name: 'is_published', label: 'Нийтлэх (сонгоогүй бол ноорог)', type: 'checkbox', default: true },
        { name: 'is_pinned', label: 'Онцлох мэдээ (нүүр хуудсанд хамгийн дээр)', type: 'checkbox' },
      ]} />) },
  exhibits: { label: 'Үзмэр', render: () => <ExhibitModeration /> },
  teachers: { label: 'Багш нар', render: (p) => (
    <AdminCrud {...p} key="teachers" table="teachers" title="Багш" titleKey="name" orderBy={[{ col: 'sort_order', asc: true }, { col: 'name', asc: true }]}
      meta={(r) => [r.position, r.email, r.room && `Өрөө ${r.room}`].filter(Boolean).join(' · ')}
      fields={[
        { name: 'name', label: 'Нэр', required: true, placeholder: 'Н.Саранчимэг' },
        { name: 'position', label: 'Албан тушаал', placeholder: 'Ахлах багш' },
        { name: 'email', label: 'И-мэйл', type: 'email' },
        { name: 'room', label: 'Өрөөний дугаар' },
        { name: 'courses', label: 'Заадаг хичээл' },
        { name: 'bio', label: 'Товч танилцуулга', type: 'textarea' },
        { name: 'profile_url', label: 'Профайл холбоос', type: 'url' },
        { name: 'sort_order', label: 'Дараалал', type: 'number', default: 100, hint: 'Бага тоотой нь эхэнд харагдана.' },
        { name: 'photo_url', label: 'Зураг (хоосон бол default avatar)', type: 'image' },
      ]} />) },
  events: { label: 'Арга хэмжээ', render: (p) => (
    <AdminCrud {...p} key="events" table="events" title="Арга хэмжээ" orderBy={{ col: 'event_date', asc: false }} meta={(r) => r.event_date}
      fields={[
        { name: 'title', label: 'Нэр', required: true }, { name: 'event_date', label: 'Огноо', type: 'date', required: true },
        { name: 'description', label: 'Тайлбар', type: 'textarea' }, { name: 'cover_image_url', label: 'Нүүр зураг', type: 'image' }]} />) },
  photos: { label: 'Зурагт цомог', render: (p) => (
    <AdminCrud {...p} key="photos" table="event_photos" title="Арга хэмжээний зураг" titleKey="caption" orderBy={{ col: 'id', asc: true }}
      fields={[
        { name: 'event_id', label: 'Арга хэмжээ', type: 'select', required: true, optionsFrom: { table: 'events', label: 'title' } },
        { name: 'image_url', label: 'Зураг', type: 'image', required: true }, { name: 'caption', label: 'Тайлбар' }]} />) },
  categories: { label: 'Ангилал', render: (p) => (
    <AdminCrud {...p} key="categories" table="exhibition_categories" title="Үзмэрийн ангилал" titleKey="name" orderBy={{ col: 'name', asc: true }}
      fields={[{ name: 'name', label: 'Нэр', required: true }, { name: 'description', label: 'Тайлбар' }]} />) },
  history: { label: 'Түүх', render: (p) => (
    <AdminCrud {...p} key="history" table="history_milestones" title="Тэнхимийн түүх" orderBy={{ col: 'year', asc: true }} meta={(r) => r.year}
      fields={[
        { name: 'year', label: 'Он', type: 'number', required: true }, { name: 'title', label: 'Гарчиг', required: true },
        { name: 'description', label: 'Тайлбар', type: 'textarea' }]} />) },
  users: { label: 'Хэрэглэгчид', render: () => <Users /> },
}

export default function Admin() {
  const [params, setParams] = useSearchParams()
  const tab = TABS[params.get('tab')] ? params.get('tab') : 'overview'
  const go = (t) => setParams({ tab: t })
  return (
    <>
      <h1>Админ самбар</h1>
      <div className="chips">
        {Object.entries(TABS).map(([k, v]) => <button key={k} className={`chip ${tab === k ? 'on' : ''}`} onClick={() => go(k)}>{v.label}</button>)}
      </div>
      {tab === 'overview' ? <Overview go={go} /> : TABS[tab].render({ editParam: params.get('edit') })}
    </>
  )
}
