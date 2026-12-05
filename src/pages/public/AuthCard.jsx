import { Wordmark } from '../../components/ui'
export default function AuthCard({ title, sub, children }) {
  return (
    <div className="mx-auto w-full max-w-md">
      <div className="rounded-[26px] border border-ink-line bg-white p-6 sm:p-8">
        <div className="mb-5"><Wordmark className="text-[30px]" /></div>
        <h1 className="text-[26px] font-bold tracking-tight">{title}</h1>
        {sub && <p className="muted mt-1">{sub}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </div>
  )
}
