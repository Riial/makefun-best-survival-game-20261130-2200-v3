from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / 'art-raw'
OUT = ROOT / 'game' / 'assets'
OUT.mkdir(parents=True, exist_ok=True)

survivor = Image.open(RAW / 'media-generation-survivor-sheet-0-ac65d59f-1a73-428c-bf5d-f8208ba9cd9d.png').convert('RGB')
predators = Image.open(RAW / 'media-generation-predator-sheet-0-0c79a168-e35e-4543-853b-e1e9f7944fc3.png').convert('RGB')
night = Image.open(RAW / 'media-generation-arctic-night-0-63f7f9b4-4711-401c-9708-92bf5c54eb9e.png').convert('RGB')
day = Image.open(RAW / 'media-generation-arctic-day-0-eb792c38-f349-4b8b-84e7-bb5225f76e90.png').convert('RGB')

def box(img, x0, y0, x1, y1):
    w, h = img.size
    return (round(w*x0), round(h*y0), round(w*x1), round(h*y1))

def chroma(crop):
    arr = np.asarray(crop).astype(np.float32)
    r, g, b = arr[...,0], arr[...,1], arr[...,2]
    # Distance from saturated green; soft edge, then despill green-dominant fringe.
    green_excess = g - np.maximum(r, b)
    alpha = np.clip((120 - green_excess) / 85, 0, 1)
    alpha = np.where((g > 150) & (green_excess > 70), 0, alpha)
    # Keep warm flame colors even where the painted glow has greenish fringe.
    warm = (r > 130) & (g > 55) & (b < 130)
    alpha = np.where(warm, np.maximum(alpha, 0.92), alpha)
    out = np.dstack([arr, alpha*255]).astype(np.uint8)
    # Despill only semi-transparent edge pixels.
    edge = (alpha > 0.03) & (alpha < 0.98)
    out[...,1] = np.where(edge, np.minimum(out[...,1], np.maximum(out[...,0], out[...,2]) + 18), out[...,1])
    # Remove stray fragments from neighboring poses while preserving painted flames.
    try:
        from scipy import ndimage
        mask = alpha > 0.08
        labels, count = ndimage.label(mask)
        if count > 1:
            areas = ndimage.sum(mask, labels, range(1, count + 1))
            largest = int(np.argmax(areas)) + 1
            keep = np.zeros_like(mask)
            for idx, area in enumerate(areas, start=1):
                comp = labels == idx
                mean = arr[comp].mean(axis=0) if area else np.array([0,0,0])
                warm = mean[0] > 115 and mean[1] > 35 and mean[2] < 150
                if idx == largest or (warm and area >= areas[largest-1] * 0.006):
                    keep |= comp
            alpha = np.where(keep, alpha, 0)
            out[...,3] = (alpha*255).astype(np.uint8)
    except Exception:
        pass
    img = Image.fromarray(out, 'RGBA')
    bbox = img.getchannel('A').getbbox()
    if bbox:
        pad = 8
        bbox = (max(0,bbox[0]-pad), max(0,bbox[1]-pad), min(img.width,bbox[2]+pad), min(img.height,bbox[3]+pad))
        img = img.crop(bbox)
    return img

def save_sprite(source, coords, name, max_h=520):
    img = chroma(source.crop(box(source, *coords)))
    if img.height > max_h:
        img = img.resize((round(img.width*max_h/img.height), max_h), Image.LANCZOS)
    img.save(OUT / name, optimize=True)
    print(name, img.size)

# Survivor poses: exhausted idle, walk, gather, fire, spear, torch.
save_sprite(survivor, (.035,.025,.255,.565), 'survivor-idle.png')
save_sprite(survivor, (.345,.035,.615,.505), 'survivor-walk.png')
save_sprite(survivor, (.665,.065,.920,.410), 'survivor-gather.png')
save_sprite(survivor, (.035,.585,.325,.965), 'survivor-fire.png')
save_sprite(survivor, (.375,.525,.675,.985), 'survivor-spear.png')
save_sprite(survivor, (.705,.385,.940,.985), 'survivor-torch.png')

# Portrait: chroma-keyed survivor on a dark storm backdrop (no green screen).
portrait_src = chroma(survivor.crop(box(survivor, .105,.020,.245,.270)))
portrait = Image.new('RGB', (256,256), (10,24,38))
portrait_src.thumbnail((250,250), Image.LANCZOS)
portrait.paste(portrait_src, ((256-portrait_src.width)//2, 256-portrait_src.height), portrait_src)
portrait.save(OUT / 'survivor-portrait.jpg', quality=88, optimize=True)
print('survivor-portrait.jpg', portrait.size)

# Predators.
save_sprite(predators, (.005,.065,.335,.365), 'wolf-1.png', 360)
save_sprite(predators, (.325,.065,.655,.365), 'wolf-2.png', 360)
save_sprite(predators, (.650,.065,.995,.365), 'wolf-3.png', 360)
save_sprite(predators, (.105,.365,.855,.955), 'bear.png', 520)

# Full backgrounds.
for img, name in [(night,'bg-night.jpg'), (day,'bg-day.jpg')]:
    bg = img.resize((1280,720), Image.LANCZOS)
    bg.save(OUT / name, quality=84, optimize=True)
    print(name, bg.size)

def feathered_crop(source, coords, name, size):
    crop = source.crop(box(source, *coords)).resize(size, Image.LANCZOS).convert('RGBA')
    mask = Image.new('L', size, 0)
    d = ImageDraw.Draw(mask)
    d.ellipse((-size[0]*0.08, size[1]*0.04, size[0]*1.08, size[1]*1.02), fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(16))
    crop.putalpha(mask)
    crop.save(OUT / name, optimize=True)
    print(name, crop.size)

# Painterly props lifted from the generated scenes, feathered into the snow.
feathered_crop(night, (.115,.415,.415,.665), 'shelter.png', (520,300))
feathered_crop(night, (.285,.545,.405,.675), 'campfire.png', (300,220))
feathered_crop(day, (.505,.345,.865,.665), 'sled.png', (520,320))
feathered_crop(day, (.015,.435,.255,.705), 'berries.png', (360,260))
feathered_crop(day, (.115,.585,.455,.735), 'logs.png', (520,220))
feathered_crop(day, (.620,.485,.865,.665), 'crates.png', (420,260))
