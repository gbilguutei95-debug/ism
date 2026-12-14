import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useQuery } from '../lib/useQuery'
import { useAuth } from '../context/AuthContext'
import { Loading, ErrorMsg, Empty, Img, formatDate } from '../components/ui'

export function NewsCard({ n }) {
  return (
    <Link to={`/news/${n.id}`} className="card news-card">
      <Img src={n.cover_image_url} alt={n.title} className="card-img" />
      <div className="card-body">
        <p className="muted small">
          {n.is_pinned && <span className="pill">📌 Онцлох</span>}
          {!n.is_published && <span className="pill draft">Ноорог</span>}
          {formatDate(n.created_at)}
        </p>
        <h3>{n.title}</h3>
        {n.summary && <p className="clamp">{n.summary}</p>}
      </div>
    </Link>
  )
}

export default function News() {
  const { isAdmin } = useAuth()
  const { data, loading, error } = useQuery(() =>
    supabase.from('news').select('*').order('is_pinned', { ascending: false }).order('created_at', { ascending: false }), [])
  const [q, setQ] = useState('')
  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return (data ?? []).filter((n) => !s || [n.title, n.summary, n.body].some((v) => v?.toLowerCase().includes(s)))
  }, [data, q])

  return (
    <>
      <div className="between">
        <h1>Мэдээ мэдээлэл</h1>
        {isAdmin && <Link className="btn" to="/admin?tab=news">+ Мэдээ нэмэх</Link>}
      </div>
      <div className="filters"><input placeholder="Мэдээнээс хайх…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {loading && <Loading />}
      <ErrorMsg message={error} />
      {!loading && !error && !list.length && <Empty text={q ? 'Хайлтад тохирох мэдээ олдсонгүй.' : 'Одоогоор мэдээ алга.'} />}
      <div className="grid">{list.map((n) => <NewsCard key={n.id} n={n} />)}</div>
    </>
  )
}

export function NewsDetail() {
  const { id } = useParams()
  const { isAdmin } = useAuth()
  const { data: n, loading, error } = useQuery(() => supabase.from('news').select('*').eq('id', id).maybeSingle(), [id])
  if (loading) return <Loading />
  if (error) return <ErrorMsg message={error} />
  if (!n) return <Empty text="Мэдээ олдсонгүй." />
  return (
    <article className="detail">
      <Link to="/news">← Бүх мэдээ</Link>
      <h1>{n.title}</h1>
      <p className="muted">
        {formatDate(n.created_at)}
        {n.updated_at && n.updated_at.slice(0, 16) !== n.created_at.slice(0, 16) && ` · шинэчилсэн ${formatDate(n.updated_at)}`}
        {!n.is_published && ' · Ноорог (зөвхөн админд харагдана)'}
      </p>
      {n.cover_image_url && <img className="detail-img" src={n.cover_image_url} alt={n.title} />}
      {n.summary && <p className="lead">{n.summary}</p>}
      {n.body && <div className="prewrap">{n.body}</div>}
      {isAdmin && <p><Link className="btn ghost sm" to={`/admin?tab=news&edit=${n.id}`}>Засах</Link></p>}
    </article>
  )
}
