"""Уменьшенные копии постеров для карточек и крошечные размытые заставки.
Запуск: python tools/thumbs.py (нужен Pillow). Без него сайт тоже соберётся, но с тяжёлыми картинками."""
import base64, io, json, os
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

SRC, OUT = 'public/posters', '.cache/posters'
files = [os.path.join(d, f).replace(os.sep, '/') for d, _, fs in os.walk(SRC) for f in fs if f.endswith(('.webp', '.jpg', '.png'))]
os.makedirs(OUT + '/t', exist_ok=True)

def one(path):
    url = path[len('public'):]
    name = url[len('/posters/'):].replace('/', '-').rsplit('.', 1)[0] + '.webp'
    im = Image.open(path).convert('RGB')
    w, h = im.size
    t = im.copy(); t.thumbnail((480, 600)); t.save(f'{OUT}/t/{name}', quality=74, method=4)
    b = io.BytesIO(); im.resize((12, 15), Image.LANCZOS).save(b, 'webp', quality=40)
    return url, {'thumb': '/posters/t/' + name, 'blur': base64.b64encode(b.getvalue()).decode(), 'ratio': round(w / h, 2)}

with ThreadPoolExecutor(8) as pool:
    index = dict(pool.map(one, files))
json.dump(index, open(OUT + '/index.json', 'w'))
print(len(index), 'постеров,', round(sum(os.path.getsize(f'{OUT}/t/' + f) for f in os.listdir(OUT + '/t')) / 1e6, 1), 'МБ')
