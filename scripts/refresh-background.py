"""Add one appropriately licensed Wikimedia Commons background per day."""
import datetime as dt
import hashlib
import html
import io
import json
import re
import sys
import urllib.parse as up
import urllib.request as ur
from pathlib import Path
from html.parser import HTMLParser
from PIL import Image, ImageOps

ROOT = Path(".")
CAP = 100
ASSETS = Path("assets/backgrounds")
INDEX = Path("index.html")
HISTORY = ASSETS / "daily-sources.json"
CREDITS = ASSETS / "credits.html"
API = "https://commons.wikimedia.org/w/api.php"
UA = "TritonPortalBackgrounds/1.0 (https://github.com/triton-stone-group/tritonstone)"
CATEGORIES = [
    ("Polished granite", "Polished granite"), ("Marble samples from Italy", "Marble sample"),
    ("Kitchen sinks", "Kitchen sink"), ("Ceramic tiles", "Ceramic tile"),
    ("Polished stone", "Polished stone"), ("Quartzite samples", "Quartzite sample"),
    ("Ceramic tiles from the United States", "Ceramic tile"),
    ("Marble samples from Greece", "Marble sample"),
    ("Marble samples from Portugal", "Marble sample"),
    ("Marble samples from India", "Marble sample"),
    ("Marble samples from Germany", "Marble sample"),
    ("Diamond saw blades", "Diamond saw blade"),
    ("Quartzite samples from the United States", "Quartzite sample"),
    ("Marble samples from the United States", "Marble sample"),
]
LIST = re.compile(r"(?ms)^const workspacePhotos = \[\n(.*?)^\];")
ENTRY = re.compile(r"""^\s*\[(['"])([a-z0-9-]+)\1,\s*(['"])(.*?)\3\],?\s*$""")
LICENSE = re.compile(r"^(CC BY(?:-SA)? (?:2\.0|2\.5|3\.0|4\.0)|CC0|Public domain)$", re.I)
SKIP = re.compile(r"diagram|map|logo|drawing|illustration|portrait|person|people|advert|poster|screenshot|collage|coin|stamp|toilet|urinal|graffiti|mural|signature|museum|historic|ancient", re.I)

class Plain(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
    def handle_data(self, data):
        self.parts.append(data)

def plain(s):
    p = Plain()
    p.feed(s or "")
    return " ".join(" ".join(p.parts).split())[:350]

def get(url, limit=12_000_000):
    if up.urlparse(url).scheme != "https" or up.urlparse(url).hostname not in {"commons.wikimedia.org", "upload.wikimedia.org"}:
        raise ValueError("Unexpected image host")
    with ur.urlopen(ur.Request(url, headers={"User-Agent": UA}), timeout=35) as response:
        if up.urlparse(response.geturl()).hostname not in {"commons.wikimedia.org", "upload.wikimedia.org"}:
            raise ValueError("Unexpected redirect")
        data = response.read(limit + 1)
        if len(data) > limit:
            raise ValueError("Response too large")
        return data

def candidates(category):
    q = {"action":"query", "format":"json", "formatversion":"2", "generator":"categorymembers",
         "gcmtitle":"Category:"+category, "gcmtype":"file", "gcmlimit":"50", "prop":"imageinfo",
         "iiprop":"url|size|mime|sha1|extmetadata", "iiurlwidth":"1200", "maxlag":"5"}
    for _ in range(4):
        result = json.loads(get(API + "?" + up.urlencode(q)))
        if "error" in result:
            raise RuntimeError(str(result["error"]))
        yield from result.get("query", {}).get("pages", [])
        if not result.get("continue"):
            return
        q.update(result["continue"])

def entries(source):
    m = LIST.search(source)
    if not m:
        raise ValueError("Cannot find existing background catalog")
    pairs = []
    for line in m.group(1).splitlines():
        if not line.strip():
            continue
        part = ENTRY.fullmatch(line)
        if not part:
            raise ValueError("Unexpected catalog entry: " + line)
        pairs.append((part[2], part[4]))
    if not pairs or len(set(p[0] for p in pairs)) != len(pairs):
        raise ValueError("Invalid existing catalog")
    return m, pairs

def ahash(im):
    pixels = list(im.convert("L").resize((8, 8), Image.Resampling.LANCZOS).getdata())
    avg = sum(pixels) / len(pixels)
    return sum((v >= avg) << n for n, v in enumerate(pixels))

def make_image(raw):
    with Image.open(io.BytesIO(raw)) as im:
        if im.format not in {"JPEG", "PNG", "WEBP"} or getattr(im, "is_animated", False):
            raise ValueError("Not a static photograph")
        im = ImageOps.exif_transpose(im).convert("RGB")
        w, h = im.size
        if w < 700 or h < 500 or not 0.75 <= w/h <= 2.6:
            raise ValueError("Unsuitable photo dimensions")
        im.thumbnail((1200, 850), Image.Resampling.LANCZOS)
        out = io.BytesIO()
        im.save(out, "WEBP", quality=72, method=6)
        return out.getvalue(), ahash(im)

def candidate(page, label, used, hashes):
    info = page.get("imageinfo", [{}])[0]
    title = page.get("title", "")
    if SKIP.search(title) or not title.lower().endswith((".jpg", ".jpeg", ".png")):
        return None
    if info.get("mime") not in {"image/jpeg", "image/png"}:
        return None
    md = info.get("extmetadata", {})
    val = lambda key: md.get(key, {}).get("value", "")
    lic = plain(val("LicenseShortName"))
    artist = plain(val("Artist"))
    licurl = val("LicenseUrl")
    url = info.get("descriptionurl", "")
    sha = info.get("sha1", "")
    if not LICENSE.fullmatch(lic) or val("Restrictions").strip() or not sha or sha in used:
        return None
    if not url.startswith("https://commons.wikimedia.org/wiki/File:"):
        return None
    if lic.lower().startswith("cc by") and (not artist or not licurl.startswith("https://creativecommons.org/licenses/")):
        return None
    try:
        data, fingerprint = make_image(get(info.get("thumburl", info.get("url", ""))))
    except (ValueError, OSError, Image.DecompressionBombError):
        return None
    if any((fingerprint ^ other).bit_count() <= 5 for other in hashes):
        return None
    slug = "commons-" + hashlib.sha256(sha.encode()).hexdigest()[:18]
    return {"slug":slug, "label":label, "title":title, "artist":artist or "See source",
            "license":lic, "license_url":licurl if licurl.startswith("https://creativecommons.org/") else "",
            "source":url, "source_sha":sha, "added":dt.date.today().isoformat()}, data

def render_credits(history):
    esc = lambda s: html.escape(str(s), quote=True)
    sections = []
    for r in history:
        link = '<a href="'+esc(r["source"])+'">'+esc(r["title"])+'</a>'
        lic = '<a href="'+esc(r["license_url"])+'">'+esc(r["license"])+'</a>' if r["license_url"] else esc(r["license"])
        sections.append('<li id="'+esc(r["slug"])+'"><strong>'+esc(r["label"])+'</strong> — '+link+'; '+esc(r["artist"])+'; '+lic+'. Resized and converted to WebP. '+esc(r["added"])+'</li>')
    return '<!doctype html><html lang="en"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Background image credits</title><body style="font:16px system-ui;max-width:760px;margin:2rem auto;padding:0 1rem"><h1>Triton portal background credits</h1><p>Illustrative images from Wikimedia Commons, not verified Triton inventory.</p><ul>'+''.join(sections)+'</ul></body></html>\n'

def change(source, selected, history, data):
    m, pairs = entries(source)
    slug = selected["slug"]
    if slug in {p[0] for p in pairs} or any(r["slug"] == slug for r in history):
        raise ValueError("Duplicate asset")
    if any(not (ASSETS / (p[0]+".webp")).is_file() for p in pairs):
        raise ValueError("Missing existing asset; refusing edits")
    pairs.append((slug, selected["label"]))
    retired = []
    while len(pairs) > CAP:
        pos = next((j for j,p in enumerate(pairs) if p[0].startswith("commons-") and p[0] != slug), None)
        if pos is None:
            raise ValueError("Original catalog at capacity; refusing to delete original art")
        retired.append(pairs.pop(pos)[0])
    new_list = "const workspacePhotos = [\n" + ",\n".join("  "+json.dumps(list(p), ensure_ascii=False) for p in pairs) + "\n];"
    updated = source[:m.start()] + new_list + source[m.end():]
    entries(updated)
    (ASSETS / (slug+".webp")).write_bytes(data)
    for old in retired:
        (ASSETS / (old+".webp")).unlink()
    INDEX.write_text(updated, encoding="utf-8")
    history.append(selected)
    HISTORY.write_text(json.dumps(history, ensure_ascii=False, indent=2)+"\n", encoding="utf-8")
    CREDITS.write_text(render_credits(history), encoding="utf-8")
    print("Added", slug, "active backgrounds:", len(pairs), "retired:", retired)

def main():
    source = INDEX.read_text(encoding="utf-8")
    _, pairs = entries(source)
    history = json.loads(HISTORY.read_text()) if HISTORY.exists() else []
    if any(not (ASSETS / (p[0]+".webp")).is_file() for p in pairs):
        raise RuntimeError("Existing catalog has missing assets")
    if any(r["added"] == dt.date.today().isoformat() for r in history):
        print("Already added an image today"); return
    used = {r["source_sha"] for r in history}
    hashes=[]
    for slug, _ in pairs:
        with Image.open(ASSETS/(slug+".webp")) as im:
            hashes.append(ahash(im))
    start = dt.date.today().toordinal() % len(CATEGORIES)
    count = 0
    for cat,label in CATEGORIES[start:]+CATEGORIES[:start]:
        result = None
        try:
            for page in candidates(cat):
                result = candidate(page,label,used,hashes)
                if result:
                    break
            count += 1
        except (OSError, ValueError, RuntimeError) as exc:
            print("Source unavailable:", cat, str(exc), file=sys.stderr)
            continue
        if result:
            selected,data=result
            change(source,selected,history,data)
            return
    raise RuntimeError(f"No valid unique licensed photo found ({count} categories checked); catalog unchanged")

if __name__ == "__main__":
    main()
