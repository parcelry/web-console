import { useEffect, useState } from 'react'
import { errorMessage } from '../../api/client'
import { listTemplates, saveTemplate } from '../../api/notifications'
import type { Template } from '../../api/types'
import { Field } from '../../components/Field'
import { EmptyState, ErrorState, Loading } from '../../components/States'
import { useToast } from '../../components/Toast'
import { useAsync } from '../../hooks/useAsync'

export function Templates() {
  const toast = useToast()
  const templates = useAsync((signal) => listTemplates(signal), [])
  const [selected, setSelected] = useState<string | null>(null)
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)

  const current: Template | undefined = templates.data?.find((t) => t.event_type === selected) || templates.data?.[0]
  const currentType = current?.event_type

  useEffect(() => {
    if (!current) return
    setSubject(current.subject)
    setBody(current.body)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentType])

  if (templates.loading && !templates.data) return <div className="card"><Loading /></div>
  if (templates.error) {
    return <div className="card"><ErrorState title="Could not load templates" error={templates.error} onRetry={templates.reload} /></div>
  }
  if (!current) {
    return (
      <div className="card">
        <EmptyState title="No templates" message="Templates are seeded when the notifications service is migrated." />
      </div>
    )
  }

  const dirty = subject !== current.subject || body !== current.body

  const save = async () => {
    if (!subject.trim() || !body.trim()) {
      toast.error('Subject and body are required.')
      return
    }
    setBusy(true)
    try {
      await saveTemplate(current.event_type, { subject, body })
      templates.setData((list) => list?.map((t) => (t.event_type === current.event_type ? { ...t, subject, body } : t)))
      toast.success(`Template for ${current.event_type} saved`)
    } catch (err) {
      toast.error(errorMessage(err, 'Could not save the template.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="split">
      <div className="card card-flush split-nav">
        {templates.data?.map((t) => (
          <button
            key={t.event_type}
            type="button"
            className={t.event_type === current.event_type ? 'split-item split-item-active' : 'split-item'}
            onClick={() => {
              if (dirty && !window.confirm('Discard unsaved changes?')) return
              setSelected(t.event_type)
            }}
          >
            <span className="mono">{t.event_type}</span>
          </button>
        ))}
      </div>
      <div className="card split-main">
        <div className="card-header">
          <h2 className="mono">{current.event_type}</h2>
        </div>
        <Field label="Subject" required>
          <input value={subject} onChange={(e) => setSubject(e.target.value)} />
        </Field>
        <Field label="Body" required hint="Jinja2 syntax, e.g. {{ order_number }}. Applies to all customers.">
          <textarea className="mono" rows={14} value={body} onChange={(e) => setBody(e.target.value)} />
        </Field>
        <div className="btn-row">
          <button type="button" className="btn btn-primary" onClick={save} disabled={busy || !dirty}>
            {busy ? 'Saving…' : 'Save template'}
          </button>
          <button
            type="button"
            className="btn"
            disabled={busy || !dirty}
            onClick={() => {
              setSubject(current.subject)
              setBody(current.body)
            }}
          >
            Reset
          </button>
        </div>
      </div>
    </div>
  )
}
