"""Shrinks the website's bundled pictures inside the package (public/cdn) without changing names, formats or look.
cPanel hosts often cannot resize pictures on the fly, so oversized brand logos and photos would otherwise be sent
to every phone at full size. A file is only replaced when the new copy is clearly smaller."""
import io, os, sys
from PIL import Image

root = sys.argv[1]
saved = 0; changed = 0
for dirpath, _, files in os.walk(root):
    for name in files:
        ext = name.lower().rsplit('.', 1)[-1]
        if ext not in ('png', 'jpg', 'jpeg', 'webp'): continue
        path = os.path.join(dirpath, name)
        before = os.path.getsize(path)
        if before < 30_000: continue
        try:
            im = Image.open(path)
            if getattr(im, 'is_animated', False): continue
            im.load()
            limit = 600 if name.startswith('brand-') else 2000
            if im.width > limit:
                im = im.resize((limit, max(1, round(im.height * limit / im.width))), Image.LANCZOS)
            buf = io.BytesIO()
            if ext == 'png':
                rgba = im.convert('RGBA')
                rgba.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG).save(buf, 'PNG', optimize=True)
            elif ext in ('jpg', 'jpeg'):
                im.convert('RGB').save(buf, 'JPEG', quality=80, optimize=True, progressive=True)
            else:
                im.save(buf, 'WEBP', quality=80, method=6)
            data = buf.getvalue()
            if len(data) < before * 0.9:
                with open(path, 'wb') as f: f.write(data)
                saved += before - len(data); changed += 1
        except Exception as e:
            print(f'[optimize] skipped {name}: {e}')
print(f'[optimize] {changed} pictures made smaller, {saved // 1024} KB saved')
