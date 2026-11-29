from PIL import Image
from collections import deque

src = Image.open('public/assets/art/king-src.jpg').convert('RGB')
w, h = src.size
px = src.load()

# sample the background colour from the corners
corners = [px[2, 2], px[w - 3, 2], px[2, h - 3], px[w - 3, h - 3]]
base = tuple(sum(c[i] for c in corners) // 4 for i in range(3))
print('bg', base)

def is_bg(c):
    # magenta-ish: red and blue high, green low
    return c[1] < 110 and c[0] > 150 and c[2] > 150 and abs(c[0] - c[2]) < 90

seen = bytearray(w * h)
mask = bytearray(w * h)  # 1 = background
q = deque()
for x in range(w):
    q.append((x, 0)); q.append((x, h - 1))
for y in range(h):
    q.append((0, y)); q.append((w - 1, y))

while q:
    x, y = q.popleft()
    if x < 0 or y < 0 or x >= w or y >= h:
        continue
    i = y * w + x
    if seen[i]:
        continue
    seen[i] = 1
    if not is_bg(px[x, y]):
        continue
    mask[i] = 1
    q.append((x + 1, y)); q.append((x - 1, y)); q.append((x, y + 1)); q.append((x, y - 1))

out = src.convert('RGBA')
op = out.load()
for y in range(h):
    for x in range(w):
        i = y * w + x
        if mask[i]:
            op[x, y] = (0, 0, 0, 0)

# soft edge: one pass of feathering on pixels next to removed ones
import copy
alpha = bytearray(out.getchannel('A').tobytes())
new = bytearray(alpha)
for y in range(1, h - 1):
    for x in range(1, w - 1):
        i = y * w + x
        if not mask[i] and (mask[i - 1] or mask[i + 1] or mask[i - w] or mask[i + w]):
            new[i] = 150
out.putalpha(Image.frombytes('L', (w, h), bytes(new)))

bbox = out.getbbox()
out = out.crop(bbox)
out.thumbnail((700, 1000), Image.LANCZOS)
out.save('public/assets/art/king.png', optimize=True)
print('saved', out.size)
