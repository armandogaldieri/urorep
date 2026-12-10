import sys, pypdfium2 as pdfium
pdf = pdfium.PdfDocument(sys.argv[1]); a, b = int(sys.argv[2]), int(sys.argv[3])
out = open(sys.argv[4], "w", encoding="utf8")
for p in range(a, b + 1):
    page = pdf[p - 1]
    t = page.get_textpage().get_text_range()
    imgs = [o for o in page.get_objects() if o.type == pdfium.raw.FPDF_PAGEOBJ_IMAGE]
    boxes = [tuple(round(v) for v in o.get_bounds()) for o in imgs]
    out.write(f"\n===== PAGINA {p} | immagini: {boxes} | size {tuple(round(x) for x in page.get_size())}\n")
    out.write(t.replace("\r", ""))

