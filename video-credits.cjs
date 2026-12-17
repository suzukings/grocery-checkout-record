'use strict';
// Write public attribution only. Do not copy the input container's location,
// device, user, time or other private metadata into a published MP4.
const {execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const author='suzukings';
const repo='https://github.com/suzukings/grocery-checkout-record';
const rights='© 2026 '+author;
const videos={
  'cash-operation-hd.mp4':'Counting change and checking the receipt',
  'cash-demo.mp4':'Counting change and checking the receipt',
  'cash-tray.mp4':'Cash on the change tray',
  'cash-slot.mp4':'Banknote dispenser',
  'pov-checkout.mp4':'Shelf, checkout display, receipt and change',
  'shop-tour.mp4':'Supermarket walkthrough'
};
function tags(file){
  const title='Shopping Record | '+(videos[path.basename(file)] || 'Counting change and checking the receipt');
  const description='Checkout simulation with AI-assisted visuals. Created by '+author+'.';
  return {title,artist:author,author,creator:author,copyright:rights,url:repo,description,
    comment:'Created by '+author+' | '+repo,
    'com.apple.quicktime.title':title,'com.apple.quicktime.author':author,
    'com.apple.quicktime.artist':author,'com.apple.quicktime.copyright':rights,
    'com.apple.quicktime.description':description};
}
const run=(program,argv)=>execFileSync(program,['-v','error',...argv],{encoding:'utf8'}).trim();
const probe=file=>JSON.parse(run('ffprobe',['-show_format','-show_streams','-of','json',file]));
const hash=file=>run('ffmpeg',['-i',file,'-map','0:v:0','-c:v','copy','-f','hash','-hash','sha256','-']);
function verify(file,expected=tags(file)){
  const {format,streams}=probe(file);
  assert.equal(streams.length,1);
  assert.equal(streams[0].codec_type,'video');
  const actual=format.tags || {};
  for(const [key,value] of Object.entries(expected)) assert.equal(actual[key],value,key);
  const system=['major_brand','minor_version','compatible_brands','encoder'];
  for(const key of Object.keys(actual)) assert.ok(system.includes(key)||Object.hasOwn(expected,key),key);
  const streamKeys=['language','handler_name','vendor_id','encoder'];
  for (const key of Object.keys(streams[0].tags||{})) assert.ok(streamKeys.includes(key),key);
  return hash(file);
}
function stamp(file){
  file=path.resolve(file);
  const before=probe(file);
  assert.ok(before.streams.length===1&&before.streams[0].codec_type==='video',
    'Only the single-video silent demo clips are supported');
  const dir=fs.mkdtempSync(path.join(path.dirname(file),'.credit-'));
  const out=path.join(dir,'clip.mp4');
  try {
    const metadata=tags(file);
    run('ffmpeg',['-nostdin','-i',file,'-map','0:v:0','-c:v','copy','-map_metadata','-1',
      '-map_metadata:s:v','-1','-map_chapters','-1',
      ...Object.entries(metadata).flatMap(([k,v])=>['-metadata',k+'='+v]),
      '-movflags','+faststart+use_metadata_tags',out]);
    assert.equal(verify(out,metadata),hash(file),'Video payload changed');
    assert.equal(probe(out).streams[0].nb_frames,before.streams[0].nb_frames);
    fs.renameSync(out,file);
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
}
if(require.main===module){
  const args=process.argv.slice(2);
  const check=args[0]==='--check';
  if(check)args.shift();
  const files=args.length?args:Object.keys(videos).map(n=>path.resolve(__dirname,n)).filter(f=>fs.existsSync(f));
  for(const file of files){
    if(!check)stamp(file);
    console.log(path.basename(file),author,verify(file));
  }
}
module.exports={stamp,verify,tags};
