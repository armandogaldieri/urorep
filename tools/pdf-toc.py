import sys, pypdf
for f in sys.argv[1:]:
    r = pypdf.PdfReader(f)
    print("==", f.split("\\")[-1], len(r.pages), "pagine")
    def walk(o, d=0):
        for x in o:
            if isinstance(x, list): 
                if d < 1: walk(x, d+1)
            else:
                try: print("  "*d + x.title, "->", r.get_destination_page_number(x)+1)
                except Exception: pass
    walk(r.outline)
