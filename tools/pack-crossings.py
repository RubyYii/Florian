"""Pack only the public reference fixture. Input paths are never serialized.
Usage: python tools/pack-crossings.py <Chrome test exports> <rendered segments> <new zip>
Requires opentimelineio, rasterio, numpy and ffmpeg on PATH (or set FFMPEG).
"""
import base64, hashlib, json, os, re, subprocess, sys, zipfile, zlib
from pathlib import Path
import numpy as np
import opentimelineio as otio
import rasterio as rio
from rasterio.io import MemoryFile

root=Path(__file__).resolve().parents[1]
data,clips,output=map(Path,sys.argv[1:4])
ff=os.environ.get('FFMPEG','ffmpeg')
story=json.loads((data/'story.json').read_text(encoding='utf8'))
points=json.loads((data/'chishui-sites.geojson').read_text(encoding='utf8'))
srt=(data/'四渡赤水_分段示意.srt').read_text(encoding='utf-8-sig')
assert [c['text'] for c in story['cards']]==['一渡 · 1 月 29 日','二渡 · 2 月 18 至 21 日','三渡 · 3 月 16 至 17 日','四渡 · 3 月 21 至 22 日']
assert not story['routes'] and len(points['features'])==7
assert all(r['geometry']['type']=='Point' for r in points['features'])
assert srt.count(' --> ')==8 and '00:00:40,000' in srt
for j,block in enumerate(srt.strip().split('\n\n')):
    n,times,caption=block.splitlines()
    card=story['cards'][j//2]
    assert n==str(j+1) and times==f'00:00:{5*j:02d},000 --> 00:00:{5*j+5:02d},000'
    assert card['t0']==(j//2)*10 and card['t1']==(j//2+1)*10
    if j%2:
        assert caption.startswith(card['sub'].split('　')[0])
    else:
        assert card['text'].split(' · ')[1] in caption
timeline=otio.schema.Timeline(name='四渡赤水 · 年表版')
track=otio.schema.Track(name='四段画面',kind=otio.schema.TrackKind.Video)
timeline.tracks.append(track)
def time(n):
    return otio.opentime.RationalTime(n,24)
def span(n,d):
    return otio.opentime.TimeRange(time(n),time(d))
timeline.global_start_time=time(0)
media={}
for i,c in enumerate(story['cards']):
    name=f'chapter-{i+1:02d}.mp4'
    meta=subprocess.run([ff,'-nostdin','-hide_banner','-i',str(clips/name)],stderr=subprocess.PIPE)
    assert all(t in meta.stderr for t in (b'1280x720',b'24 fps',b'Duration: 00:00:10.00'))
    # Decode every frame. A partial or truncated clip cannot be included.
    result=subprocess.run([ff,'-nostdin','-v','error','-xerror','-i',str(clips/name),'-progress','pipe:1','-f','null','-'],
                          check=True,stdout=subprocess.PIPE,text=True)
    assert re.findall(r'(?m)^frame=(\d+)',result.stdout)[-1]=='240'
    media[name]=(clips/name).read_bytes()
    ref=otio.schema.ExternalReference(target_url=name,available_range=span(0,240))
    item=otio.schema.Clip(name=c['text'],media_reference=ref,source_range=span(0,240))
    item.metadata['florian']={'source':c['source'],'account':c['account'],'place':c['sub']}
    track.append(item)
    timeline.tracks.markers.append(otio.schema.Marker(name=c['text'],marked_range=span(i*240,1)))
def recover(body):
    item=otio.adapters.read_from_string(body,adapter_name='otio_json')
    assert item.duration()==time(960)
    assert [m.marked_range.start_time.value for m in item.tracks.markers]==[0,240,480,720]
    assert [c.media_reference.target_url for c in item.tracks[0]]==list(media)
    assert all(c.duration()==time(240) and c.duration().rate==24 for c in item.tracks[0])
raw=otio.adapters.write_to_string(timeline,adapter_name='otio_json')
recover(raw)
items={**media,'film.otio':raw.encode(),'film.srt':srt.encode('utf-8-sig'),'story.json':(data/'story.json').read_bytes(),
       'chishui-sites.geojson':(data/'chishui-sites.geojson').read_bytes()}
d=json.loads((root/'app/chishui-data.js').read_text(encoding='utf8').split('window.ChishuiGrid=')[1].strip().rstrip(';'))
buf=zlib.decompress(base64.b64decode(d['data']))
assert hashlib.sha256(buf).hexdigest()==d['sha']
w,h=d['w'],d['h']
original=np.frombuffer(buf,dtype='<i2',count=w*h).reshape(h,w).cumsum(axis=1)
water=np.unpackbits(np.frombuffer(buf[2*w*h:],dtype=np.uint8),bitorder='little')[:w*h].reshape(h,w)
for name,expect,dtype,nodata,credit in [('chishui-dem',original,'int16',-9999,'Mapzen / USGS. Modern elevations in metres, aggregated.'),
        ('chishui-water',water,'uint8',255,'Source: EC JRC/Google. 1984-2021. Flag 1 indicates at least one associated sample with occurrence >= 50%. Zero includes no data.')]:
    with rio.open(data/(name+'.asc')) as r:
        assert (r.height,r.width)==(865,1081) and r.driver=='AAIGrid'
        assert np.allclose(r.xy(0,0),(d['west'],d['north']),atol=1e-10,rtol=0)
        assert np.allclose(r.xy(h-1,w-1),(106.9125,27.525),atol=1e-10,rtol=0)
        assert np.array_equal(expect,r.read(1))
        with MemoryFile() as mem:
            with mem.open(driver='GTiff',height=h,width=w,count=1,dtype=dtype,crs='EPSG:4326',transform=r.transform,nodata=nodata,compress='deflate') as g:
                g.write(expect.astype(dtype),1)
                g.update_tags(TIFFTAG_IMAGEDESCRIPTION=credit)
            items[name+'.tif']=mem.read()
    with MemoryFile(items[name+'.tif']) as mem,mem.open() as t:
        assert t.crs.to_epsg()==4326 and np.array_equal(t.read(1),expect)
# Hand off the actual local background grids too. Never encode display positions as GIS.
tiles=json.loads((root/'app/river-windows.js').read_text(encoding='utf8').split('window.RiverWindows=')[1].strip().rstrip(';'))
for i,key in enumerate(('土城','太平','茅台','二郎')):
    tile=tiles[key]
    raw_tile=zlib.decompress(base64.b64decode(tile['data']))
    assert hashlib.sha256(raw_tile).hexdigest()==tile['sha']
    n=tile['n']
    ht=np.frombuffer(raw_tile,dtype='<i2',count=n*n).reshape(n,n).cumsum(axis=1).astype('<i2')
    wt=np.unpackbits(np.frombuffer(raw_tile[2*n*n:],dtype=np.uint8),bitorder='little')[:n*n].reshape(n,n)
    step=tile['step']
    transform=rio.transform.from_origin(tile['west']-step/2,tile['north']+step/2,step,step)
    filename=f'area-{i+1:02d}.tif'
    with MemoryFile() as mem:
        with mem.open(driver='GTiff',height=n,width=n,count=2,dtype='int16',crs='EPSG:4326',transform=transform,compress='deflate') as g:
            g.write(ht,1);g.write(wt.astype('int16'),2)
            g.set_band_description(1,'Modern elevation, metres. Mapzen / USGS')
            g.set_band_description(2,'Source: EC JRC/Google. 1984-2021, occurrence >= 50%. 0 includes no data.')
            g.update_tags(TIFFTAG_IMAGEDESCRIPTION='Modern regional reference only. GeoNames CC BY 4.0. No historical fix or movement data.')
        items[filename]=mem.read()
    with MemoryFile(items[filename]) as mem,mem.open() as t:
        assert t.count==2 and t.crs.to_epsg()==4326
        assert np.array_equal(t.read(1),ht) and np.array_equal(t.read(2),wt)
        assert np.allclose(t.xy(0,0),(tile['west'],tile['north']),atol=1e-10,rtol=0)
manual=(root/'手册/战史动画工具对照.md').read_text(encoding='utf8')
credits=(root/'THIRD_PARTY.md').read_text(encoding='utf8').split('## 四渡赤水的底图与镜头')[1]
items['读我.txt']=('''四渡赤水　三维跟拍、剪辑与地图素材　年表日期版

先全部解压，四段视频与 film.otio 保持在同一目录。
用支持 OpenTimelineIO 的软件导入 film.otio，或直接按 01、02、03、04 顺序排列四个 MP4。
另导入 film.srt。视频下方预留了字幕区。四段合计 40 秒，无配音，1280 × 720，每秒 24 帧。
如果重排视频，字幕需要跟着调整。三维地表和队伍已合成为一幅画面。\n四个 area 文件是局部现代底图，依次取土城、太平、茅台和二郎附近。波段 1 是高程，波段 2 是水面标记。
浏览器交互版每段 15 秒，剪辑包每段 10 秒，不要套用网页的播放秒数。

在 QGIS 中依次打开 chishui-dem.tif、chishui-water.tif 和 chishui-sites.geojson。
高程单位为米。水面把 0 设为透明、1 为蓝色。地名选 modern 标注，按 chapter 筛选 1 至 4。
点是聚落参照，重复地点分阶段记录。story.json 供 MapStage 读取，地图样式和底图需另配。
队伍仅作方向示意，镜头独立切换。保留原有标注与数据署名，切勿据此统计人数或当年渡河位置。
日期和地点据《中国共产党大事记》1935 年 1 月 19 日条
https://cpc.people.com.cn/GB/64162/64164/4415983.html
方向参考国家体育总局网站《四渡赤水：中外战争史上的奇观》
https://www.sport.gov.cn/n4/n264/n15337/c28471792/content.html
地名点的参照依据与局限见 GeoJSON 内的 note、source 与 place_evidence。
图层与剪辑帮助 https://rubyyii.github.io/Florian/使用帮助.html#river-export

''' + manual + '\n\n## 四渡赤水的底图与镜头'+credits).encode('utf-8-sig')
with zipfile.ZipFile(output,'x',zipfile.ZIP_DEFLATED,compresslevel=6) as archive:
    for k,v in items.items():
        assert not any(t in v for t in (b'Users\\',b'Users/',b'file://',str(root).encode()))
        archive.writestr(k,v)
with zipfile.ZipFile(output) as archive:
    assert not archive.testzip()
    recover(archive.read('film.otio').decode())
    print('OK',archive.namelist(),output.stat().st_size)
