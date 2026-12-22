from __future__ import annotations

import base64
import hashlib
import io
import re
import wave
from typing import Optional

import numpy as np
from PIL import ExifTags, Image

from app.engines.opensource_models import score_ai_image
from app.models import MediaForensics

AI_GENERATOR_KEYWORDS = [
    "midjourney",
    "dall-e",
    "dalle",
    "openai",
    "stable diffusion",
    "automatic1111",
    "comfyui",
    "invokeai",
    "adobe firefly",
    "ideogram",
    "flux",
    "leonardo.ai",
    "imagen",
    "synthid",
    "bing image creator",
    "c2pa",
    "trainedalgorithmicmedia",
    "digitalcapture",
]


def _img_to_data_url(img: Image.Image, fmt: str = "PNG") -> str:
    buf = io.BytesIO()
    img.save(buf, format=fmt)
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    mime = "image/png" if fmt.upper() == "PNG" else "image/jpeg"
    return f"data:{mime};base64,{b64}"


def _build_ela_heatmap(img_rgb: Image.Image, quality: int = 90) -> tuple[float, float, str]:
    """Perform real Error Level Analysis (ELA) and render a color-mapped tamper heatmap."""
    # Downscale very large images for responsive analysis while preserving detail
    work = img_rgb.copy()
    work.thumbnail((900, 900))

    recompressed_buf = io.BytesIO()
    work.save(recompressed_buf, format="JPEG", quality=quality)
    recompressed_buf.seek(0)
    recomp = Image.open(recompressed_buf).convert("RGB")

    orig_arr = np.asarray(work, dtype=np.float32)
    recomp_arr = np.asarray(recomp, dtype=np.float32)
    diff = np.abs(orig_arr - recomp_arr)

    gray_diff = diff.mean(axis=2)
    mean_diff = float(np.mean(gray_diff))
    peak_diff = float(np.percentile(gray_diff, 99.5))

    # Amplify difference into forensic thermal ramp (deep navy -> cobalt -> amber -> crimson)
    scale = max(peak_diff, 8.0)
    norm = np.clip(gray_diff / scale, 0.0, 1.0)

    r = np.clip(np.where(norm < 0.5, norm * 2.0 * 60 + 15, 75 + (norm - 0.5) * 2.0 * 180), 0, 255)
    g = np.clip(np.where(norm < 0.5, norm * 2.0 * 130 + 20, 150 - (norm - 0.5) * 2.0 * 115), 0, 255)
    b = np.clip(np.where(norm < 0.4, 70 + norm * 2.5 * 140, 210 - (norm - 0.4) * 1.66 * 195), 0, 255)

    heat_rgb = np.stack([r, g, b], axis=2).astype(np.uint8)
    heat_img = Image.fromarray(heat_rgb, mode="RGB")
    return round(mean_diff, 2), round(peak_diff, 2), _img_to_data_url(heat_img, "PNG")


def _compute_fft_high_freq_ratio(img_rgb: Image.Image) -> float:
    """Measure 2D FFT high-frequency radial energy ratio."""
    gray = img_rgb.convert("L").resize((256, 256))
    arr = np.asarray(gray, dtype=np.float32)
    arr = arr - np.mean(arr)
    fft = np.fft.fftshift(np.fft.fft2(arr))
    mag = np.abs(fft)

    h, w = mag.shape
    cy, cx = h // 2, w // 2
    y, x = np.ogrid[:h, :w]
    dist = np.sqrt((x - cx) ** 2 + (y - cy) ** 2)
    high_mask = dist > (min(h, w) * 0.28)
    total_energy = float(np.sum(mag)) + 1e-6
    high_energy = float(np.sum(mag[high_mask]))
    return round(high_energy / total_energy, 4)


def analyze_image_bytes(raw_bytes: bytes, filename: str) -> MediaForensics:
    sha256 = hashlib.sha256(raw_bytes).hexdigest()
    signals: list[str] = []
    ai_tags: list[str] = []
    exif_map: dict[str, str] = {}

    # 1. Raw binary scan for C2PA JUMBF boxes, XMP, and generator signatures
    raw_latin = raw_bytes[:2_000_000].decode("latin-1", errors="ignore")
    raw_lower = raw_latin.lower()

    c2pa_detected = ("c2pa" in raw_lower and "jumb" in raw_lower) or "c2pa.actions" in raw_lower
    if c2pa_detected:
        c2pa_detail = "C2PA Content Credentials JUMBF box detected inside file stream."
        if "trainedalgorithmicmedia" in raw_lower or "compositewithalgorithmicmedia" in raw_lower:
            c2pa_detail += " Manifest declares AI / algorithmic media provenance."
            ai_tags.append("C2PA:trainedAlgorithmicMedia")
    else:
        c2pa_detail = "No C2PA cryptographic Content Credentials found (common for social-recompressed or unsigned media)."

    for kw in AI_GENERATOR_KEYWORDS:
        if kw in raw_lower and kw not in ("c2pa", "digitalcapture"):
            if kw not in ai_tags:
                ai_tags.append(kw)

    # 2. Open image via Pillow, extract EXIF + PNG text chunks
    img = Image.open(io.BytesIO(raw_bytes))
    orig_format = img.format or "UNKNOWN"
    width, height = img.size
    img_rgb = img.convert("RGB")

    # PNG chunks (Stable Diffusion / ComfyUI store workflow prompts here)
    for k, v in (img.info or {}).items():
        if isinstance(v, (str, bytes)):
            val_str = v.decode("utf-8", errors="ignore") if isinstance(v, bytes) else v
            if k.lower() in ("parameters", "prompt", "workflow", "software", "comment", "description"):
                exif_map[f"PNG:{k}"] = val_str[:180]
                if k.lower() in ("parameters", "workflow") or any(t in val_str.lower() for t in ("steps:", "sampler:", "cfg scale", "comfyui")):
                    if "Stable Diffusion / ComfyUI metadata" not in ai_tags:
                        ai_tags.append("Stable Diffusion / ComfyUI metadata")

    # EXIF tags
    try:
        exif = img.getexif()
        if exif:
            for tag_id, value in exif.items():
                tag_name = str(ExifTags.TAGS.get(tag_id, tag_id))
                if tag_name in ("Make", "Model", "Software", "DateTime", "DateTimeOriginal", "Artist", "ImageDescription"):
                    val_clean = str(value).strip()[:160]
                    exif_map[tag_name] = val_clean
                    for kw in AI_GENERATOR_KEYWORDS:
                        if kw in val_clean.lower() and kw not in ai_tags:
                            ai_tags.append(f"EXIF:{tag_name}={kw}")
    except Exception:
        pass

    # Check camera metadata presence
    has_camera = any(k in exif_map for k in ("Make", "Model"))
    if not has_camera:
        signals.append("No camera hardware EXIF (Make/Model) present — typical of screenshots, AI exports, or platform-stripped images.")
    else:
        signals.append(f"Camera hardware EXIF present ({exif_map.get('Make', '')} {exif_map.get('Model', '')}).")

    if any("photoshop" in v.lower() or "gimp" in v.lower() or "canva" in v.lower() for v in exif_map.values()):
        signals.append("Image editing software signature detected in EXIF/Software tag.")

    # 3. Real Error Level Analysis (ELA), 2D FFT spectral ratio & Open-Source ViT AI-Image Classifier
    ela_mean, ela_peak, ela_data_url = _build_ela_heatmap(img_rgb)
    fft_ratio = _compute_fft_high_freq_ratio(img_rgb)
    vit_ai_score, vit_model = score_ai_image(img_rgb)

    if vit_ai_score is not None:
        signals.append(
            f"Open-source Vision Transformer ({vit_model}) scored synthetic/artificial probability at {int(vit_ai_score * 100)}%."
        )

    preview = img_rgb.copy()
    preview.thumbnail((900, 900))
    orig_preview_url = _img_to_data_url(preview, "JPEG")

    # Interpret ELA variance (localized spikes indicate spliced/edited regions)
    ela_contrast_ratio = ela_peak / max(ela_mean, 0.5)
    if ela_contrast_ratio > 6.5 and ela_peak > 14.0:
        signals.append(
            f"Localized ELA compression anomaly detected (peak={ela_peak} vs mean={ela_mean}, ratio={ela_contrast_ratio:.1f}x) — inspect bright regions on heatmap for possible splicing or text overlay."
        )
    else:
        signals.append(
            f"ELA compression profile is relatively uniform (mean={ela_mean}, peak={ela_peak})."
        )

    # Common AI aspect/resolution signatures (e.g., exact 1024x1024, 1024x1792, 512x512)
    if (width, height) in {(512, 512), (768, 768), (1024, 1024), (1024, 1792), (1792, 1024), (1536, 1024), (1024, 1536)} and not has_camera:
        signals.append(f"Exact generative-model canvas dimensions ({width}x{height}) without camera EXIF.")

    if fft_ratio < 0.24:
        signals.append(f"Low high-frequency FFT spectral energy ({fft_ratio:.3f}) — over-smoothed micro-texture often seen in diffusion outputs or heavy denoising.")
    elif fft_ratio > 0.58:
        signals.append(f"Elevated high-frequency FFT energy ({fft_ratio:.3f}) — sharp synthetic edges or heavy sharpening artifacts.")

    # Final calibrated likelihood
    if ai_tags:
        likelihood = "confirmed_metadata"
        signals.insert(0, f"Direct AI generator / provenance tags found: {', '.join(ai_tags[:5])}")
    elif (
        (ela_contrast_ratio > 6.5 and ela_peak > 14.0)
        or (vit_ai_score is not None and vit_ai_score >= 0.72)
        or (not has_camera and fft_ratio < 0.24)
    ):
        likelihood = "elevated"
    elif not has_camera or (vit_ai_score is not None and vit_ai_score >= 0.45):
        likelihood = "moderate"
    else:
        likelihood = "low"

    return MediaForensics(
        media_type="image",
        filename=filename,
        sha256=sha256,
        file_size_bytes=len(raw_bytes),
        summary_specs=f"{orig_format} · {width}×{height}px · {len(raw_bytes) / 1024:.1f} KB",
        c2pa_detected=c2pa_detected,
        c2pa_detail=c2pa_detail,
        exif_metadata=exif_map,
        ai_generator_tags=ai_tags,
        ela_mean_diff=ela_mean,
        ela_peak_diff=ela_peak,
        ela_heatmap_data_url=ela_data_url,
        original_preview_data_url=orig_preview_url,
        fft_high_freq_ratio=fft_ratio,
        vit_ai_score=vit_ai_score,
        vit_model=vit_model,
        synthetic_likelihood=likelihood,
        forensic_signals=signals,
    )


def _render_spectrogram_png(samples: np.ndarray, sample_rate: int) -> tuple[str, float, float]:
    """Compute STFT spectrogram with NumPy and render as a forensic PNG."""
    win = 512
    hop = 256
    if len(samples) < win:
        samples = np.pad(samples, (0, win - len(samples)))

    # Cap to first 12 seconds for fast rendering
    max_samples = min(len(samples), sample_rate * 12)
    seg = samples[:max_samples]
    window = np.hanning(win)

    frames = []
    for start in range(0, len(seg) - win + 1, hop):
        chunk = seg[start : start + win] * window
        spec = np.abs(np.fft.rfft(chunk))
        frames.append(spec)

    mat = np.array(frames, dtype=np.float32).T  # shape: (freq_bins, time_steps)
    log_mat = np.log1p(mat * 20.0)
    norm = log_mat / (np.max(log_mat) + 1e-6)

    # Spectral energy above 7.5 kHz (many neural TTS vocoders drop steeply above 7-8 kHz)
    freqs = np.fft.rfftfreq(win, d=1.0 / sample_rate)
    high_bins = freqs >= 7500.0
    high_ratio = float(np.sum(mat[high_bins, :]) / (np.sum(mat) + 1e-6)) if np.any(high_bins) else 0.0

    # Silence floor uniformity (synthetic audio often has ultra-clean near-zero pauses)
    frame_rms = np.sqrt(np.mean(np.square(seg[: (len(seg) // hop) * hop].reshape(-1, hop)), axis=1))
    quiet_frames = frame_rms[frame_rms < np.percentile(frame_rms, 20)]
    silence_floor = float(np.mean(quiet_frames)) if len(quiet_frames) else 0.0

    # Flip vertically so low frequencies are at bottom
    vis = np.flipud(norm)
    r = np.clip(vis * 255, 0, 255).astype(np.uint8)
    g = np.clip(np.power(vis, 1.4) * 210, 0, 255).astype(np.uint8)
    b = np.clip((1.0 - vis * 0.6) * 165 * (vis > 0.05) + 18, 0, 255).astype(np.uint8)
    rgb = np.stack([r, g, b], axis=2)
    img = Image.fromarray(rgb, mode="RGB").resize((720, 240))
    return _img_to_data_url(img, "PNG"), round(high_ratio, 4), round(silence_floor, 5)


def analyze_audio_bytes(raw_bytes: bytes, filename: str) -> MediaForensics:
    sha256 = hashlib.sha256(raw_bytes).hexdigest()
    signals: list[str] = []
    ai_tags: list[str] = []

    raw_lower = raw_bytes[:500_000].decode("latin-1", errors="ignore").lower()
    for kw in ("elevenlabs", "openai", "fish audio", "cartesia", "playht", "coqui", "bark", "c2pa"):
        if kw in raw_lower:
            ai_tags.append(kw)

    spectrogram_url: Optional[str] = None
    fft_high_ratio: Optional[float] = None
    specs = f"Audio · {len(raw_bytes) / 1024:.1f} KB"

    # Parse WAV natively with stdlib wave + NumPy
    if raw_bytes[:4] == b"RIFF" and raw_bytes[8:12] == b"WAVE":
        try:
            with wave.open(io.BytesIO(raw_bytes), "rb") as wf:
                n_channels = wf.getnchannels()
                sampwidth = wf.getsampwidth()
                fr = wf.getframerate()
                n_frames = wf.getnframes()
                duration = n_frames / max(fr, 1)
                pcm = wf.readframes(n_frames)
            specs = f"WAV · {duration:.2f}s · {fr} Hz · {n_channels}ch · {len(raw_bytes) / 1024:.1f} KB"

            dtype = np.int16 if sampwidth == 2 else np.uint8
            arr = np.frombuffer(pcm, dtype=dtype).astype(np.float32)
            if sampwidth == 2:
                arr = arr / 32768.0
            else:
                arr = (arr - 128.0) / 128.0
            if n_channels > 1:
                arr = arr.reshape(-1, n_channels).mean(axis=1)

            spectrogram_url, fft_high_ratio, silence_floor = _render_spectrogram_png(arr, fr)

            if fr >= 22050 and fft_high_ratio < 0.015:
                signals.append(
                    f"Sharp high-frequency spectral roll-off above 7.5 kHz (ratio={fft_high_ratio:.4f}) — common artifact of neural TTS / voice-cloning vocoders."
                )
            else:
                signals.append(f"High-frequency spectral energy above 7.5 kHz measured at {fft_high_ratio:.4f}.")

            if silence_floor < 0.0008:
                signals.append(
                    f"Abnormally sterile digital silence floor (RMS={silence_floor:.5f}) — lacks natural ambient microphone room tone."
                )
            else:
                signals.append(f"Natural background noise floor detected (RMS={silence_floor:.5f}).")
        except Exception as e:
            signals.append(f"WAV acoustic decoding fallback: {e}")
    else:
        signals.append("Non-WAV container uploaded; metadata/header scan completed. Upload WAV for full STFT spectrogram & vocoder-cutoff inspection.")

    if ai_tags:
        likelihood = "confirmed_metadata"
        signals.insert(0, f"Synthetic audio tool signatures found in container metadata: {', '.join(ai_tags)}")
    elif (fft_high_ratio is not None and fft_high_ratio < 0.015) or any("sterile" in s for s in signals):
        likelihood = "elevated"
    else:
        likelihood = "moderate" if spectrogram_url is None else "low"

    return MediaForensics(
        media_type="audio",
        filename=filename,
        sha256=sha256,
        file_size_bytes=len(raw_bytes),
        summary_specs=specs,
        c2pa_detected="c2pa" in ai_tags,
        c2pa_detail="C2PA audio provenance marker detected." if "c2pa" in ai_tags else "No C2PA audio credentials found.",
        ai_generator_tags=ai_tags,
        fft_high_freq_ratio=fft_high_ratio,
        spectrogram_data_url=spectrogram_url,
        synthetic_likelihood=likelihood,
        forensic_signals=signals,
    )
