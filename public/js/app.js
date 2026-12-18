
(function(){
var $=function(s){return document.querySelector(s)};
function h(t,a){var e=document.createElement(t);a=a||{};for(var k in a){if(k==='class')e.className=a[k];else if(k==='text')e.textContent=a[k];else if(k.slice(0,2)==='on')e[k]=a[k];else e.setAttribute(k,a[k])}
[].slice.call(arguments,2).forEach(function(c){if(c==null)return;if(Array.isArray(c))c.forEach(function(x){e.append(x.nodeType?x:document.createTextNode(x))});else e.append(c.nodeType?c:document.createTextNode(c))});return e}
function toast(m){var t=$('#toast');t.textContent=m;t.classList.add('on');setTimeout(function(){t.classList.remove('on')},2600)}
var D={posts:[],donations:[],vols:[],msgs:[],site:{}},isAdmin=false,tab='posts',online=true,csrf='';
var pages=['home','about','stories','donate','volunteer','contact','admin'];
function route(f){var x=(location.hash||'#home').slice(1);if(pages.indexOf(x)<0)x='404';
document.querySelectorAll('.page').forEach(function(p){p.classList.toggle('on',p.id==='p-'+x)});
document.querySelectorAll('#menu a:not(.btn)').forEach(function(a){a.getAttribute('href')==='#'+x?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')});
document.title=$('#p-'+x).getAttribute('data-title')+' | Act of Kind Foundation';$('#menu').classList.remove('open');$('#burger').setAttribute('aria-expanded','false');
window.scrollTo(0,0);if(!f)$('#main').focus({preventScroll:true})}
addEventListener('hashchange',function(){route(false)});route(true);
$('#burger').onclick=function(){var o=$('#menu').classList.toggle('open');this.setAttribute('aria-expanded',o)};
$('#modal').onclick=function(){this.classList.remove('on')};
function fdate(t){return t?new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'}):''}
function postCard(p){return h('article',{class:'card post'},(p.video?h('iframe',{class:'im',src:'https://www.youtube-nocookie.com/embed/'+p.video,title:'Video: '+p.title,loading:'lazy',allow:'encrypted-media; picture-in-picture',allowfullscreen:'',referrerpolicy:'strict-origin-when-cross-origin',style:'border:0'}):p.img?h('img',{class:'im',alt:'',src:p.img}):h('div',{class:'im'})),h('div',{class:'bd'},h('span',{class:'tag',text:p.cat||'Update'}),h('time',{text:fdate(p.ts)}),h('h3',{text:p.title}),h('p',{text:p.body})))}
function fillPosts(box,list){box.replaceChildren();if(!list.length)box.append(h('div',{class:'empty',text:online?'No stories yet. Check back soon.':'Stories will appear here once the site is connected to its database.'}));list.forEach(function(p){box.append(postCard(p))})}
function sorted(a){return a.slice().sort(function(x,y){return(y.ts||0)-(x.ts||0)})}
function render(){var ps=sorted(D.posts);fillPosts($('#homePosts'),ps.slice(0,3));fillPosts($('#allPosts'),ps);
var s=D.site,b=$('#bank');b.replaceChildren();b.className='bank'+(s.acc?'':' unset');
b.append(h('h3',{text:'Bank details',style:'color:#fff;margin:0'}),h('dl',{},[['Bank',s.bank],['Account title',s.title],['Account / IBAN',s.acc],['Branch / note',s.note]].map(function(r){return[h('dt',{text:r[0]}),h('dd',{text:r[1]||'To be added by the foundation'})]}).reduce(function(a,c){return a.concat(c)},[])));
var lg=$('#logo img');if(lg)lg.src=s.logo||'img/logo.png';
var dl=$('label[for=d-a]');if(dl)dl.textContent='Amount sent'+(s.currency?' ('+s.currency+')':'');
renderContact();
if(isAdmin)renderAdmin()}

/* Contact details come from CONTACT in js/config.js. Empty fields are hidden. */
function renderContact(){var c=(window.AOK_CONFIG||{}).CONTACT||{},it=[];
function v(x){return typeof x==='string'?x.trim():''}
if(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v(c.email)))it.push(['Email',v(c.email),'mailto:'+v(c.email)]);
if(v(c.phone))it.push(['Phone',v(c.phone),'tel:'+v(c.phone).replace(/[^\d+]/g,'')]);
if(v(c.whatsapp).replace(/\D/g,''))it.push(['WhatsApp','Chat with us','https://wa.me/'+v(c.whatsapp).replace(/\D/g,'')]);
if(v(c.address))it.push(['Address',v(c.address),'']);
[['facebook','Facebook'],['instagram','Instagram']].forEach(function(k){if(/^https:\/\/[^\s]+$/.test(v(c[k[0]])))it.push([k[1],k[1]+' page',v(c[k[0]])])});
var list=function(){if(!it.length)return h('p',{text:(D.site&&D.site.contact)||'Contact details coming soon.'});
return h('ul',{class:'clist'},it.map(function(x){var a=x[2]?(x[2].indexOf('https:')===0?{href:x[2],target:'_blank',rel:'noopener'}:{href:x[2]}):null;a&&(a.text=x[1]);return h('li',{},h('strong',{text:x[0]}),a?h('a',a):h('span',{text:x[1]}))}))};
var f=$('#fcontact');if(f){f.replaceChildren(list())}
var i=$('#contactInfo');if(i){i.replaceChildren(h('h3',{text:'Get in touch'}),h('p',{text:'We’re happy to hear from volunteers, donors, homes and partners.',style:'color:var(--mut)'}),list())}}
function bad(el,m){el.setAttribute('aria-invalid','true');var e=el.nextElementSibling;while(e&&!e.classList.contains('err'))e=e.nextElementSibling;if(e)e.textContent=m}
function clear(f){f.querySelectorAll('[aria-invalid]').forEach(function(e){e.removeAttribute('aria-invalid')});f.querySelectorAll('.err').forEach(function(e){e.textContent=''})}
function need(f,ids){clear(f);var first=null;ids.forEach(function(p){var el=$(p[0]),v=el.value.trim(),m='';
if(!v)m=p[1];else if(p[2]==='email'&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v))m='Enter an email like name@example.com.';else if(p[2]==='num'&&!(+v>0))m='Enter an amount greater than zero.';
if(m){bad(el,m);first=first||el}});if(first)first.focus();return!first}
function status(sel,ok,m){var s=$(sel);s.className='status '+(ok?'ok':'no');s.textContent=m}


/* ---------- Supabase ---------- */
var cfg=window.AOK_CONFIG||{},SU=(cfg.SUPABASE_URL||'').replace(/\/$/,''),sb=null;
var configured=/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(SU)&&!!cfg.SUPABASE_ANON_KEY&&cfg.SUPABASE_ANON_KEY.indexOf('YOUR')<0;
if(configured&&window.supabase)sb=window.supabase.createClient(SU,cfg.SUPABASE_ANON_KEY);
if(!sb){online=false;if(/^(localhost|127\.0\.0\.1|)$/.test(location.hostname)){var nb=h('div',{class:'status no',style:'margin:0;border-radius:0;text-align:center',text:'Developer note: add your Supabase details to public/js/config.js. Visitors never see this.'});document.body.prepend(nb)}}
var GENERIC='Something went wrong. Please try again.';
function pubUrl(p){return SU+'/storage/v1/object/public/media/'+p}
function call(name,body){return sb.functions.invoke(name,{body:body}).then(function(r){if(!r.error)return r.data;
var c=r.error.context;return(c&&c.json?c.json().then(function(j){return j.error||GENERIC}).catch(function(){return GENERIC}):Promise.resolve(GENERIC)).then(function(m){throw new Error(m)})})}
function hp(f){return(f.querySelector('.hp')||{}).value||''}
['donForm','volForm','conForm'].forEach(function(id){var f=$('#'+id);f.append(h('input',{type:'text',class:'hp',name:'website',tabindex:'-1',autocomplete:'off','aria-hidden':'true'}))});

/* Cloudflare Turnstile (free spam check) */
var tw={};
function mountTS(form){var box=h('div',{class:'cf'});form.querySelector('button[type=submit]').parentNode.before(box);var n=0;
(function r(){if(window.turnstile&&cfg.TURNSTILE_SITE_KEY&&cfg.TURNSTILE_SITE_KEY.indexOf('YOUR')<0){tw[form.id]=turnstile.render(box,{sitekey:cfg.TURNSTILE_SITE_KEY,theme:'auto'});return}if(++n<60)setTimeout(r,300)})()}
function tok(f){return window.turnstile&&tw[f.id]!=null?turnstile.getResponse(tw[f.id]):''}
function resetTS(f){if(window.turnstile&&tw[f.id]!=null)turnstile.reset(tw[f.id])}
['donForm','volForm','conForm'].forEach(function(id){mountTS($('#'+id))});

function compress(file,max,q){return new Promise(function(res,rej){var r=new FileReader();r.onerror=function(){rej(new Error('Could not read that file.'))};r.onload=function(){var im=new Image();im.onerror=function(){rej(new Error('Could not read that image. Try a PNG or JPG.'))};
im.onload=function(){var k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);var x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);c.toBlob(function(b){b?res(b):rej(new Error('Could not process the image.'))},'image/jpeg',q)};im.src=r.result};r.readAsDataURL(file)})}

/* ---------- public forms ---------- */
function send(form,sel,body,okMsg){if(!sb){status(sel,false,'The site isn’t connected yet, so nothing was sent.');return}
var t=tok(form);if(!t){status(sel,false,'Please complete the spam check first.');return}
body.token=t;body.website=hp(form);status(sel,true,'Sending…');
call('submit-form',body).then(function(){status(sel,true,okMsg);form.reset();resetTS(form)}).catch(function(e){status(sel,false,e.message);resetTS(form)})}
$('#volForm').onsubmit=function(e){e.preventDefault();if(!need(this,[['#v-n','Enter your name.'],['#v-e','Enter your email address.','email'],['#v-m','Tell us a little about why you’d like to volunteer.']]))return;
send(this,'#s-vol',{kind:'volunteer',name:$('#v-n').value.trim(),email:$('#v-e').value.trim(),phone:$('#v-p').value.trim(),role:$('#v-r').value,msg:$('#v-m').value.trim()},'Thank you. We’ve received your application and sent you a confirmation email.')};
$('#conForm').onsubmit=function(e){e.preventDefault();if(!need(this,[['#c-n','Enter your name.'],['#c-e','Enter your email address.','email'],['#c-m','Write a message.']]))return;
send(this,'#s-con',{kind:'contact',name:$('#c-n').value.trim(),email:$('#c-e').value.trim(),msg:$('#c-m').value.trim()},'Thank you. Your message has been sent.')};
$('#donForm').onsubmit=function(e){e.preventDefault();var f=this;if(!need(f,[['#d-n','Enter your name.'],['#d-e','Enter your email so we can confirm your donation.','email'],['#d-a','Enter the amount you sent.','num'],['#d-r','Enter the transaction reference.']]))return;
var file=$('#d-s').files[0];if(!file||file.type.indexOf('image/')!==0){bad($('#d-s'),'Choose an image of your transfer receipt.');$('#d-s').focus();return}
if(!sb){status('#s-don',false,'The site isn’t connected yet, so nothing was sent.');return}
var t=tok(f);if(!t){status('#s-don',false,'Please complete the spam check first.');return}
status('#s-don',true,'Uploading…');
compress(file,1400,.72).then(function(blob){var fd=new FormData();fd.append('name',$('#d-n').value.trim());fd.append('email',$('#d-e').value.trim());fd.append('amount',$('#d-a').value);fd.append('ref',$('#d-r').value.trim());fd.append('proof',blob,'proof.jpg');fd.append('token',t);fd.append('website',hp(f));return call('submit-donation',fd)})
.then(function(){status('#s-don',true,'Thank you. We’ve received your donation proof and emailed you. You’ll get another email once it’s verified.');f.reset();resetTS(f)}).catch(function(er){status('#s-don',false,er.message);resetTS(f)})};

/* ---------- admin ---------- */
var tabs=[['posts','Posts'],['donations','Donations'],['vols','Volunteers'],['msgs','Messages'],['settings','Settings']];
function renderAdmin(){var t=$('#tabs');t.replaceChildren();tabs.forEach(function(x){var n=x[0]==='donations'?D.donations.filter(function(d){return d.status==='pending'}).length:0;
t.append(h('button',{type:'button',role:'tab','aria-selected':tab===x[0],text:x[1]+(n?' ('+n+')':''),onclick:function(){tab=x[0];renderAdmin()}}))});
var b=$('#tabBody');b.replaceChildren();({posts:aPosts,donations:aDon,vols:function(b){aList(b,'volunteers',D.vols,function(v){return[v.name+' · '+v.role,v.email+(v.phone?' · '+v.phone:''),v.msg]})},msgs:function(b){aList(b,'messages',D.msgs,function(v){return[v.name,v.email,v.msg]})},settings:aSet})[tab](b)}
function done(p,m){return p.then(function(r){if(r&&r.error)throw r.error;toast(m);return load()}).catch(function(){toast('That didn’t work. Please try again.')})}
function delBtn(fn){return h('button',{class:'btn sm bad',type:'button',text:'Delete',onclick:function(){if(this.dataset.s)fn();else{this.dataset.s=1;this.textContent='Confirm delete'}}})}
function aList(b,tbl,list,fn){if(!list.length){b.append(h('div',{class:'empty',text:'Nothing here yet.'}));return}
sorted(list).forEach(function(v){var r=fn(v);b.append(h('div',{class:'row'},h('div',{class:'m'},h('strong',{text:r[0]}),h('br'),h('small',{text:fdate(v.ts)+' · '+r[1]}),h('p',{text:r[2],style:'margin:6px 0 0;white-space:pre-wrap'})),delBtn(function(){done(sb.from(tbl).delete().eq('id',v.id),'Deleted')})))})}
function ytId(u){var m=/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/))([A-Za-z0-9_-]{11})/.exec(u||'');return m?m[1]:''}
function aPosts(b){var f=h('form',{class:'f',style:'max-width:680px;margin-bottom:26px'},h('h3',{text:'New post'}),h('label',{for:'a-t',text:'Title'}),h('input',{type:'text',id:'a-t',maxlength:'150'}),h('p',{class:'err',role:'alert'}),
h('label',{for:'a-c',text:'Category'}),h('select',{id:'a-c'},['Visit','Event','Update','Thank you'].map(function(x){return h('option',{text:x})})),
h('label',{for:'a-b',text:'Text'}),h('textarea',{id:'a-b'}),h('p',{class:'err',role:'alert'}),
h('label',{for:'a-i',text:'Photo (optional)'}),h('input',{type:'file',id:'a-i',accept:'image/*'}),h('p',{class:'hint',text:'Photos are shrunk automatically. Only publish photos of children or elders with documented permission.'}),
h('label',{for:'a-v',text:'YouTube video link (optional)'}),h('input',{type:'text',id:'a-v',placeholder:'https://youtu.be/…'}),h('p',{class:'hint',text:'Upload videos to YouTube (unlisted is fine) and paste the link. This keeps your storage free for photos.'}),h('p',{class:'err',role:'alert'}),
h('div',{style:'margin-top:18px'},h('button',{class:'btn dk',type:'submit',text:'Publish post'})),h('div',{class:'status',id:'s-a',role:'status'}));
f.onsubmit=function(e){e.preventDefault();if(!need(f,[['#a-t','Enter a title.'],['#a-b','Write the post text.']]))return;
var vurl=$('#a-v').value.trim(),vid=ytId(vurl);if(vurl&&!vid){bad($('#a-v'),'Paste a normal YouTube link.');$('#a-v').focus();return}
var file=$('#a-i').files[0],row={title:$('#a-t').value.trim(),body:$('#a-b').value.trim(),cat:$('#a-c').value,video_id:vid||null,image_path:null};
status('#s-a',true,'Publishing…');
(file?compress(file,1600,.8).then(function(blob){var name=crypto.randomUUID()+'.jpg';return sb.storage.from('media').upload(name,blob,{contentType:'image/jpeg'}).then(function(r){if(r.error)throw r.error;row.image_path=name})}):Promise.resolve())
.then(function(){return sb.from('posts').insert(row)}).then(function(r){if(r.error)throw r.error;f.reset();status('#s-a',true,'Published.');return load()}).catch(function(){status('#s-a',false,'Could not publish. Check your connection and try again.')})};
b.append(f,h('h3',{text:'Published posts'}));if(!D.posts.length)b.append(h('div',{class:'empty',text:'No posts yet.'}));
sorted(D.posts).forEach(function(p){b.append(h('div',{class:'row'},p.img?h('img',{src:p.img,alt:''}):null,h('div',{class:'m'},h('strong',{text:p.title}),h('br'),h('small',{text:p.cat+' · '+fdate(p.ts)+(p.video?' · video':'')})),
delBtn(function(){(p.path?sb.storage.from('media').remove([p.path]):Promise.resolve()).then(function(){return done(sb.from('posts').delete().eq('id',p.id),'Deleted')})})))})}
function aDon(b){if(!D.donations.length){b.append(h('div',{class:'empty',text:'No donation proofs yet.'}));return}
var cur=D.site.currency?D.site.currency+' ':'';
D.donations.forEach(function(d){function set(s){call('review-donation',{id:d.id,status:s}).then(function(r){toast((s==='approved'?'Approved':'Rejected')+(r.emailed?' and email sent':' (no email sent)'));return load()}).catch(function(e){toast(e.message)})}
var im=d.proof_path?h('img',{alt:'Transfer screenshot from '+d.name}):null;
if(im)sb.storage.from('proofs').createSignedUrl(d.proof_path,600).then(function(r){if(r.data&&r.data.signedUrl){im.src=r.data.signedUrl;im.onclick=function(){$('#mimg').src=r.data.signedUrl;$('#modal').classList.add('on')}}});
b.append(h('div',{class:'row'},im,h('div',{class:'m'},h('strong',{text:d.name+' · '+cur+d.amount}),h('br'),h('small',{text:'Ref '+d.ref+' · '+fdate(d.ts)+' · '+d.email+(d.proof_path?'':' · screenshot deleted after retention period')})),h('span',{class:'chip '+d.status,text:d.status}),
d.status==='pending'?h('button',{class:'btn sm dk',type:'button',text:'Approve',onclick:function(){set('approved')}}):null,d.status==='pending'?h('button',{class:'btn sm bad',type:'button',text:'Reject',onclick:function(){set('rejected')}}):null,
delBtn(function(){(d.proof_path?sb.storage.from('proofs').remove([d.proof_path]):Promise.resolve()).then(function(){return done(sb.from('donations').delete().eq('id',d.id),'Deleted')})})))})}
function aSet(b){var s=D.site;function fld(k,l,m){return[h('label',{for:'s-'+k,text:l}),h('input',{type:'text',id:'s-'+k,value:s[k]||'',maxlength:m||'300'})]}
var f=h('form',{class:'f',style:'max-width:620px'},h('h3',{text:'Site settings'}),fld('currency','Currency code (e.g. PKR, shown in emails)','10'),fld('bank','Bank name'),fld('title','Account title'),fld('acc','Account number / IBAN'),fld('note','Branch or note'),fld('contact','Footer contact line (email, phone)'),
h('div',{style:'margin-top:18px'},h('button',{class:'btn dk',type:'submit',text:'Save settings'})),h('div',{class:'status',id:'s-s',role:'status'}));
f.onsubmit=function(e){e.preventDefault();var n={};['currency','bank','title','acc','note','contact'].forEach(function(k){n[k]=$('#s-'+k).value.trim()});
sb.from('settings').update(n).eq('id',1).then(function(r){if(r.error)throw r.error;status('#s-s',true,'Saved.');return load()}).catch(function(){status('#s-s',false,'Could not save. Try again.')})};b.append(f)}

/* ---------- load, login ---------- */
function load(){if(!sb)return Promise.resolve();
return Promise.all([sb.from('posts').select('id,title,body,cat,image_path,video_id,created_at').order('created_at',{ascending:false}).limit(100),sb.from('settings').select('bank,title,acc,note,contact,currency').eq('id',1).maybeSingle()]).then(function(r){
D.posts=(r[0].data||[]).map(function(p){return{id:p.id,title:p.title,body:p.body,cat:p.cat,path:p.image_path,img:p.image_path?pubUrl(p.image_path):'',video:p.video_id,ts:Date.parse(p.created_at)}});D.site=r[1].data||{};render()}).then(loadAdmin).catch(function(){online=false;render()})}
function stamp(a){return(a||[]).map(function(x){x.ts=Date.parse(x.created_at);return x})}
function loadAdmin(){if(!isAdmin)return;var q=function(t){return sb.from(t).select('*').order('created_at',{ascending:false}).limit(500)};
return Promise.all([q('donations'),q('volunteers'),q('messages')]).then(function(r){D.donations=stamp(r[0].data);D.vols=stamp(r[1].data);D.msgs=stamp(r[2].data);render()})}
function isAdm(u){return!!u&&!!u.app_metadata&&u.app_metadata.role==='admin'}
function adminUI(){var g=$('#adminGate');g.replaceChildren();$('#adminBody').hidden=!isAdmin;if(isAdmin)return;
var f=h('form',{class:'f login',novalidate:''},h('h3',{text:'Admin sign in'}),h('label',{for:'l-u',text:'Email'}),h('input',{type:'email',id:'l-u',autocomplete:'username'}),h('label',{for:'l-p',text:'Password'}),h('input',{type:'password',id:'l-p',autocomplete:'current-password',style:'width:100%;padding:13px 15px;border-radius:12px;border:2px solid var(--line);background:var(--bg);color:var(--ink);font:inherit'}),
h('div',{style:'margin-top:18px'},h('button',{class:'btn dk',type:'submit',text:'Sign in'})),h('div',{class:'status',id:'s-l',role:'status'}));
f.onsubmit=function(e){e.preventDefault();if(!sb){status('#s-l',false,'The site isn’t connected yet.');return}status('#s-l',true,'Signing in…');
sb.auth.signInWithPassword({email:$('#l-u').value.trim(),password:$('#l-p').value}).then(function(r){if(r.error){status('#s-l',false,'Email or password is incorrect.');return}
if(!isAdm(r.data.user)){status('#s-l',false,'This account does not have admin access.');return sb.auth.signOut()}
isAdmin=true;adminUI();return load()}).catch(function(){status('#s-l',false,GENERIC)})};g.append(f)}
$('#logout').onclick=function(){(sb?sb.auth.signOut():Promise.resolve()).then(function(){isAdmin=false;D.donations=[];D.vols=[];D.msgs=[];adminUI();location.hash='#home'})};
if(sb){sb.auth.getSession().then(function(r){isAdmin=isAdm(r.data.session&&r.data.session.user);adminUI();return load()}).catch(function(){adminUI();render()})}else{adminUI();render()}
render();
})();
