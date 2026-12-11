"""One-off asset pipeline: crops/resizes original clinic photos into responsive WebP.

Usage: python3 scripts/process-images.py <raw_dir> <out_dir>
Outputs <name>-<width>.webp for each width (never upscales).
"""
import sys, os, json
from PIL import Image, ImageOps

RAW, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)

# name: (source, crop box or None, widths)
JOBS = {
    # Clinic / interior
    "clinic-cabinet":   ("dsc_5717-scaled.jpg", None, [640, 1024, 1600]),
    "clinic-scanner":   ("dsc_6061-scaled.jpg", None, [640, 1024, 1600]),
    "clinic-ct":        ("dsc_5434-scaled.jpg", None, [640, 1024, 1600]),
    "clinic-reception": ("dsc_5362-scaled.jpg", None, [640, 1024, 1600]),
    "clinic-entrance":  ("dsc_5187-scaled.jpg", None, [640, 1024, 1600]),
    "clinic-team":      ("img_4326-scaled.jpg", None, [640, 1024, 1600]),
    # Doctors (4:5 portraits)
    "doctor-voloshchak":      ("DSC_5708-scaled.jpg", (120, 0, 974, 1067), [480, 854]),
    "doctor-voloshchak-wide": ("DSC_5708-scaled.jpg", None, [800, 1600]),
    "doctor-moskalyk":   ("DSC_5635-scaled.jpg", (0, 160, 1360, 1860), [480, 800]),
    "doctor-sytnyk":     ("DSC_5698-scaled.jpg", (120, 160, 1480, 1860), [480, 800]),
    "doctor-tykhon":     ("img_7530.jpg", (0, 40, 1000, 1290), [480, 800]),
    "doctor-yatsyk":     ("img_6236.jpg", (0, 0, 892, 1115), [480, 800]),
    "doctor-pushka":     ("img_6240.jpg", (147, 190, 734, 924), [480, 587]),
    # Services: hero + supporting image
    "svc-diagnostyka":      ("dsc_5434-scaled.jpg", None, [640, 1024, 1600]),
    "svc-diagnostyka-2":    ("77e68c5b795d67ae46aa960edc7d6f4c.jpg", None, [640]),
    "svc-diagnostyka-3":    ("dsc_6061-scaled.jpg", None, [640, 1024]),
    "svc-terapiya":         ("dsc_5776-scaled.jpg", None, [640, 1024, 1600]),
    "svc-terapiya-2":       ("dsc_5909-scaled.jpg", None, [640, 1024]),
    "svc-ortopediya":       ("dsc_5549-scaled.jpg", None, [640, 1024, 1600]),
    "svc-ortopediya-2":     ("dsc_5985-scaled.jpg", None, [640, 1024]),
    "svc-hirurgiya":        ("dsc_6200-scaled.jpg", None, [640, 1024, 1600]),
    "svc-hirurgiya-2":      ("dsc_5655-scaled.jpg", None, [640, 1024]),
    "svc-dytyacha":         ("dsc_5788-scaled.jpg", None, [640, 1024, 1600]),
    "svc-dytyacha-2":       ("dsc_5795-scaled.jpg", None, [640, 1024]),
    "svc-paradontologiya":  ("19513ace11b52f4392371b9d65494baa-1.png", (0, 200, 1472, 1381), [640, 1024, 1472]),
    "svc-paradontologiya-2":("8ffa30186edb2b49679fd571d9498834.jpg", None, [640]),
    "svc-endodontiya":      ("dsc_6159-scaled.jpg", None, [640, 1024, 1600]),
    "svc-endodontiya-2":    ("45a01e43d1f6eb5d86e0aca85302a3e7.jpg", None, [640]),
    "svc-implantacziya":    ("dsc_6236-scaled.jpg", None, [640, 1024, 1600]),
    "svc-implantacziya-2":  ("artificial-jaw-dentist-s-office_1157-19481.jpg", None, [640, 1024]),
    "svc-ortodontiya":      ("beautiful-girl-sitting-dentist-s-office_1157-21009.jpg", None, [640, 1024]),
    "svc-ortodontiya-2":    ("dentist-holding-dental-plastic-model-with-braces_273609-13103.jpg", None, [640, 1024]),
    # Cases (before / after), neutral file names
    "case-1-before": ("pyczko-lyudmyla-mykolayivna-02.jpg", None, [640, 1200]),
    "case-1-after":  ("pyczko-lyudmyla-mykolayivna-05.jpg", None, [640, 1200]),
    "case-2-before": ("chornij-dariya-02.jpg", None, [640, 1200]),
    "case-2-after":  ("chornij-dariya-03.jpg", None, [640, 1200]),
    "case-3-before": ("kryvenchuk-ivanna-stepanivna-08.jpg", None, [640, 1200]),
    "case-3-after":  ("kryvenchuk-ivanna-stepanivna-38.jpg", None, [640, 1200]),
}

meta = {}
for name, (src, crop, widths) in JOBS.items():
    im = Image.open(os.path.join(RAW, src))
    im = ImageOps.exif_transpose(im).convert("RGB")
    if crop:
        im = im.crop(crop)
    W, H = im.size
    meta[name] = {"w": W, "h": H, "widths": []}
    for w in widths:
        w = min(w, W)
        if w in meta[name]["widths"]:
            continue
        h = round(H * w / W)
        im.resize((w, h), Image.LANCZOS).save(
            os.path.join(OUT, f"{name}-{w}.webp"), "WEBP", quality=76, method=6)
        meta[name]["widths"].append(w)

json.dump(meta, open(os.path.join(OUT, "_meta.json"), "w"), indent=1)
print(json.dumps({k: v["widths"] for k, v in meta.items()}))
