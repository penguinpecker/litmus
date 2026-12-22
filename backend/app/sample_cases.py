from __future__ import annotations

import io
import numpy as np
from PIL import Image, ImageDraw, PngImagePlugin

SAMPLE_CASES = [
    {
        "id": "mangled-health-forward",
        "label": "Mangled Health Forward",
        "category": "Viral WhatsApp / X Distortion",
        "input_type": "text",
        "text": (
            "SHOCKING BOMBSHELL!! A new 2024 Harvard study 100% proves that drinking lemon water with baking soda "
            "cures stage 4 cancer within 14 days and kills all tumor cells instantly. "
            "Mainstream media won't tell you this — share before they delete it!"
        ),
        "description": "Demonstrates how CounterProof separates sensational framing, catches exaggerated statistics, and grounds against PubMed/OpenAlex.",
    },
    {
        "id": "fabricated-retracted-slop",
        "label": "AI-Slop + Retracted & Fake DOIs",
        "category": "Hallucinated Citations & Retracted Science",
        "input_type": "text",
        "text": (
            "In today's fast-paced world, it is important to note that recent research underscores the importance of "
            "questioning routine pediatric immunizations. Specifically, the landmark Lancet paper (10.1016/S0140-6736(97)11096-0) "
            "confirmed that the MMR vaccine causes autism in children. Furthermore, a 2025 meta-analysis "
            "(10.9999/fake.hallucinated.2025.0042) proved a 94% risk increase across 12 million patients."
        ),
        "description": "Catches a REAL retracted paper in OpenAlex (Wakefield 1998), a FABRICATED DOI in Crossref, and AI boilerplate cues simultaneously.",
    },
    {
        "id": "verified-science",
        "label": "Verified Scientific Claim",
        "category": "Corroborated Primary Literature",
        "input_type": "text",
        "text": (
            "CRISPR-Cas9 is a genome editing technology adapted from a bacterial adaptive immune system that enables "
            "targeted DNA cleavage guided by RNA. The James Webb Space Telescope launched in December 2021 and observes "
            "the universe primarily in the infrared spectrum."
        ),
        "description": "Shows balanced calibration: confirms verifiable claims with real OpenAlex/Wikipedia provenance and passing numeric checks.",
    },
    {
        "id": "satire-news-url",
        "label": "Satire / Domain Forensics Audit",
        "category": "URL + RDAP + Wayback Check",
        "input_type": "url",
        "url": "https://www.theonion.com/",
        "text": "",
        "description": "Runs live RDAP registration age, DNS/SPF/DMARC, Wayback Machine archive checks, and satire publication classification.",
    },
]


def build_forensic_demo_image() -> tuple[bytes, str]:
    """Generate a real tampered/AI-tagged forensic PNG test image on the fly for 1-click ELA & metadata demo."""
    rng = np.random.default_rng(42)
    # Create a natural-looking gradient + texture base image saved once as low-quality JPEG (simulating authentic photo)
    h, w = 420, 640
    y = np.linspace(40, 175, h)[:, None]
    x = np.linspace(35, 195, w)[None, :]
    base = np.zeros((h, w, 3), dtype=np.uint8)
    base[:, :, 0] = np.clip(y + rng.normal(0, 6, (h, w)), 0, 255)
    base[:, :, 1] = np.clip((x + y) * 0.55 + rng.normal(0, 6, (h, w)), 0, 255)
    base[:, :, 2] = np.clip(220 - x * 0.5 + rng.normal(0, 6, (h, w)), 0, 255)

    base_img = Image.fromarray(base, mode="RGB")
    # Save at JPEG Q=55 to create baseline compression history
    buf_low = io.BytesIO()
    base_img.save(buf_low, format="JPEG", quality=55)
    buf_low.seek(0)
    reopened = Image.open(buf_low).convert("RGB")

    # Splice a fresh high-contrast synthetic headline card onto the compressed photo (creates unmistakable ELA hotspot!)
    draw = ImageDraw.Draw(reopened)
    draw.rectangle([70, 150, 570, 275], fill=(18, 24, 38), outline=(239, 68, 68), width=4)
    draw.rectangle([92, 175, 300, 198], fill=(220, 38, 38))
    draw.text((104, 180), "BREAKING VIRAL SCREENSHOT", fill=(255, 255, 255))
    draw.text((92, 214), "SPLICED COMPOSITE REGION (ELA TEST TARGET)", fill=(241, 245, 249))
    draw.text((92, 238), "Simulated forged quote overlay + Synthetic metadata", fill=(148, 163, 184))

    # Save as PNG with realistic Stable Diffusion / ComfyUI text chunk metadata
    pnginfo = PngImagePlugin.PngInfo()
    pnginfo.add_text("Software", "ComfyUI / Stable Diffusion XL Forensic Sample")
    pnginfo.add_text("parameters", "breaking news screenshot overlay, Steps: 28, Sampler: Euler a, CFG scale: 7.5")

    out = io.BytesIO()
    reopened.save(out, format="PNG", pnginfo=pnginfo)
    return out.getvalue(), "forensic_tamper_sample.png"
