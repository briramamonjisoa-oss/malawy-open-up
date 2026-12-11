const {verifyPlayer,verify}=require('./auth');
const achievements=require('./achievements');
const {queuePlayerEventNotification}=require('./notifications');
const db=require('../../src/db/index.js');
const F={p:{title:'fldohdagvSTcjPbMD',author:'flde1j39JdPXunYKk',pseudo:'fld7S8WadtrhtitNs',photo:'fld6DAinzN0BXHfxO',content:'fldfNdaDjLNPExWu4',image:'fldGcsqV9Hgh6JMqA',created:'fld66Uh2GK2kdZpOL',status:'fldt5TLMRPoj9kox5',pinned:'pinned_comment_id'},r:{key:'fldOjwBK4D9VW2eVs',post:'fldnD3s3S8yXDBwBO',author:'fldlkKxt0144dAALY',type:'fldPmKe5VyFbTTKJp',created:'flddbbu8Etwccrdfz'},c:{text:'fldDIQiZn8NBE1b8h',post:'fldfe4dqKQTp2DIGl',parent:'fldlAGClV0n0Ut7GW',author:'fld13nH3PfYI4n5bF',pseudo:'fldC7kjuSfbQJId8P',photo:'flddzRuP7lCM4g2fT',created:'fldcm8YXYQXoP9tVO',edited:'edited_at'}};
const CR_ALLOWED=["J'aime","J'adore"];
const out=(statusCode,data)=>({statusCode,headers:{'Content-Type':'application/json','Cache-Control':'no-store'},body:JSON.stringify(data)});
const parse=e=>{try{return JSON.parse(e.body||'{}')}catch{return {}}};
exports.handler=async event=>{
 const player=verifyPlayer(event),admin=verify(event);if(!player&&!admin)return out(401,{error:'Connecte-toi pour accéder à la communauté.'});
 const method=event.httpMethod||'GET',body=parse(event),now=new Date().toISOString();
 try{
  let playerPseudo='Joueur',playerPhoto='';
  if(method==='GET'&&event.queryStringParameters?.reports==='1'){
   if(!admin)return out(403,{error:'Accès administrateur requis.'});
   const reports=await db.listCommentReports();
   return out(200,{reports:reports.map(r=>({id:r.airtable_id,commentId:r.comment_airtable_id,postId:r.post_airtable_id,reporter:r.reporter_pseudo,text:r.comment_text,author:r.comment_author,createdAt:r.created_at}))});
  }
  if(method==='GET'){
   const scope=event.queryStringParameters?.scope||'all';
   const [posts,reactions,comments,relations,creactions]=await Promise.all([db.listPosts(),db.listReactions(),db.listComments(),player?db.listRelations().catch(()=>[]):Promise.resolve([]),db.listAllCommentReactions().catch(()=>[])]);
   const crByComment={};for(const cr of creactions){(crByComment[cr.comment_airtable_id]=crByComment[cr.comment_airtable_id]||[]).push(cr);}
   const accepted=new Set(relations.filter(r=>r.fields?.fldV1k5nClaf3CT9M==='Acceptée').flatMap(r=>[r.fields?.fldV969gNKryDledy,r.fields?.fldbn9UWoDNNZPpS6]).filter(id=>id&&id!==player?.id));
   const blocked=new Set(relations.filter(r=>r.fields?.fldV1k5nClaf3CT9M==='Bloquée').flatMap(r=>[r.fields?.fldV969gNKryDledy,r.fields?.fldbn9UWoDNNZPpS6]).filter(id=>id&&id!==player?.id));
   const visible=posts.filter(x=>{const author=x.fields?.[F.p.author]||'';return x.fields?.[F.p.status]==='Publié'&&!blocked.has(author)&&(scope==='public'?author!==player?.id&&!accepted.has(author):scope==='friends'?author===player?.id||accepted.has(author):true);});
   return out(200,{viewerId:player?.id||'',posts:visible.sort((a,b)=>(b.fields[F.p.created]||'').localeCompare(a.fields[F.p.created]||'')).map(x=>{const f=x.fields||{};return{id:x.id,authorId:f[F.p.author]||'',canDelete:Boolean(admin||(player&&f[F.p.author]===player.id)),pseudo:f[F.p.pseudo]||'Joueur',photo:f[F.p.photo]||'',content:f[F.p.content]||'',image:f[F.p.image]||'',created:f[F.p.created]||'',pinnedCommentId:f[F.p.pinned]||'',reactions:reactions.filter(r=>r.fields?.[F.r.post]===x.id).map(r=>({type:r.fields[F.r.type],mine:Boolean(player&&r.fields[F.r.author]===player.id)})),comments:comments.filter(c=>c.fields?.[F.c.post]===x.id&&!blocked.has(c.fields?.[F.c.author])).map(c=>({id:c.id,text:c.fields[F.c.text]||'',parent:c.fields[F.c.parent]||'',pseudo:c.fields[F.c.pseudo]||'Joueur',photo:c.fields[F.c.photo]||'',created:c.fields[F.c.created]||'',authorId:c.fields[F.c.author]||'',edited:Boolean(c.fields[F.c.edited]),reactions:(crByComment[c.id]||[]).map(cr=>({type:cr.type,mine:Boolean(player&&cr.player_airtable_id===player.id)}))}))};})});
  }
  if(method!=='POST')return out(405,{error:'Méthode non autorisée.'});
  if(body.action==='delete'){
   const postId=String(body.postId||'');if(!postId)return out(400,{error:'Publication introuvable.'});
   const post=await db.getPostById(postId);
   if(!admin&&(!player||post.fields?.[F.p.author]!==player.id))return out(403,{error:'Tu ne peux supprimer que tes propres publications.'});
   await db.deletePost(postId);
   return out(200,{success:true});
  }
  if(body.action==='edit'){
   const postId=String(body.postId||''),content=String(body.content||'').trim();
   const hasImage=body.image!==undefined,image=String(body.image||'');
   if(!postId)return out(400,{error:'Publication introuvable.'});
   if(!content&&!(hasImage&&image))return out(400,{error:'Ajoute un texte ou un média.'});
   if(content.length>2000)return out(400,{error:'Publication trop longue.'});
   const post=await db.getPostById(postId);
   if(!admin&&(!player||post.fields?.[F.p.author]!==player.id))return out(403,{error:'Tu ne peux modifier que tes propres publications.'});
   const fields={[F.p.content]:content,[F.p.title]:content.slice(0,70)||'Publication'};
   if(hasImage)fields[F.p.image]=image;
   await db.updatePost(postId,fields);
   return out(200,{success:true});
  }
  if(body.action==='deleteComment'){
   const commentId=String(body.commentId||'');if(!commentId)return out(400,{error:'Commentaire introuvable.'});
   const c=await db.getCommentById(commentId);const cf=(c&&c.fields)||{};
   let postAuthor='';const pid=cf[F.c.post];if(pid){try{const pr=await db.getPostById(pid);postAuthor=pr?.fields?.[F.p.author]||'';}catch(e){}}
   if(!(admin||(player&&(cf[F.c.author]===player.id||postAuthor===player.id))))return out(403,{error:'Action non autorisée.'});
   await db.deleteComment(commentId);
   return out(200,{success:true});
  }
  if(body.action==='resolve-report'){if(!admin)return out(403,{error:'Accès administrateur requis.'});await db.deleteCommentReport(String(body.reportId||''));return out(200,{success:true});}
  if(!player)return out(403,{error:'Un compte joueur est nécessaire pour cette action.'});
  if(['publish','comment','react-comment','report-comment','edit-comment'].includes(body.action)){
   const playerRecord=await db.getPlayerById(player.id);const playerFields=(playerRecord&&playerRecord.fields)||{};playerPseudo=String(playerFields['Nom affiché MALAWY']||playerFields['Pseudo Free Fire']||'Joueur').slice(0,32);playerPhoto=String(playerFields.Photo||'');
  }
  if(body.action==='publish'){
   const text=String(body.content||'').trim(),image=String(body.image||'');if(!text&&!image)return out(400,{error:'Ajoute un texte ou une photo.'});if(text.length>2000)return out(400,{error:'Publication trop longue.'});
   const pseudo=String(playerPseudo||'Joueur').slice(0,32);
   const r=await db.createPost({[F.p.title]:text.slice(0,70)||'Photo de '+pseudo,[F.p.author]:player.id,[F.p.pseudo]:pseudo,[F.p.photo]:playerPhoto||'',[F.p.content]:text,[F.p.image]:image,[F.p.created]:now,[F.p.status]:'Publié'});
   try{await achievements.unlock(player.id,'first_post');}catch(e){}
   return out(201,{success:true,id:r.id});
  }
  if(body.action==='react'){
   const postId=String(body.postId||''),type=String(body.type||'');if(!['J\'aime','J\'adore','Haha'].includes(type))return out(400,{error:'Réaction invalide.'});
   const key=postId+'_'+player.id,old=(await db.listReactions()).filter(r=>r.fields?.[F.r.key]===key);
   if(old.length)await db.updateReaction(old[0].id,{[F.r.type]:type,[F.r.created]:now});
   else await db.createReaction({[F.r.key]:key,[F.r.post]:postId,[F.r.author]:player.id,[F.r.type]:type,[F.r.created]:now});
   try{const posts=await db.listPosts();const post=posts.find(p=>String(p.id)===postId);const author=post&&post.fields?.[F.p.author];if(author){const mine=new Set(posts.filter(p=>String(p.fields?.[F.p.author])===String(author)).map(p=>String(p.id)));const total=(await db.listReactions()).filter(r=>mine.has(String(r.fields?.[F.r.post]))).length;if(total>=100)await achievements.unlock(author,'likes_100');}}catch(e){}
   return out(200,{success:true});
  }
  if(body.action==='comment'){
   const text=String(body.text||'').trim();if(!text||text.length>800)return out(400,{error:'Commentaire invalide.'});
   const postId=String(body.postId||''),parentId=String(body.parentId||'');
   const saved=await db.createComment({[F.c.text]:text,[F.c.post]:postId,[F.c.parent]:parentId,[F.c.author]:player.id,[F.c.pseudo]:String(playerPseudo||'Joueur').slice(0,32),[F.c.photo]:playerPhoto||'',[F.c.created]:now});
   // Notif NORMALE (pas SYSTÈME) : réponse à un commentaire + mentions @.
   try{
    if(parentId){const pc=await db.getCommentById(parentId);const pa=pc&&pc.fields?.[F.c.author];if(pa&&pa!==player.id)await queuePlayerEventNotification(pa,'Nouvelle réponse',String(playerPseudo||'Un joueur')+' a répondu à ton commentaire.','/#home','comment-reply:'+(saved&&saved.id||'')+':'+player.id);}
    const tags=[...new Set((text.match(/@([A-Za-z0-9_À-ɏ]{2,32})/g)||[]).map(s=>s.slice(1).toLowerCase()))];
    if(tags.length){const rels=await db.listRelations();const friendIds=new Set();for(const r of rels){const rf=r.fields||{};if(rf.fldV1k5nClaf3CT9M!=='Acceptée')continue;if(rf.fldV969gNKryDledy===player.id)friendIds.add(rf.fldbn9UWoDNNZPpS6);else if(rf.fldbn9UWoDNNZPpS6===player.id)friendIds.add(rf.fldV969gNKryDledy);}
     const players=await db.listPlayers();for(const p of players){if(!friendIds.has(p.id)||p.id===player.id)continue;const nm=String(p.fields?.['Nom affiché MALAWY']||p.fields?.['Pseudo Free Fire']||'').toLowerCase();if(nm&&tags.includes(nm))await queuePlayerEventNotification(p.id,'Mention',String(playerPseudo||'Un joueur')+' t’a mentionné dans un commentaire.','/#home','comment-mention:'+(saved&&saved.id||'')+':'+p.id);}}
   }catch(e){console.warn('Notif commentaire:',e.message);}
   return out(201,{success:true,id:saved&&saved.id});
  }
  if(body.action==='react-comment'){
   const commentId=String(body.commentId||''),type=String(body.type||'');
   if(!commentId||!CR_ALLOWED.includes(type))return out(400,{error:'Réaction invalide.'});
   const existing=await db.findCommentReaction(commentId,player.id,type);
   if(existing){await db.deleteCommentReaction(commentId,player.id,type);return out(200,{success:true,removed:true});}
   await db.createCommentReaction(commentId,player.id,type);
   try{const c=await db.getCommentById(commentId);const au=c&&c.fields?.[F.c.author];if(au&&au!==player.id)await queuePlayerEventNotification(au,'Réaction à ton commentaire',String(playerPseudo||'Un joueur')+' a réagi à ton commentaire.','/#home','comment-react:'+commentId+':'+player.id);}catch(e){}
   return out(200,{success:true,type});
  }
  if(body.action==='edit-comment'){
   const commentId=String(body.commentId||''),text=String(body.text||'').trim();
   if(!commentId||!text||text.length>800)return out(400,{error:'Commentaire invalide.'});
   const c=await db.getCommentById(commentId);if(!c)return out(404,{error:'Commentaire introuvable.'});
   if(c.fields?.[F.c.author]!==player.id)return out(403,{error:'Tu ne peux modifier que tes propres commentaires.'});
   await db.updateComment(commentId,{[F.c.text]:text,[F.c.edited]:now});
   return out(200,{success:true});
  }
  if(body.action==='pin-comment'||body.action==='unpin-comment'){
   const postId=String(body.postId||'');if(!postId)return out(400,{error:'Publication introuvable.'});
   const post=await db.getPostById(postId);if(!post)return out(404,{error:'Publication introuvable.'});
   if(!admin&&post.fields?.[F.p.author]!==player.id)return out(403,{error:'Seul le propriétaire de la publication peut épingler.'});
   await db.updatePost(postId,{[F.p.pinned]:body.action==='pin-comment'?String(body.commentId||''):''});
   return out(200,{success:true});
  }
  if(body.action==='report-comment'){
   const commentId=String(body.commentId||'');if(!commentId)return out(400,{error:'Commentaire introuvable.'});
   const c=await db.getCommentById(commentId);const cf=(c&&c.fields)||{};
   await db.createCommentReport({commentId,postId:cf[F.c.post]||'',reporterId:player.id,reporterPseudo:playerPseudo||'',commentText:cf[F.c.text]||'',commentAuthor:cf[F.c.pseudo]||''});
   return out(200,{success:true});
  }
  return out(400,{error:'Action inconnue.'});
 }catch(e){console.error('community-feed',e);return out(500,{error:'Erreur lors du traitement de la communauté.'});}
};
