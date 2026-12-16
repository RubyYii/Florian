"""Build the offline Somme ground-height grid from IGN BD ALTI 25 m ASC tiles.

Run python tools/build-somme-relief.py SOURCE_DIR (numpy, scipy).
Put the extracted ASC files under 80/, 62/, 02/, 59/ in SOURCE_DIR.
Archive IDs, licence and source APIs are documented in THIRD_PARTY.md.
Town coordinates are a dated snapshot. Do not silently re-geocode them.
"""
import base64
import json
import sys
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

ROOT = Path(__file__).resolve().parents[1]
# R44 label | commune | INSEE | longitude | latitude. API Découpage administratif,
# field mairie, 2026-12-16. Neither the mairie nor a printed town is a survey mark.
TOWNS = """戈梅库尔|Gommecourt|62375|2.644|50.14
埃比泰讷|Hébuterne|62422|2.6363|50.1253
博蒙阿梅尔|Beaumont-Hamel|80069|2.6564|50.0839
博库尔|Beaucourt-sur-l'Ancre|80065|2.686|50.0802
格朗库尔|Grandcourt|80384|2.7088|50.0809
皮斯|Pys|80648|2.7555|50.0879
瓦朗库尔|Warlencourt-Eaucourt|62876|2.7912|50.0822
巴波姆|Bapaume|62080|2.8496|50.104
蒂耶普瓦勒|Thiepval|80753|2.6895|50.0544
库尔斯莱特|Courcelette|80216|2.7444|50.0579
波济耶尔|Pozières|80640|2.7253|50.0404
阿尔贝|Albert|80016|2.6518|50.0012
弗里库尔|Fricourt|80366|2.7167|49.9989
蒙托邦|Montauban-de-Picardie|80560|2.7783|50.0064
孔塔尔迈松|Contalmaison|80206|2.7292|50.0228
隆格瓦勒|Longueval|80490|2.8041|50.0265
吉耶蒙|Guillemont|80401|2.8254|50.0137
金希|Ginchy|80378|2.8311|50.0237
马丁皮什|Martinpuich|62561|2.7651|50.0496
勒萨尔|Le Sars|62777|2.7812|50.0704
弗莱尔|Flers|80314|2.8213|50.0483
格德库尔|Gueudecourt|80397|2.8415|50.0592
勒特朗斯卢瓦|Le Transloy|62829|2.8896|50.0581
莱伯夫|Lesbœufs|80472|2.8637|50.0417
莫瓦勒|Morval|62593|2.8726|50.0303
孔布勒|Combles|80204|2.8646|50.0097
莫尔帕|Maurepas|80521|2.8469|49.9904
马里库尔|Maricourt|80513|2.7873|49.9805
屈尔吕|Curlu|80231|2.8162|49.9651
布雷|Bray-sur-Somme|80136|2.7177|49.9393
佩龙|Péronne|80620|2.9356|49.93
弗洛库尔|Flaucourt|80313|2.8643|49.9139
巴勒|Barleux|80054|2.8915|49.8961
弗里兹|Frise|80367|2.8183|49.9421
费村|Fay|80304|2.8082|49.8855
莫库尔|Maucourt|80520|2.7542|49.7934
方丹莱卡皮|Fontaine-lès-Cappy|80325|2.7799|49.8977
埃尔贝库尔|Herbécourt|80430|2.8417|49.9219
阿瑟维莱|Assevillers|80033|2.8351|49.8973
贝卢瓦|Belloy-en-Santerre|80080|2.8559|49.8825
阿尔德库尔|Hardecourt-aux-Bois|80418|2.818|49.9906
比亚什|Biaches|80102|2.907|49.924
利翁|Lihons|80481|2.7669|49.8236
绍讷|Chaulnes|80186|2.7988|49.8187
维莱卡博内勒|Villers-Carbonnel|80801|2.8956|49.8748
希伊|Chilly|80191|2.7659|49.7944
克莱里|Cléry-sur-Somme|80199|2.8845|49.9566
苏瓦耶库尔|Soyécourt|80741|2.792|49.864
韦尔芒多维莱|Vermandovillers|80789|2.7844|49.8504
布沙韦讷|Bouchavesnes-Bergen|80115|2.92|49.9833
朗库尔|Rancourt|80664|2.9065|50.0046
萨伊|Sailly-Saillisel|80695|2.9154|50.0282
弗雷讷|Fresnes-Mazancourt|80353|2.8642|49.8518
贝尔尼|Berny-en-Santerre|80090|2.8507|49.8659
穆瓦兰|Moislains|80552|2.9645|49.988"""


def lambert93(coords):
    """IGN Lambert-93, GRS80. At this scale WGS84 and RGF93 are equivalent."""
    lon, lat = np.radians(np.array(coords).T)
    n = .725607765053267
    e = .0818191910428158
    radius = 11754255.426096 * np.exp(-n * (np.arctanh(np.sin(lat)) - e * np.arctanh(e * np.sin(lat))))
    theta = n * (lon - np.radians(3))
    return np.column_stack([700000 + radius * np.sin(theta), 12655612.049876 - radius * np.cos(theta)])


def register():
    text = (ROOT / '示例/索姆河1916/data.js').read_text('utf8')
    pts = json.loads(text[text.index('{'):text.rindex('}')+1])['pts']
    pairs = [row.split('|') for row in TOWNS.splitlines()]
    source = np.array([pts[k] + [1] for k, *_ in pairs])
    target = lambert93([[float(x), float(y)] for *_, x, y in pairs])
    initial = np.linalg.lstsq(source, target, rcond=None)[0]
    keep = np.linalg.norm(source @ initial - target, axis=1) <= 1000
    excluded = [p[0] for p, ok in zip(pairs, keep) if not ok]
    if excluded != ['莫库尔', '方丹莱卡皮']:
        raise ValueError('Recheck the R44 points and town matches before updating')
    a, b = source[keep], target[keep]
    matrix = np.linalg.lstsq(a, b, rcond=None)[0]
    # Leave-one-out residuals after screening, not an independent accuracy estimate.
    leverage = (np.linalg.pinv(a).T * a).sum(axis=1)
    err = np.linalg.norm(a @ matrix - b, axis=1) / (1 - leverage)
    meta = dict(used=len(a), excluded=excluded, rms=round(np.sqrt(np.mean(err ** 2))), maximum=round(err.max()))
    print(meta, matrix)
    return matrix, meta


def read_grid(folder):
    # 5 x 5 samples per block. ASC coordinates describe cell corners.
    merged = np.full((600, 1400), np.nan, dtype=np.float32)
    for dep in ['80', '62', '02', '59']:
        tiles = sorted((folder / dep).rglob('BDALTIV2_25M_FXX_*_MNT_LAMB93_IGN69.asc'))
        if not tiles:
            raise ValueError(f'Missing department {dep}')
        for tile in tiles:
            with tile.open('r', encoding='ascii') as f:
                h = {k.lower(): float(v) for k, v in (next(f).split() for _ in range(6))}
                if h['cellsize'] != 25 or h['ncols'] != 1000 or h['nrows'] != 1000:
                    raise ValueError(tile)
                x = round((h['xllcorner'] + 12.5 - 600000) / 125)
                y = round((7025000 - h['yllcorner'] - 24987.5) / 125)
                if x < 0 or x >= 1400 or y < 0 or y >= 600:
                    continue
                z = np.loadtxt(f, dtype=np.float32)
            z[z == h['nodata_value']] = np.nan
            block = z.reshape(200, 5, 200, 5).mean(axis=(1, 3))
            view = merged[y:y+200, x:x+200]
            np.copyto(view, block, where=np.isnan(view))
    # Suppress sub-map detail, keeping missing areas transparent.
    return gaussian_filter(merged, sigma=.82, truncate=3)


def build(folder):
    matrix, meta = register()
    terrain = read_grid(folder)
    left, top, step = -1650, -350, 4
    y, x = np.mgrid[top:1591:step, left:2751:step]
    east, north = (np.stack((x, y, np.ones_like(x)), axis=-1) @ matrix).transpose(2, 0, 1)
    heights = map_coordinates(terrain, [(7024950-north)/125, (east-600050)/125],
                              order=1, cval=np.nan)
    valid = np.isfinite(heights)
    core = (x >= 0) & (x <= 1100) & (y >= 0) & (y <= 1300)
    if not valid[core].all() or np.nanmin(heights) < 0 or np.nanmax(heights) > 254:
        raise ValueError('Check elevation coverage and byte range')
    for subset in [heights[valid], heights[core]]:
        print(len(subset), np.percentile(subset, [0, 5, 25, 50, 75, 95, 100]))
    data = np.where(valid, np.rint(heights), 255).astype('uint8')
    meta.update(left=left, top=top, step=step, width=x.shape[1], height=x.shape[0],
                low=int(data[valid].min()), high=int(data[valid].max()), nodata=255)
    dest = ROOT / '示例/索姆河1916/elevation.js'
    encoded = base64.b64encode(data.tobytes()).decode('ascii')
    metadata = json.dumps(meta, ensure_ascii=False, separators=(',', ':'))
    with dest.open('w', encoding='utf8', newline='\n') as f:
        f.write('// IGN BD ALTI 2020-2021, Licence Ouverte 2.0. See THIRD_PARTY.md and tools/build-somme-relief.py\n')
        f.write('const SommeElevation = Object.freeze({ ...' + metadata + ',\n')
        f.write('  samples: "' + encoded + '"\n});\n')


if __name__ == '__main__':
    build(Path(sys.argv[1]))
