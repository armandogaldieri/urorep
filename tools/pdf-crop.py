import sys, json, os, pypdfium2 as pdfium
from PIL import Image
pdf = pdfium.PdfDocument(sys.argv[1])
for j in json.load(open(sys.argv[2], encoding="utf-8-sig")):
    page = pdf[j["page"] - 1]
    W, H = page.get_size()
    boxes = j.get("boxes") or [o.get_bounds() for o in page.get_objects() if o.type == pdfium.raw.FPDF_PAGEOBJ_IMAGE]
    l = min(b[0] for b in boxes); bt = min(b[1] for b in boxes); r = max(b[2] for b in boxes); t = max(b[3] for b in boxes)
    if j.get("labels", True):
        tp = page.get_textpage()
        for i in range(tp.count_rects()):
            rl, rb, rr, rt = tp.get_rect(i)
            cy = (rb + rt) / 2
            if bt - 4 <= cy <= t + 4 and (rr - rl) < j.get("maxw", 170) and rl > j.get("minx", 0) and rr < j.get("maxx", W):
                l, bt, r, t = min(l, rl), min(bt, rb), max(r, rr), max(t, rt)
    l, bt, r, t = l - 4, bt - 4, r + 4, t + 4
    sc = 3
    img = page.render(scale=sc).to_pil().crop((int(l*sc), int((H-t)*sc), int(r*sc), int((H-bt)*sc)))
    if j.get("rotate"): img = img.rotate(j["rotate"], expand=True)
    if img.width > 1000: img = img.resize((1000, int(img.height * 1000 / img.width)), Image.LANCZOS)
    out = j["out"]; os.makedirs(os.path.dirname(out), exist_ok=True)
    img.convert("RGB").save(out, "WEBP", quality=72, method=6)
    print(out, img.size, os.path.getsize(out)//1024, "KB")
