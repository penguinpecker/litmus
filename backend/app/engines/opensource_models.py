from __future__ import annotations

import threading
from typing import Optional

from PIL import Image

from app.config import settings

_LOCK = threading.Lock()
_LOADED: dict[str, object] = {}
_ERRORS: dict[str, str] = {}


def _get_device():
    import torch

    if torch.backends.mps.is_available():
        return torch.device("mps")
    if torch.cuda.is_available():
        return torch.device("cuda")
    return torch.device("cpu")


def get_opensource_status() -> dict[str, object]:
    device = "disabled"
    if settings.enable_opensource_ml:
        try:
            device = str(_get_device())
        except Exception:
            device = "cpu"
    return {
        "enabled": settings.enable_opensource_ml,
        "device": device,
        "models": {
            "nli_fact_verifier": {
                "id": settings.nli_model_id,
                "loaded": "nli" in _LOADED,
                "error": _ERRORS.get("nli"),
            },
            "ai_image_detector": {
                "id": settings.image_detector_model_id,
                "loaded": "image" in _LOADED,
                "error": _ERRORS.get("image"),
            },
            "ai_text_detector": {
                "id": settings.text_detector_model_id,
                "loaded": "text" in _LOADED,
                "error": _ERRORS.get("text"),
            },
        },
    }


def _load_nli():
    if "nli" in _LOADED:
        return _LOADED["nli"]
    with _LOCK:
        if "nli" in _LOADED:
            return _LOADED["nli"]
        try:
            from transformers import AutoModelForSequenceClassification, AutoTokenizer

            model_id = settings.nli_model_id
            tok = AutoTokenizer.from_pretrained(model_id)
            mdl = AutoModelForSequenceClassification.from_pretrained(model_id)
            device = _get_device()
            mdl.to(device)
            mdl.eval()
            _LOADED["nli"] = (tok, mdl, device, model_id)
            return _LOADED["nli"]
        except Exception as e:
            _ERRORS["nli"] = str(e)
            return None


def _load_image_detector():
    if "image" in _LOADED:
        return _LOADED["image"]
    with _LOCK:
        if "image" in _LOADED:
            return _LOADED["image"]
        try:
            from transformers import AutoImageProcessor, AutoModelForImageClassification

            model_id = settings.image_detector_model_id
            proc = AutoImageProcessor.from_pretrained(model_id)
            mdl = AutoModelForImageClassification.from_pretrained(model_id)
            device = _get_device()
            mdl.to(device)
            mdl.eval()
            _LOADED["image"] = (proc, mdl, device, model_id)
            return _LOADED["image"]
        except Exception as e:
            _ERRORS["image"] = str(e)
            return None


def _load_text_detector():
    if "text" in _LOADED:
        return _LOADED["text"]
    with _LOCK:
        if "text" in _LOADED:
            return _LOADED["text"]
        try:
            from transformers import AutoModelForSequenceClassification, AutoTokenizer

            model_id = settings.text_detector_model_id
            tok = AutoTokenizer.from_pretrained(model_id)
            mdl = AutoModelForSequenceClassification.from_pretrained(model_id)
            device = _get_device()
            mdl.to(device)
            mdl.eval()
            _LOADED["text"] = (tok, mdl, device, model_id)
            return _LOADED["text"]
        except Exception as e:
            _ERRORS["text"] = str(e)
            return None


def score_nli_batch(premise_hypothesis_pairs: list[tuple[str, str]]) -> list[Optional[dict[str, float | str]]]:
    """Run FEVER-trained DeBERTa-v3 NLI locally over (evidence_excerpt, claim) pairs."""
    if not settings.enable_opensource_ml or not premise_hypothesis_pairs:
        return [None] * len(premise_hypothesis_pairs)

    bundle = _load_nli()
    if not bundle:
        return [None] * len(premise_hypothesis_pairs)

    import torch

    tok, mdl, device, model_id = bundle  # type: ignore[misc]
    results: list[Optional[dict[str, float | str]]] = []
    try:
        premises = [p[:600] for p, _ in premise_hypothesis_pairs]
        hyps = [h[:350] for _, h in premise_hypothesis_pairs]
        enc = tok(
            premises,
            hyps,
            padding=True,
            truncation=True,
            max_length=384,
            return_tensors="pt",
        )
        enc = {k: v.to(device) for k, v in enc.items()}
        with torch.no_grad():
            logits = mdl(**enc).logits
            probs = torch.softmax(logits, dim=-1).cpu().tolist()

        id2label = {int(k): str(v).lower() for k, v in mdl.config.id2label.items()}
        for row in probs:
            labeled = {id2label[i]: float(row[i]) for i in range(len(row))}
            ent = round(labeled.get("entailment", 0.0), 3)
            con = round(labeled.get("contradiction", 0.0), 3)
            neu = round(labeled.get("neutral", 0.0), 3)
            results.append(
                {
                    "entailment": ent,
                    "contradiction": con,
                    "neutral": neu,
                    "model": model_id,
                }
            )
        return results
    except Exception as e:
        _ERRORS["nli"] = str(e)
        return [None] * len(premise_hypothesis_pairs)


def score_ai_image(img_rgb: Image.Image) -> tuple[Optional[float], Optional[str]]:
    """Run open-source ViT AI-image detector (umm-maybe/AI-image-detector) locally."""
    if not settings.enable_opensource_ml:
        return None, None
    bundle = _load_image_detector()
    if not bundle:
        return None, None

    import torch

    proc, mdl, device, model_id = bundle  # type: ignore[misc]
    try:
        inputs = proc(images=img_rgb, return_tensors="pt")
        inputs = {k: v.to(device) for k, v in inputs.items()}
        with torch.no_grad():
            logits = mdl(**inputs).logits
            probs = torch.softmax(logits, dim=-1)[0].cpu().tolist()
        id2label = {int(k): str(v).lower() for k, v in mdl.config.id2label.items()}
        ai_prob = 0.0
        for idx, p in enumerate(probs):
            lbl = id2label[idx]
            if any(k in lbl for k in ("artificial", "ai", "fake", "synthetic", "generated")):
                ai_prob = max(ai_prob, float(p))
        return round(ai_prob, 3), model_id
    except Exception as e:
        _ERRORS["image"] = str(e)
        return None, None


def score_ai_text(text: str) -> tuple[Optional[float], Optional[str]]:
    """Run open-source RoBERTa AI-text signal classifier locally."""
    if not settings.enable_opensource_ml or len(text.strip()) < 40:
        return None, None
    bundle = _load_text_detector()
    if not bundle:
        return None, None

    import torch

    tok, mdl, device, model_id = bundle  # type: ignore[misc]
    try:
        enc = tok(text[:1800], truncation=True, max_length=512, return_tensors="pt")
        enc = {k: v.to(device) for k, v in enc.items()}
        with torch.no_grad():
            logits = mdl(**enc).logits
            probs = torch.softmax(logits, dim=-1)[0].cpu().tolist()
        id2label = {int(k): str(v).lower() for k, v in mdl.config.id2label.items()}
        ai_prob = 0.0
        for idx, p in enumerate(probs):
            lbl = id2label[idx]
            if any(k in lbl for k in ("chatgpt", "ai", "fake", "machine", "synthetic", "label_1")):
                ai_prob = max(ai_prob, float(p))
        return round(ai_prob, 3), model_id
    except Exception as e:
        _ERRORS["text"] = str(e)
        return None, None
