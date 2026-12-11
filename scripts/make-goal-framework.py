"""
The goal setting framework, one stage lit at a time.

Week 14 climbs the same diagram over four entries: the direction of travel,
then the destination, then the milestones, then the systems. The book prints
it whole on entry 96 and not at all on the four that teach it, so a member met
the finished picture only after being walked through it.

These are not crops. The diagram is vector on entry 96's page, so every piece
is redrawn here with a colour of its own: black for the stage the entry is
about, grey for the stages already covered, and a blur over the words of the
stages still to come, which says more is coming without giving away what.
Entry 96 keeps the untouched crop of the finished diagram.

Run: python3 scripts/make-goal-framework.py
"""
import io
import os
import re
import sys

import pymupdf
from PIL import Image, ImageChops, ImageFilter

PDF = (
    "/Users/henriballs/Henriballs Dropbox/Henri Team Folder/2025/08_LMNTARY/"
    "18_Journal/Export/PRINT/Digital/LP_Limitless_Journal_Combined_01.pdf"
)
OUT = os.path.expanduser("~/Downloads/limitless-platform/public/journal/visuals")
SCALE = 3
PAD = 8

BLACK = (0.0, 0.0, 0.0)
# A stage already covered. The 0.82 the page uses for its own leader lines,
# which is also the tone the reflective cycle greys its unlit stages to.
GREY = (0.82, 0.82, 0.82)
# The band behind the arrow is a 22pt stroke recorded as black and printed
# light grey, so replaying its stated colour lays a black bar across the
# diagram. Both tones are set here instead.
BAND = (0.9, 0.9, 0.9)
BAND_GREY = (0.95, 0.95, 0.95)

# How hard the words of a stage still to come are smeared, in output pixels.
BLUR = 4.5

# The diagram, in the order the page draws it. Indexes into the right hand
# half's paths; the counts are asserted below so a changed PDF fails loudly
# rather than quietly colouring the wrong thing.
GROUPS = {
    'person': [0, 1, 2],          # the figure at the foot of the stairs
    'band': [3, 4],               # the wide pale arrow and its head
    'travel_text': list(range(5, 22)),   # DIRECTION OF TRAVEL, set on the slant
    'travel_arrow': [22, 23],     # the thin arrow drawn along the band
    'dest_leader': [24],
    'dest_text': list(range(25, 36)),    # DESTINATION
    'dest_mark': [36],            # the star
    'miles_mark': [37, 38, 39, 40],      # the two crosses
    'miles_text': list(range(41, 51)),   # MILESTONES
    'miles_leader': [51],
    'sys_mark': [52, 53, 55, 56, 57, 58],  # the six gears
    'stair': [54],                # the staircase itself
    'sys_text': list(range(59, 66)),     # SYSTEMS
    'sys_leader': [66],
}

# What each entry lights up. Anything unlisted is drawn grey; 'blur' smears
# the words of a stage the member has not met yet.
VARIANTS = {
    92: {'black': ['band', 'travel_text', 'travel_arrow'],
         'blur': ['dest_text', 'miles_text', 'sys_text']},
    93: {'black': ['dest_leader', 'dest_text', 'dest_mark'],
         'blur': ['miles_text', 'sys_text']},
    94: {'black': ['miles_leader', 'miles_text', 'miles_mark'],
         'blur': ['sys_text']},
    95: {'black': ['sys_leader', 'sys_text', 'sys_mark'],
         'blur': []},
    # Week 16 asks when the milestones land and whether the systems are
    # getting you there, so those are the two lit. The destination and the
    # direction of travel stay grey: they are the context, not the question.
    108: {'black': ['miles_leader', 'miles_text', 'miles_mark',
                    'sys_leader', 'sys_text', 'sys_mark'],
          'blur': []},
}


def load():
    doc = pymupdf.open(PDF)
    page = next(p for p in doc if re.search(r"ENTRY 96 / 112", p.get_text()))
    W = page.rect.width
    paths = [p for p in page.get_drawings() if p['rect'].x1 > W / 2]
    return doc, page, paths


def replay(target, paths, colour, clip):
    """Redraw the given paths onto a blank page, in one colour."""
    dx, dy = clip.x0, clip.y0
    for p in paths:
        shape = target.new_shape()
        for item in p['items']:
            kind = item[0]
            if kind == 'l':
                shape.draw_line(item[1] - (dx, dy), item[2] - (dx, dy))
            elif kind == 'c':
                shape.draw_bezier(*[pt - (dx, dy) for pt in item[1:5]])
            elif kind == 're':
                r = item[1]
                shape.draw_rect(pymupdf.Rect(r.x0 - dx, r.y0 - dy, r.x1 - dx, r.y1 - dy))
            elif kind == 'qu':
                q = item[1]
                shape.draw_quad(pymupdf.Quad(*[pt - (dx, dy) for pt in
                                               (q.ul, q.ur, q.lr, q.ll)]))
            else:
                sys.exit(f"unhandled path item {kind!r}")
        shape.finish(
            color=colour if p.get('color') is not None else None,
            fill=colour if p.get('fill') is not None else None,
            width=p.get('width') or 0,
            closePath=bool(p.get('closePath')),
            even_odd=bool(p.get('even_odd')),
            lineCap=max(p['lineCap']) if p.get('lineCap') else 0,
            lineJoin=p.get('lineJoin') or 0,
        )
        shape.commit()


def render(paths, clip, plan):
    """
    One image. The blurred groups are drawn on a page of their own so the
    smear cannot bleed over anything sharp, then the two are combined by
    keeping whichever is darker, which is how ink behaves on white.
    """
    def page_for(selected):
        doc = pymupdf.open()
        pg = doc.new_page(width=clip.width, height=clip.height)
        for name, colour in selected:
            replay(pg, [paths[i] for i in GROUPS[name]], colour, clip)
        pix = pg.get_pixmap(matrix=pymupdf.Matrix(SCALE, SCALE), alpha=False)
        img = Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGB")
        doc.close()
        return img

    black, blur = set(plan['black']), set(plan['blur'])
    sharp, smeared = [], []
    for name in GROUPS:
        if name in blur:
            smeared.append((name, GREY))
            continue
        if name == 'band':
            sharp.append((name, BAND if name in black else BAND_GREY))
        else:
            sharp.append((name, BLACK if name in black else GREY))

    out = page_for(sharp)
    if smeared:
        out = ImageChops.darker(out, page_for(smeared).filter(ImageFilter.GaussianBlur(BLUR)))
    return out


def main():
    doc, page, paths = load()
    if len(paths) != 67:
        sys.exit(f"expected 67 paths on entry 96, found {len(paths)}")
    covered = sorted(i for g in GROUPS.values() for i in g)
    if covered != list(range(67)):
        sys.exit("the groups no longer cover every path exactly once")

    # The same frame the crop of entry 96 uses, so the five sit identically.
    rect = pymupdf.Rect(paths[0]['rect'])
    for p in paths:
        rect |= p['rect']
    clip = pymupdf.Rect(rect.x0 - PAD, rect.y0 - PAD, rect.x1 + PAD, rect.y1 + PAD)

    if len(sys.argv) > 1 and sys.argv[1] == '--roundtrip':
        img = render(paths, clip, {'black': list(GROUPS), 'blur': []})
        img.save("/tmp/roundtrip.png")
        print("round trip written to /tmp/roundtrip.png", img.size)
        return

    for n, plan in VARIANTS.items():
        img = render(paths, clip, plan)
        img.save(os.path.join(OUT, f"e{n:03d}.webp"), "WEBP", quality=88, method=5)
        print(f"e{n:03d}.webp  {img.size[0]}x{img.size[1]}  lit: {', '.join(plan['black'])}")
    doc.close()


if __name__ == "__main__":
    main()
