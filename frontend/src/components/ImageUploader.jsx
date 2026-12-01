import { useRef, useState } from 'react';
import { uploadImages, mediaUrl } from '../utils/api';


// Multi-image picker: upload from device (saved to server /uploads), drag & drop,
// reorder (first image = cover), remove, or paste an image URL.
export default function ImageUploader({ images, onChange, onError, max: MAX = 10, compact = false }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [url, setUrl] = useState('');

  const addFiles = async (fileList) => {
    const files = [...fileList].filter((f) => f.type.startsWith('image/'));
    if (!files.length) return;
    const room = MAX === 1 ? 1 : MAX - images.length;
    if (room <= 0) return onError(`Maximum ${MAX} images`);
    setBusy(true);
    try {
      const urls = await uploadImages(files.slice(0, Math.min(room, 8)));
      if (MAX === 1) return onChange(urls.slice(0, 1));
      onChange([...images, ...urls]);
      if (files.length > room) onError(`Only ${room} more image(s) allowed; extra files were skipped`);
    } catch (err) {
      onError(err.message);
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const move = (i, d) => {
    const next = [...images];
    const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  const addUrl = () => {
    const u = url.trim();
    if (!/^https?:\/\//i.test(u)) return onError('Image URL must start with http:// or https://');
    if (images.length >= MAX) return onError(`Maximum ${MAX} images per product`);
    onChange([...images, u]);
    setUrl('');
  };

  return (
    <div className={`uploader ${compact ? 'compact' : ''}`}>
      <div className="up-grid">
        {images.map((src, i) => (
          <div key={src} className="up-item">
            <img src={mediaUrl(src)} alt={`Product image ${i + 1}`} />
            {i === 0 && MAX > 1 && <span className="up-cover">Cover</span>}
            <div className="up-actions">
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move left">◀</button>
              <button type="button" onClick={() => onChange(images.filter((_, k) => k !== i))} aria-label="Remove image">✕</button>
              <button type="button" onClick={() => move(i, 1)} disabled={i === images.length - 1} aria-label="Move right">▶</button>
            </div>
          </div>
        ))}
        {images.length < MAX && (
          <button
            type="button"
            className={`up-drop ${drag ? 'drag' : ''}`}
            onClick={() => inputRef.current && inputRef.current.click()}
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files); }}
            disabled={busy}
          >
            {busy ? <><span className="spinner" /> Uploading…</> : <><b>＋</b><span>Add photos</span><small>JPG, PNG, WEBP · max 5 MB</small></>}
          </button>
        )}
      </div>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple={MAX > 1} hidden onChange={(e) => addFiles(e.target.files)} />
      {!compact && <div className="row gap-sm up-url">
        <input placeholder="…or paste an image URL" value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addUrl(); } }} />
        <button type="button" className="btn btn-sm" onClick={addUrl}>Add URL</button>
      </div>}
      {!compact && MAX > 1 && <p className="muted small">{images.length}/{MAX} images · first image is the cover photo. Use ◀ ▶ to reorder.</p>}
    </div>
  );
}
