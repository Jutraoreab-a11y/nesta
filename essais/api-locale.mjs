// API factice locale, en mémoire : sert uniquement à essayer l'interface.
import http from 'node:http'; import crypto from 'node:crypto';
const U={},DB={profils:[],demandes:[],candidatures:[],interventions:[],messages:[]};
const mk=(e,p,esp)=>{const id=crypto.randomUUID();U[e]={id,email:e,p,user_metadata:{}};if(esp)DB.profils.push({user_id:id,prenom:esp,espace:esp});return id;};
for(const r of ['famille','auxiliaire','admin'])mk(r+'@essai.test','motdepasse-local',r);
const moi=q=>Object.values(U).find(u=>'Bearer '+u.id===q.headers.authorization);
http.createServer(async(q,r)=>{let b='';for await(const x of q)b+=x;const j=b?JSON.parse(b):{},u=new URL(q.url,'http://x');
 r.setHeader('Access-Control-Allow-Origin','*');r.setHeader('Access-Control-Allow-Headers','*');r.setHeader('Access-Control-Allow-Methods','*');
 const f=(s,o)=>{r.writeHead(s,{'Content-Type':'application/json'});r.end(o===undefined?'':JSON.stringify(o));};
 if(q.method==='OPTIONS')return f(204);
 if(u.pathname==='/auth/v1/token'){const x=U[j.email];return x&&x.p===j.password?f(200,{access_token:x.id,refresh_token:'r',expires_in:3600,user:{id:x.id,email:x.email,user_metadata:{}}}):f(400,{msg:'Invalid login credentials'});}
 if(u.pathname.startsWith('/auth/'))return f(200,{});
 const m=moi(q);if(!m)return f(401,{});const t=u.pathname.split('/').pop();
 if(u.pathname.includes('/rpc/')){const i=DB.interventions.find(x=>x.id===j.p_id);if(t==='pointer'){if(i.statut==='prevue'){i.statut='en_cours';i.debut_reel=new Date().toISOString();}else{i.statut='terminee';i.fin_reel=new Date(Date.now()+7200000).toISOString();}return f(200,i.statut);}if(t==='annuler_intervention')i.statut='annulee';return f(200,null);}
 const sel=()=>DB[t].filter(l=>[...u.searchParams].every(([k,v])=>{const z=/^(eq|neq|gte)\.(.*)$/.exec(v);if(!z||['select','order','limit','on_conflict'].includes(k))return true;return z[1]==='eq'?String(l[k])===z[2]:z[1]==='neq'?String(l[k])!==z[2]:l[k]>=z[2];}));
 if(q.method==='GET'){const l=sel(),o=u.searchParams.get('order');if(o){const[k,s]=o.split('.');l.sort((a,c)=>(a[k]>c[k]?1:-1)*(s==='desc'?-1:1));}return f(200,l);}
 if(q.method==='PATCH'){sel().forEach(l=>Object.assign(l,j));return f(204);}
 const now=new Date().toISOString(),a=DB[t].find(l=>u.searchParams.has('on_conflict')&&l.user_id===j.user_id);
 if(a)Object.assign(a,j);else{const n={id:crypto.randomUUID(),cree_le:now,maj_le:now,statut:t==='candidatures'?'en_attente':'prevue',...j};if(t==='interventions'){const d=DB.demandes.find(x=>x.user_id===j.famille_id),c=DB.candidatures.find(x=>x.user_id===j.aux_id);Object.assign(n,{famille_prenom:d.prenom,aux_prenom:c.prenom,adresse:d.adresse+', '+d.ville});}DB[t].push(n);}
 return f(201);
}).listen(3231,'127.0.0.1');
