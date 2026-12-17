#!/usr/bin/env python3
"""Render the bilingual 28-second walkthrough with the same scenes as the camera app."""
from pathlib import Path
from functools import lru_cache
from subprocess import Popen, PIPE, run, check_output
from PIL import Image, ImageFont, ImageDraw
HERE = Path(__file__).resolve().parent
FPS = 10
W,H=768,432
SCENES = [
    (0,4,0,'スーパーで買い物','Shopping list','プレート  /  Plates','2 × ¥330','ヨーグルト  /  Yogurt','2 × ¥160','購入予定  /  Estimate','¥980'),
    (4,10,0,'値札と個数を確認','Read the shelf tag','本体  /  Before tax','¥300','税込  /  Tax included','¥330','お皿 2 枚  /  Two plates','¥660'),
    (10,15,1,'セルフレジで登録','Self-checkout','小計  /  Subtotal','¥980','値引き  /  Discount','− ¥50','支払合計  /  Total','¥930'),
    (15,20,2,'有人レジの例','Staffed checkout','明細  /  Line totals','¥660 + ¥320','値引き  /  Discount','− ¥50','支払合計  /  Total','¥930'),
    (20,24,3,'レシートを検算','Compare the printed total','小計  /  Subtotal','¥980','値引き  /  Discount','− ¥50','計算と印字  /  Match','¥930'),
    (24,28,4,'お釣りを数える','Count the change','預り  /  Cash','¥1,000','支払い  /  Total','− ¥930','50 + 10 + 10  /  Match','¥70')]
@lru_cache
def font(size,bold=False):
    family='Bold' if bold else 'Regular'
    return ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-'+family+'.ttc',size)
def produce():
    footage=check_output(['ffmpeg','-loglevel','error','-i',str(HERE/'pov-checkout.mp4'),'-vf',f'fps={FPS},scale=288:432:flags=lanczos','-pix_fmt','rgb24','-f','rawvideo','-'])
    dest=HERE/'shop-tour.mp4'
    cmd=['ffmpeg','-v','error','-y','-f','rawvideo','-s','768x432','-pix_fmt','rgb24','-framerate',str(FPS),'-i','-','-an','-c:v','libx264','-pix_fmt','yuv420p','-preset','slow','-crf','25','-movflags','+faststart','-g','50',str(dest)]
    with Popen(cmd,stdin=PIPE) as enc:
        for idx, (start,end,shot,jp,en,left,a,second,b,third,c) in enumerate(SCENES):
            for n in range((end-start)*FPS):
                # Each chapter uses the actual encoded shopping scene; text is a separate teaching panel.
                pos=shot*FPS*4+min(FPS*4-1,n)
                if idx==0:pos=FPS*3
                stride=288*432*3
                frame=Image.new('RGB',(W,H),'#f4f4ed')
                frame.paste(Image.frombytes('RGB',(288,432),footage[pos*stride:(pos+1)*stride]),(0,0))
                d=ImageDraw.Draw(frame)
                def text(x,y,z,s,bold=False,ink='#163b31',anchor='lm'):
                    d.text((x,y),z,fill=ink,font=font(s,bold),anchor=anchor)
                d.rectangle((288,0,768,63),fill='#123d33')
                text(319,30,'買い物レコード    /    SHOPPING RECORD',16,True,'#f4f4ed')
                text(736,30,f'0{idx+1} / 06',16,True,'#d9f490','rm')
                text(319,108,jp,30,True);text(320,148,en,19,False,'#466555')
                for j,(l,v) in enumerate([(left,a),(second,b),(third,c)]):
                    y=207+j*64
                    if j==2:
                        d.rounded_rectangle((307,y-30,749,y+31),9,fill='#d4eea4' if n>=FPS else '#e7eddf')
                    else:d.line((320,y+30,734,y+30),'#c4cfc9',1)
                    text(320,y,l,17,j==2)
                    text(735,y,v,28 if j==2 else 24,True,anchor='rm')
                text(319,396,'再現映像   /   PRACTICE',14,True,'#50675c')
                text(734,396,'suzukings',15,True,'#50675c','rm')
                d.rectangle((288,426,288+int((start+n/FPS)/28*480),432),'#2d795c')
                enc.stdin.write(frame.tobytes())
        enc.stdin.close()
        if enc.wait():raise SystemExit('video render failed')
    run(['node',str(HERE/'video-credits.cjs'),str(dest)],check=True)
if __name__=='__main__':produce()
