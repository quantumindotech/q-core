const MASK=(1n<<64n)-1n;
const RC=[0x1n,0x8082n,0x800000000000808an,0x8000000080008000n,0x808bn,0x80000001n,0x8000000080008081n,0x8000000000008009n,0x8an,0x88n,0x80008009n,0x8000000an,0x8000808bn,0x800000000000008bn,0x8000000000008089n,0x8000000000008003n,0x8000000000008002n,0x8000000000000080n,0x800an,0x800000008000000an,0x8000000080008081n,0x8000000000008080n,0x80000001n,0x8000000080008008n];
const ROT=[[0,36,3,41,18],[1,44,10,45,2],[62,6,43,15,61],[28,55,25,21,56],[27,20,39,8,14]];
const rotl=(x,n)=>n===0?x:(((x<<BigInt(n))|(x>>BigInt(64-n)))&MASK);
function keccakF(a){for(let r=0;r<24;r++){const C=[],D=[];
for(let x=0;x<5;x++)C[x]=a[x][0]^a[x][1]^a[x][2]^a[x][3]^a[x][4];
for(let x=0;x<5;x++)D[x]=C[(x+4)%5]^rotl(C[(x+1)%5],1);
for(let x=0;x<5;x++)for(let y=0;y<5;y++)a[x][y]^=D[x];
const B=Array.from({length:5},()=>Array(5).fill(0n));
for(let x=0;x<5;x++)for(let y=0;y<5;y++)B[y][(2*x+3*y)%5]=rotl(a[x][y],ROT[x][y]);
for(let x=0;x<5;x++)for(let y=0;y<5;y++)a[x][y]=(B[x][y]^((~B[(x+1)%5][y])&B[(x+2)%5][y]))&MASK;
a[0][0]^=RC[r];}}
function keccak256(buf){const rate=136,a=Array.from({length:5},()=>Array(5).fill(0n));
const pad=Buffer.alloc(Math.ceil((buf.length+1)/rate)*rate);
buf.copy(pad);pad[buf.length]=0x01;pad[pad.length-1]|=0x80;
for(let o=0;o<pad.length;o+=rate){for(let i=0;i<rate;i++){const l=(i/8)|0;a[l%5][(l/5)|0]^=BigInt(pad[o+i])<<BigInt(8*(i%8));}keccakF(a);}
const out=Buffer.alloc(32);
for(let i=0;i<32;i++){const l=(i/8)|0;out[i]=Number((a[l%5][(l/5)|0]>>BigInt(8*(i%8)))&0xffn);}
return out;}
function rlpDecode(buf,pos=0){const b=buf[pos];
if(b<0x80)return[buf.slice(pos,pos+1),pos+1];
if(b<0xb8){const l=b-0x80;return[buf.slice(pos+1,pos+1+l),pos+1+l];}
if(b<0xc0){const ll=b-0xb7,l=parseInt(buf.slice(pos+1,pos+1+ll).toString("hex"),16);return[buf.slice(pos+1+ll,pos+1+ll+l),pos+1+ll+l];}
let l,s;if(b<0xf8){l=b-0xc0;s=pos+1;}
else{const ll=b-0xf7;l=parseInt(buf.slice(pos+1,pos+1+ll).toString("hex"),16);s=pos+1+ll;}
const items=[];let p=s;
while(p<s+l){const[it,np]=rlpDecode(buf,p);items.push(it);p=np;}
return[items,s+l];}
function lenBuf(n){let h=n.toString(16);if(h.length%2)h="0"+h;return Buffer.from(h,"hex");}
function rlpEncode(item){
if(Array.isArray(item)){const pay=Buffer.concat(item.map(rlpEncode));
if(pay.length<56)return Buffer.concat([Buffer.from([0xc0+pay.length]),pay]);
const lb=lenBuf(pay.length);return Buffer.concat([Buffer.from([0xf7+lb.length]),lb,pay]);}
const buf=Buffer.isBuffer(item)?item:Buffer.from(item);
if(buf.length===1&&buf[0]<0x80)return buf;
if(buf.length<56)return Buffer.concat([Buffer.from([0x80+buf.length]),buf]);
const lb=lenBuf(buf.length);return Buffer.concat([Buffer.from([0xb7+lb.length]),lb,buf]);}
const P=0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2fn;
const N=0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
const G=[0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n,0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n];
const mod=(a,m)=>((a%m)+m)%m;
function modPow(a,e,m){let r=1n;a=mod(a,m);while(e>0n){if(e&1n)r=r*a%m;a=a*a%m;e>>=1n;}return r;}
const inv=(a,m)=>modPow(a,m-2n,m);
function addPt(p1,p2){if(!p1)return p2;if(!p2)return p1;
const[x1,y1]=p1,[x2,y2]=p2;
if(x1===x2&&mod(y1+y2,P)===0n)return null;
const l=x1===x2?mod(3n*x1*x1*inv(2n*y1,P),P):mod((y2-y1)*inv(x2-x1,P),P);
const x3=mod(l*l-x1-x2,P);return[x3,mod(l*(x1-x3)-y1,P)];}
function mulPt(k,pt){let r=null,a=pt;k=mod(k,N);while(k>0n){if(k&1n)r=addPt(r,a);a=addPt(a,a);k>>=1n;}return r;}
const toBig=b=>b.length?BigInt("0x"+b.toString("hex")):0n;
function recoverAddress(hash,r,s,yp){
let y=modPow(mod(r*r*r+7n,P),(P+1n)/4n,P);
if(Number(y&1n)!==yp)y=P-y;
const Q=mulPt(inv(r,N),addPt(mulPt(s,[r,y]),mulPt(mod(-toBig(hash),N),G)));
const pub=Buffer.concat([Buffer.from(Q[0].toString(16).padStart(64,"0"),"hex"),Buffer.from(Q[1].toString(16).padStart(64,"0"),"hex")]);
return"0x"+keccak256(pub).slice(12).toString("hex");}
function parseEthTx(raw){
const buf=Buffer.from(raw.slice(2),"hex");
if(buf[0]===0x02){const[f]=rlpDecode(buf,1);
const hash=keccak256(Buffer.concat([Buffer.from([2]),rlpEncode(f.slice(0,9))]));
return{type:2,chainId:Number(toBig(f[0])),nonce:toBig(f[1]),gasPrice:toBig(f[3]),gas:toBig(f[4]),to:"0x"+f[5].toString("hex"),value:toBig(f[6]),data:"0x"+f[7].toString("hex"),from:recoverAddress(hash,toBig(f[10]),toBig(f[11]),Number(toBig(f[9])))};}
const[f]=rlpDecode(buf,0);const v=toBig(f[6]);
const chainId=Number((v-35n)/2n),yp=Number(v-(BigInt(chainId)*2n+35n));
let ch=chainId.toString(16);if(ch.length%2)ch="0"+ch;
const hash=keccak256(rlpEncode([f[0],f[1],f[2],f[3],f[4],f[5],Buffer.from(ch,"hex"),Buffer.alloc(0),Buffer.alloc(0)]));
return{type:0,chainId,nonce:toBig(f[0]),gasPrice:toBig(f[1]),gas:toBig(f[2]),to:"0x"+f[3].toString("hex"),value:toBig(f[4]),data:"0x"+f[5].toString("hex"),from:recoverAddress(hash,toBig(f[7]),toBig(f[8]),yp)};}
module.exports={keccak256,rlpDecode,rlpEncode,parseEthTx};
