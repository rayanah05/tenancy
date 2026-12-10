import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { PhotoPlaceholder } from '../pages/landlord/PropertyOverview'

// A photo only the people on the lease may see. A plain <img src> cannot send the login token,
// so the photo is fetched with it and shown from memory. The placeholder shows until it arrives.
export function PrivatePhoto({ path, alt, className = 'h-48' }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    let live = true
    let url = ''
    api(path, { blob: true })
      .then((blob) => { if (!live) return; url = URL.createObjectURL(blob); setSrc(url) })
      .catch(() => {})
    return () => { live = false; if (url) URL.revokeObjectURL(url) }
  }, [path])
  if (!src) return <PhotoPlaceholder label={alt} className={className} />
  return <img src={src} alt={alt} className={`w-full rounded-xl object-cover ${className}`} />
}