importScripts('lame.min.js');
onmessage=e=>{const{id,buf}=e.data;
 try{const pcm=new Int16Array(buf),enc=new lamejs.Mp3Encoder(1,16000,32),out=[],step=1152;
  for(let i=0,k=0;i<pcm.length;i+=step,k++){const b=enc.encodeBuffer(pcm.subarray(i,i+step));if(b.length)out.push(b);if(k%1500===0)postMessage({id,p:i/pcm.length})}
  out.push(enc.flush());postMessage({id,blob:new Blob(out,{type:'audio/mpeg'})})}
 catch(err){postMessage({id,err:String(err)})}};
