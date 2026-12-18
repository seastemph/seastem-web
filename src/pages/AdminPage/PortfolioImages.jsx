import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { imageUrl, uploadImage } from '../../features/portfolio/api.js'
import { Field } from './PortfolioFields.jsx'
import styles from './PortfolioAdmin.module.css'

const resetCover = coverId => ({ coverId, coverX: 50, coverY: 50 })

function ChooseFiles({ multiple = false, onChoose }) {
  const input = useRef(null)
  return <>
    <button onClick={() => input.current.click()}>{multiple ? 'Choose files' : 'Replace'}</button>
    <input ref={input} type="file" hidden multiple={multiple} accept="image/jpeg,image/png,image/webp"
      onChange={event => {
        onChoose(Array.from(event.target.files))
        event.target.value = ''
      }} />
  </>
}

function CoverCrop({ draft, update }) {
  const [axis, setAxis] = useState('')
  return (
    <div className={styles.crop}>
      <img src={imageUrl(draft.coverId, true, true)} alt="Cover crop preview"
        style={{ objectPosition: draft.coverX + '% ' + draft.coverY + '%' }}
        onLoad={({ currentTarget: image }) => {
          const ratio = image.naturalWidth / image.naturalHeight
          setAxis(ratio > 1.5 ? 'coverX' : ratio < 1.5 ? 'coverY' : '')
        }} />
      <div>
        {axis && <Field type="range" min="0" max="100" value={draft[axis]}
          label={axis === 'coverX' ? 'Cover crop · left to right' : 'Cover crop · top to bottom'}
          onChange={value => update({ [axis]: Number(value) })} />}
        <small>Only the cover is cropped. The gallery shows the full image.</small>
      </div>
    </div>
  )
}

function DropZone({ active, uploading, onFiles, onError }) {
  const [dragging, setDragging] = useState(false)
  const area = useRef(null)
  const paste = useRef(null)
  const add = useEffectEvent(onFiles)
  const showError = useEffectEvent(onError)

  useEffect(() => {
    if (!active) return
    function handlePaste(event) {
      const data = event.clipboardData
      if (!data) return
      const target = event.target
      const files = Array.from(data.files)
      if (!files.length) {
        for (const item of data.items) {
          const file = item.kind === 'file' && item.getAsFile()
          if (file) files.push(file)
        }
      }
      if (target !== paste.current) {
        if (!files.some(file => file.type.startsWith('image/'))) return
        if (target.matches?.('input, textarea, [contenteditable]') && data.types.includes('text/plain')) return
      }
      event.preventDefault()
      if (files.length) add(files)
      else showError('Copy an image or screenshot first, then paste it here.')
    }
    function drag(event) {
      if (!event.dataTransfer.types.includes('Files')) return
      event.preventDefault()
      const over = area.current.contains(event.target)
      event.dataTransfer.dropEffect = over ? 'copy' : 'none'
      setDragging(over)
    }
    function drop(event) {
      if (!event.dataTransfer.files.length) return
      event.preventDefault()
      setDragging(false)
      if (area.current.contains(event.target)) add(Array.from(event.dataTransfer.files))
    }
    document.addEventListener('paste', handlePaste)
    document.addEventListener('dragover', drag)
    document.addEventListener('drop', drop)
    return () => {
      document.removeEventListener('paste', handlePaste)
      document.removeEventListener('dragover', drag)
      document.removeEventListener('drop', drop)
    }
  }, [active])

  return (
    <div ref={area} className={styles.drop} data-dragging={dragging}
      onDragLeave={event => { if (!area.current.contains(event.relatedTarget)) setDragging(false) }}>
      <div className={styles.line}>
        <div className={styles.actions}>
          <svg width="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
            strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M16 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-8M3 18l5-5 4 4 3-3 5 5M20 2v6m-3-3h6" />
            <circle cx="9" cy="9" r="1.4" />
          </svg>
          <div>
            <strong>{dragging ? 'Release to add images' : 'Drop images here'}</strong>
            <small>JPG, PNG or WebP</small>
          </div>
        </div>
        <ChooseFiles multiple onChoose={onFiles} />
      </div>
      <div className={styles.paste}>
        <input ref={paste} autoComplete="off" aria-label="Paste a copied image or screenshot"
          placeholder={uploading ? 'Uploading images…' : 'Paste a screenshot here'} onInput={event => { event.currentTarget.value = '' }} />
        <kbd aria-hidden="true">{/Mac|iPad|iPhone/.test(navigator.platform) ? '⌘' : 'Ctrl'} + V</kbd>
      </div>
    </div>
  )
}

export function PortfolioImages({ draft, update, errors, active, uploading, setUploading, onAuthError }) {
  const { images, coverId, coverX, coverY } = draft
  const [editing, setEditing] = useState(false)
  const [feedback, setFeedback] = useState([])
  const [message, setMessage] = useState('')
  const [undo, setUndo] = useState(null)
  const hasErrors = Object.keys(errors).some(key => key.startsWith('images.'))
  const expanded = editing || hasErrors
  const cover = { coverId, coverX, coverY }

  async function upload(files, replace = -1) {
    if (!files.length) return
    if (uploading) {
      setMessage('Wait for these uploads to finish, then add more files.')
      return
    }
    setUploading(true)
    setMessage('')
    setFeedback([])
    const next = [...images]
    const results = []
    try {
      for (const file of files) {
        const name = file.name || 'Screenshot'
        if (next.length >= 20 && replace < 0) {
          results.push({ name, error: 'Maximum of 20 images reached.' })
          continue
        }
        setFeedback([...results, { name, pending: true }])
        try {
          const image = { id: await uploadImage(file), alt: '', caption: '' }
          if (replace >= 0) {
            setUndo({ image: next[replace], cover, replacement: image.id })
            next[replace] = image
          } else {
            next.push(image)
          }
          const newCover = !coverId || images[replace]?.id === coverId
          update({ images: [...next], ...(newCover ? resetCover(next[replace < 0 ? 0 : replace].id) : {}) })
          setEditing(true)
          results.push({ name })
        } catch (failure) {
          results.push({ name, error: failure.message || 'Upload failed. Try again.' })
          if (failure.status === 401 || failure.status === 403) {
            onAuthError(failure)
            setMessage('Sign in again to finish adding images.')
            break
          }
        }
      }
    } finally {
      setFeedback(results)
      setUploading(false)
    }
  }

  function describe(index, patch) {
    setEditing(true)
    update({ images: images.map((image, i) => i === index ? { ...image, ...patch } : image) })
  }

  function move(index, direction) {
    const next = [...images]
    next.splice(index + direction, 0, ...next.splice(index, 1))
    update({ images: next })
    setMessage('Moved image to position ' + (index + direction + 1) + '.')
  }

  function remove(index) {
    const next = images.filter((_, i) => i !== index)
    setUndo({ image: images[index], index, cover })
    update({ images: next, ...(images[index].id === coverId ? resetCover(next[0]?.id || '') : {}) })
    setMessage('')
    setFeedback([])
  }

  function restore() {
    const next = [...images]
    if (undo.replacement) next[next.findIndex(image => image.id === undo.replacement)] = undo.image
    else next.splice(undo.index, 0, undo.image)
    update({ images: next, ...(undo.cover.coverId === undo.image.id ? undo.cover : {}) })
    setUndo(null)
    setMessage('Image restored.')
  }

  return (
    <fieldset disabled={uploading} aria-busy={uploading}>
      <div className={styles.line}>
        <h4>Project images <small>Optional</small></h4>
        {images.length > 0 && <button className={styles.plain} aria-controls="portfolio-images"
          aria-expanded={expanded} disabled={hasErrors} onClick={() => setEditing(!editing)}>
          {expanded ? 'Done editing' : 'Edit images'}
        </button>}
      </div>
      <DropZone active={active} uploading={uploading} onFiles={upload} onError={setMessage} />
      <div role="status" className={styles.imageStatus}>
        {feedback.map(({ name, pending, error }, index) => (
          <div key={index} className={error ? styles.error : styles.success}>
            {name} · {error || (pending ? 'Uploading…' : 'Uploaded')}
          </div>
        ))}
        {message}
        {undo && <div className={styles.actions}>
          {undo.replacement ? 'Image replaced.' : 'Image removed.'}
          <button disabled={!undo.replacement && images.length >= 20} onClick={restore}>Undo</button>
        </div>}
      </div>
      {(errors.images || errors.coverId) && <span className={styles.error}>{errors.images || errors.coverId}</span>}
      <div className={styles.imageHint}>{images.length ?
        'Select a thumbnail to set the cover.' : 'Your project will use a Seastem cover until you add an image.'}</div>
      {images.length > 0 && <div className={styles.tray}>
        {images.map(({ id, alt }, i) => <button key={id} className={styles.tile} aria-pressed={id === coverId}
          aria-label={(id === coverId ? 'Current cover, image ' : 'Use as cover, image ') + (i + 1)}
          onClick={() => { if (id !== coverId) update(resetCover(id)) }}>
          <img src={imageUrl(id, true, true)} alt={alt} />
          {id === coverId && <span>✓ Cover</span>}
        </button>)}
      </div>}
      <div id="portfolio-images" hidden={!expanded}>
        {coverId && <CoverCrop key={coverId} draft={draft} update={update} />}
        {images.map(({ id, alt, caption }, i) => <div className={styles.imageEditor} key={id}>
          <img src={imageUrl(id, true, true)} alt={alt} />
          <div>
            <Field label={'Image ' + (i + 1) + ' description'} value={alt} maxLength={250}
              placeholder="Describe the image for screen readers" error={errors['images.' + i + '.alt']}
              onChange={alt => describe(i, { alt })} />
            <Field label="Caption (optional)" value={caption} maxLength={250} error={errors['images.' + i + '.caption']}
              onChange={caption => describe(i, { caption })} />
            <div className={styles.actions}>
              <button disabled={!i} onClick={() => move(i, -1)}>← Earlier</button>
              <button disabled={i === images.length - 1} onClick={() => move(i, 1)}>Later →</button>
              <ChooseFiles onChoose={files => upload(files, i)} />
              <button className={styles.danger} onClick={() => remove(i)}>Remove</button>
            </div>
          </div>
        </div>)}
      </div>
    </fieldset>
  )
}
