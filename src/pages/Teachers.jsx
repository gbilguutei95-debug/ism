import { useMemo, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useQuery } from '../lib/useQuery'
import { Loading, ErrorMsg, Empty, Img, DEFAULT_AVATAR } from '../components/ui'

export default function Teachers() {
  const { data, loading, error } = useQuery(() =>
    supabase.from('teachers').select('*').order('sort_order').order('name'), [])
  const [q, setQ] = useState('')
  const [pos, setPos] = useState('')

  const positions = useMemo(() => [...new Set((data ?? []).map((t) => t.position).filter(Boolean))], [data])
  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return (data ?? []).filter((t) =>
      (!pos || t.position === pos) &&
      (!s || [t.name, t.courses, t.email].some((v) => v?.toLowerCase().includes(s))))
  }, [data, q, pos])

  return (
    <>
      <h1>Тэнхимийн багш нар</h1>
      {!!data?.length && (
        <div className="filters">
          <input placeholder="Нэр, хичээл, и-мэйлээр хайх…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select value={pos} onChange={(e) => setPos(e.target.value)}>
            <option value="">Бүх албан тушаал</option>
            {positions.map((p) => <option key={p}>{p}</option>)}
          </select>
        </div>
      )}
      {loading && <Loading />}
      <ErrorMsg message={error} />
      {!loading && !error && !data?.length && <Empty text="Багшийн мэдээлэл хараахан нэмэгдээгүй байна." />}
      {!!data?.length && !list.length && <Empty text="Хайлтад тохирох багш олдсонгүй." />}
      <div className="grid teachers">
        {list.map((t) => (
          <div className="card teacher" key={t.id}>
            <Img src={t.photo_url} fallback={DEFAULT_AVATAR} alt={t.name} className="avatar" />
            <div className="card-body">
              <h3>{t.name}</h3>
              <p className="muted">{t.position}</p>
              <ul className="contact">
                {t.email && <li>✉ <a href={`mailto:${t.email}`}>{t.email}</a></li>}
                {t.room && <li>🚪 Өрөө {t.room}</li>}
              </ul>
              {t.courses && <p><b>Заадаг хичээл:</b> {t.courses}</p>}
              {t.bio && <p className="prewrap">{t.bio}</p>}
              {t.profile_url && <a className="small" href={t.profile_url} target="_blank" rel="noreferrer">Дэлгэрэнгүй профайл →</a>}
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
