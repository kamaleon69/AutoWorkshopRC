// AES-128 (descifrado) para los enlaces de MEGA: ECB y CBC con IV cero.
// WebCrypto no ofrece ECB, que MEGA usa para las claves de cada archivo. Implementación mínima,
// comprobada contra Node (aes-128-ecb / aes-128-cbc) en tests/crypto.test.mjs. Solo descifra.
const SBOX=(()=>{const p=new Uint8Array(256),inv=new Uint8Array(256);let x=1;for(let i=0;i<255;i++){p[i]=x;x^=(x<<1)^((x&0x80)?0x11b:0);}p[255]=p[0];const s=new Uint8Array(256);s[0]=0x63;let xi=0;for(let i=0;i<255;i++){xi=p[(255-i)%255];}const log=new Uint8Array(256),exp=new Uint8Array(256);x=1;for(let i=0;i<255;i++){exp[i]=x;log[x]=i;x^=(x<<1)^((x&0x80)?0x11b:0);}const minv=a=>a?exp[(255-log[a])%255]:0;for(let i=0;i<256;i++){let b=minv(i),c=b;for(let k=0;k<4;k++){c=((c<<1)|(c>>>7))&0xff;b^=c;}b^=0x63;s[i]=b;}for(let i=0;i<256;i++)inv[s[i]]=i;return {s,inv};})();
const INV=SBOX.inv;
function xtime(a){return ((a<<1)^((a&0x80)?0x11b:0))&0xff;}
function mul(a,b){let r=0;for(let i=0;i<8;i++){if(b&1)r^=a;b>>=1;a=xtime(a);}return r&0xff;}
function keyExpansion(key){const Nk=4,Nr=10,w=new Array(4*(Nr+1));for(let i=0;i<Nk;i++)w[i]=[key[4*i],key[4*i+1],key[4*i+2],key[4*i+3]];let rcon=1;for(let i=Nk;i<w.length;i++){let t=w[i-1].slice();if(i%Nk===0){t=[t[1],t[2],t[3],t[0]].map(b=>SBOX.s[b]);t[0]^=rcon;rcon=xtime(rcon);}w[i]=w[i-Nk].map((b,j)=>b^t[j]);}return w;}
function decryptBlock(w,inp){const Nr=10;let s=[[],[],[],[]];for(let i=0;i<16;i++)s[i%4][(i/4)|0]=inp[i];
 const addRK=r=>{for(let c=0;c<4;c++)for(let row=0;row<4;row++)s[row][c]^=w[r*4+c][row];};
 const invShift=()=>{for(let r=1;r<4;r++){const row=[s[r][0],s[r][1],s[r][2],s[r][3]];for(let c=0;c<4;c++)s[r][c]=row[(c-r+4)%4];}};
 const invSub=()=>{for(let r=0;r<4;r++)for(let c=0;c<4;c++)s[r][c]=INV[s[r][c]];};
 const invMix=()=>{for(let c=0;c<4;c++){const a=[s[0][c],s[1][c],s[2][c],s[3][c]];s[0][c]=mul(a[0],14)^mul(a[1],11)^mul(a[2],13)^mul(a[3],9);s[1][c]=mul(a[0],9)^mul(a[1],14)^mul(a[2],11)^mul(a[3],13);s[2][c]=mul(a[0],13)^mul(a[1],9)^mul(a[2],14)^mul(a[3],11);s[3][c]=mul(a[0],11)^mul(a[1],13)^mul(a[2],9)^mul(a[3],14);}};
 addRK(Nr);for(let r=Nr-1;r>=1;r--){invShift();invSub();addRK(r);invMix();}invShift();invSub();addRK(0);
 const out=new Uint8Array(16);for(let i=0;i<16;i++)out[i]=s[i%4][(i/4)|0];return out;}
export function aesEcbDecrypt(key,data){const w=keyExpansion(key),out=new Uint8Array(data.length);for(let i=0;i<data.length;i+=16)out.set(decryptBlock(w,data.subarray(i,i+16)),i);return out;}
export function aesCbcDecrypt(key,data,iv=new Uint8Array(16)){const w=keyExpansion(key),out=new Uint8Array(data.length);let prev=iv;for(let i=0;i<data.length;i+=16){const blk=data.subarray(i,i+16),dec=decryptBlock(w,blk);for(let j=0;j<16;j++)out[i+j]=dec[j]^prev[j];prev=blk;}return out;}
export default {aesEcbDecrypt,aesCbcDecrypt};
