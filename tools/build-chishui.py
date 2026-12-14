"""Build local numeric terrain data. Usage: python tools/build-chishui.py <source directory>
Requires numpy and Pillow (GeoTIFF tags only). Inputs, attribution and URLs in THIRD_PARTY.md.
No network, image generation or geocoding in this script.
"""
import base64, gzip, hashlib, json, math, sys, zipfile, zlib
from pathlib import Path
import numpy as np
from PIL import Image

root=Path(sys.argv[1])
west,north = 105.4125,28.725
W,H=1081,865
checks={}
def source(name):
    f=root/name
    checks[name]=hashlib.sha256(f.read_bytes()).hexdigest()
    return f

def read_dem():
    # HGT cell centres in WGS84, one arc second, shared border samples
    a=np.zeros((7201,7201),dtype='int16')
    for i,lat in enumerate([28,27]):
        for j,lon in enumerate([105,106]):
            f=source('N%dE%d.hgt.gz'%(lat,lon))
            tile=np.frombuffer(gzip.decompress(f.read_bytes()),dtype='>i2').reshape((3601,3601))
            x,y=j*3600,i*3600
            a[y:y+3601,x:x+3601]=tile
    x,y=round((west-105)*3600),round((29-north)*3600)
    cut=a[y-2:y+5*H-2,x-2:x+5*W-2]
    if cut.min()<-100 or cut.max()>6000:raise ValueError('Unexpected void in the selected relief')
    return cut.reshape(H,5,W,5).mean(axis=(1,3)).round().astype('<i2')

def lzw(stream):
    # TIFF early-change codes. Only decode the tiles intersecting the map.
    buf=bits=0
    width=9
    data=bytearray()
    for value in stream:
        bits+=8
        buf=(buf<<8)|value
        while bits>=width:
            bits-=width
            code=buf>>bits
            buf&=(1<<bits)-1
            if code==256:
                table=[bytes([i]) for i in range(256)]+[b'',b'']
                prev=b''
                width=9
                continue
            if code==257:return data
            if code>len(table):raise ValueError('Malformed TIFF tile')
            block=table[code] if code<len(table) else prev+prev[:1]
            data.extend(block)
            if prev:
                table.append(prev+block[:1])
                if len(table)==(1<<width)-1 and width<12:width+=1
            prev=block
    return data

def water():
    f=source('occurrence.tif')
    # Limits apply only to reading metadata from the documented JRC tile, not decoding the raster.
    old=Image.MAX_IMAGE_PIXELS
    try:
        Image.MAX_IMAGE_PIXELS=None
        with Image.open(f) as t:
            tags=t.tag_v2
            assert t.size==(40000,40000) and tags[259]==5 and tags[322]==tags[323]==256
            assert tags[33550][:2]==(0.00025,0.00025) and tags[33922][3:5]==(100.,30.)
            offsets,sizes=tags[324],tags[325]
    finally:Image.MAX_IMAGE_PIXELS=old
    # Compute maximum water occurrence within each sample's footprint, excluding no-data.
    def edges(origin,count):
        return np.rint((origin+(np.arange(count+1)-.5)/720)*4000).astype(int)
    xs,ys=edges(west-100,W),edges(30-north,H)
    x0,y0=xs[0]//256,ys[0]//256
    x1,y1=math.ceil(xs[-1]/256),math.ceil(ys[-1]/256)
    array=np.zeros(((y1-y0)*256,(x1-x0)*256),dtype=np.uint8)
    with f.open('rb') as src:
        for j in range(y0,y1):
            for i in range(x0,x1):
                idx=j*157+i
                src.seek(offsets[idx])
                t=np.frombuffer(lzw(src.read(sizes[idx])),dtype=np.uint8).reshape(256,256)
                x,y=(i-x0)*256,(j-y0)*256
                array[y:y+256,x:x+256]=t
    xs-=256*x0
    ys-=256*y0
    array[array==255]=0
    assert array.max()<=100
    out=np.maximum.reduceat(np.maximum.reduceat(array,ys,axis=0),xs,axis=1)[:-1,:-1]
    return out>=50

def names():
    wanted={1792435:'土城',1786089:'元厚',1793591:'太平',6912719:'二郎',1801143:'茅台',6912723:'九溪口'}
    records={}
    with zipfile.ZipFile(root/'CN.zip') as z:
        for row in z.open('CN.txt'):
            ident=int(row.split(b'\t',1)[0])
            if ident not in wanted:continue
            a=row.decode().split('\t')
            assert a[6]=='P' and wanted[ident] in a[3]
            records[wanted[ident]]=[ident,float(a[5]),float(a[4]),a[-1].strip()]
    assert len(records)==len(wanted)
    return records

z=read_dem()
flag=water()
print('elevations',z.min(),z.max(),'water pixels',flag.sum())
# north-west corner sample, fixed spacing, metre delta coding
delta=np.diff(z,axis=1,prepend=np.zeros((H,1),dtype='<i2')).astype('<i2')
packed=delta.tobytes()+np.packbits(flag,bitorder='little').tobytes()
meta=dict(w=W,h=H,west=west,north=north,step=1/720,loc=names(),sha=hashlib.sha256(packed).hexdigest(),
          sources=checks,data=base64.b64encode(zlib.compress(packed,9)).decode())
out=Path(__file__).resolve().parents[1]/'app'/'chishui-data.js'
out.write_text('// Mapzen Terrain Tiles / USGS, EC JRC/Google, GeoNames CC BY 4.0. See THIRD_PARTY.md\nwindow.ChishuiGrid='+json.dumps(meta,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf8')
print(out.stat().st_size,meta['loc'],meta['sha'])
