const net=require('node:net');
const tls=require('node:tls');
const fs=require('node:fs');
function probe(method,upgrade=false,host=new URL(process.env.QA_PREVIEW_ORIGIN).hostname){
  return new Promise(resolve=>{
    const socket=net.connect({host:'tlsproxy',port:8080});let secure;let connectHeader='';
    const finish=value=>{socket.destroy();if(secure)secure.destroy();resolve(value)};
    socket.setTimeout(5000,()=>finish(false));socket.on('error',()=>finish(false));
    socket.once('connect',()=>socket.write(`CONNECT ${host}:443 HTTP/1.1\r\nHost: ${host}:443\r\n\r\n`));
    const onData=chunk=>{
      connectHeader+=chunk.toString('ascii');
      if(!connectHeader.includes('\r\n\r\n'))return;
      socket.removeListener('data',onData);
      if(!/^HTTP\/1\.[01] 200\b/.test(connectHeader))return finish(false);
      secure=tls.connect({socket,servername:host,ca:fs.readFileSync('/tmp/qa-ca.pem')},()=>{
        secure.write(`${method} /__qa_guard_probe__ HTTP/1.1\r\nHost: ${host}\r\nConnection: close\r\n${upgrade?'Upgrade: websocket\r\n':''}Content-Length: 0\r\n\r\n`);
      });
      secure.on('error',()=>finish(false));let response='';
      secure.on('data',part=>{response+=part.toString('ascii');if(response.includes('\r\n\r\n'))finish(/^HTTP\/1\.[01] 403\b/.test(response)&&/\r\nx-qa-read-only: 1\r\n/i.test(response));if(response.length>8192)finish(false)});
      secure.on('end',()=>finish(false));
    };
    socket.on('data',onData);
  });
}
module.exports=async host=>{
  const results=await Promise.all([probe('POST',false,host),probe('PUT',false,host),
    probe('PATCH',false,host),probe('DELETE',false,host),probe('GET',true,host)]);
  return results.every(Boolean);
};
