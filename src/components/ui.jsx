import { useState } from 'react'

export const DEFAULT_AVATAR = '/default-avatar.png'

export function Loading({ text = 'Ачаалж байна…' }) {
  return <p className="state">{text}</p>
}
export function ErrorMsg({ message }) {
  return message ? <p className="state error">Алдаа: {message}</p> : null
}
export function Empty({ text = 'Илэрц олдсонгүй.' }) {
  return <p className="state">{text}</p>
}

// fallback: зураг байхгүй эсвэл ачаалагдахгүй бол харуулах зураг (жишээ нь багшийн avatar)
export function Img({ src, alt, className = '', fallback }) {
  const [broken, setBroken] = useState(false)
  const url = !src || broken ? fallback : src
  return url
    ? <img className={className} src={url} alt={alt} loading="lazy" onError={() => !broken && setBroken(true)} />
    : <div className={`placeholder ${className}`} aria-label={alt}>ISM</div>
}

export function formatDate(d) {
  if (!d) return ''
  return new Date(d).toLocaleDateString('mn-MN', { year: 'numeric', month: '2-digit', day: '2-digit' })
}
