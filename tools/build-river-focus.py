"""Build four local relief windows from the previously verified elevation and occurrence files.
Usage: python tools/build-river-focus.py <source folder>  (numpy and rasterio)
Positions of people, ferry sites, tracks and historical waterlines are NOT data in these windows.
"""
from pathlib import Path
import sys, json, base64, zlib, gzip, hashlib
import numpy as np
import rasterio
from rasterio.windows import Window

base=Path(__file__).resolve().parents[1]/'app'
raw=Path(sys.argv[1])
overview=json.loads((base/'chishui-data.js').read_text(encoding='utf8').split('window.ChishuiGrid=')[1].strip().rstrip(';'))
def checked(name):
    f=raw/name
    with f.open('rb') as read:
        if hashlib.file_digest(read,'sha256').hexdigest()!=overview['sources'][name]:
            raise ValueError('Input differs from the regional reference: '+name)
    return f
a=np.zeros((7201,7201),dtype='int16')
for j,lat in enumerate((28,27)):
    for i,lon in enumerate((105,106)):
        with gzip.open(checked('N%dE%d.hgt.gz'%(lat,lon))) as f:
            a[j*3600:j*3600+3601,i*3600:i*3600+3601]=np.frombuffer(f.read(),dtype='>i2').reshape((3601,3601))
tiles={}
n=601
with rasterio.open(checked('occurrence.tif')) as src:
    for place in ('土城','太平','茅台','二郎'):
        _,lon,lat,_=overview['loc'][place]
        x,y=round((lon-105)*3600)-n//2,round((29-lat)*3600)-n//2
        z=a[y:y+n,x:x+n]
        if z.shape!=(n,n) or z.min()<=0 or z.max()>6000:
            raise ValueError(place)
        west,north=105+x/3600,29-y/3600
        # Same threshold as the overview. Pool samples by assigning pixel centres to their nearest HGT point.
        rows=np.arange(n+1)
        xs=np.rint((west-100+(rows-.5)/3600)*4000).astype(int)
        ys=np.rint((30-north+(rows-.5)/3600)*4000).astype(int)
        mask=src.read(1,window=Window(xs[0],ys[0],int(xs[-1]-xs[0]),int(ys[-1]-ys[0])))
        mask[mask==255]=0
        mask=np.maximum.reduceat(np.maximum.reduceat(mask,ys[:-1]-ys[0],axis=0),xs[:-1]-xs[0],axis=1)>=50
        delta=np.diff(z,axis=1,prepend=np.zeros((n,1),dtype='<i2')).astype('<i2')
        buf=delta.tobytes()+np.packbits(mask,bitorder='little').tobytes()
        tiles[place]=dict(n=n,west=west,north=north,step=1/3600,sha=hashlib.sha256(buf).hexdigest(),data=base64.b64encode(zlib.compress(buf,9)).decode())
        print(place,z.min(),z.max(),int(mask.sum()),tiles[place]['sha'][:12])
dest=base/'river-windows.js'
dest.write_text('// Modern relief only. Mapzen / USGS. Source: EC JRC/Google. Centres from GeoNames CC BY 4.0.\nwindow.RiverWindows='+json.dumps(tiles,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf8')
