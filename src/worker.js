import admin from "../netlify/functions/admin.js";
import adminData from "../netlify/functions/admin-data.js";
import matches from "../netlify/functions/matches.js";
import playerAccount from "../netlify/functions/player-account.js";
import players from "../netlify/functions/players.js";
import register from "../netlify/functions/register.js";
import teams from "../netlify/functions/teams.js";
import tournamentRegister from "../netlify/functions/tournament-register.js";
import tournamentRosters from "../netlify/functions/tournament-rosters.js";
import tournamentSignups from "../netlify/functions/tournament-signups.js";
import tournaments from "../netlify/functions/tournaments.js";
import notifications from "../netlify/functions/notifications.js";
import battleRoyaleResults from "../netlify/functions/battle-royale-results.js";
import guildInfo from "../netlify/functions/guild-info.js";
import communityFeed from "../netlify/functions/community-feed.js";
import friends from "../netlify/functions/friends.js";
import stories from "../netlify/functions/stories.js";
import messages from "../netlify/functions/messages.js";
import presence from "../netlify/functions/presence.js";
import guildGroups from "../netlify/functions/guild-groups.js";
import calls from "../netlify/functions/calls.js";
import messageActions from "../netlify/functions/message-actions.js";
import profileVisits from "../netlify/functions/profile-visits.js";
import companionAsk from "../netlify/functions/companion-ask.js";
import premium from "../netlify/functions/premium.js";
import account from "../netlify/functions/account.js";
import db from "./db/index.js";

const handlers = {
  admin: admin.handler,
  "admin-data": adminData.handler,
  matches: matches.handler,
  "player-account": playerAccount.handler,
  players: players.handler,
  register: register.handler,
  teams: teams.handler,
  "tournament-register": tournamentRegister.handler,
  "tournament-rosters": tournamentRosters.handler,
  "tournament-signups": tournamentSignups.handler,
  tournaments: tournaments.handler,
  notifications: notifications.handler,
  "battle-royale-results": battleRoyaleResults.handler,
  "guild-info": guildInfo.handler,
  "community-feed": communityFeed.handler,
  friends: friends.handler,
  stories: stories.handler,
  messages: messages.handler,
  presence: presence.handler,
  "guild-groups": guildGroups.handler,
  calls: calls.handler,
  "message-actions": messageActions.handler,
  "profile-visits": profileVisits.handler,
  "companion-ask": companionAsk.handler,
  premium: premium.handler,
  account: account.handler
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Authorization" }
  });
}

function ogEsc(s){return String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));}
function ogHtml({title,desc,image,redirect}){
  const img=image?('<meta property="og:image" content="'+ogEsc(image)+'"><meta property="og:image:width" content="1080"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="'+ogEsc(image)+'">'):'<meta name="twitter:card" content="summary">';
  const html='<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+ogEsc(title)+'</title>'
    +'<meta property="og:type" content="website"><meta property="og:site_name" content="HASH"><meta property="og:title" content="'+ogEsc(title)+'"><meta property="og:description" content="'+ogEsc(desc)+'">'+img
    +'<meta name="twitter:title" content="'+ogEsc(title)+'"><meta name="twitter:description" content="'+ogEsc(desc)+'">'
    +'<meta http-equiv="refresh" content="0; url='+ogEsc(redirect)+'"><script>location.replace('+JSON.stringify(redirect)+')</script>'
    +'<style>body{margin:0;background:#070509;color:#e3c87d;font-family:Inter,Arial,sans-serif;display:grid;place-items:center;height:100vh;text-align:center;padding:20px}</style>'
    +'</head><body>Ouverture de HASH…</body></html>';
  return new Response(html,{status:200,headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"public, max-age=180"}});
}
async function ogAirtable(env,path){const r=await fetch("https://api.airtable.com/v0/"+env.AIRTABLE_BASE_ID+"/"+path,{headers:{Authorization:"Bearer "+env.AIRTABLE_TOKEN}});if(!r.ok)throw new Error("airtable "+r.status);return r.json();}
async function ogShare(url,env){
  const origin=url.origin;
  try{
    if(url.pathname.startsWith("/post/")){
      const id=decodeURIComponent(url.pathname.slice(6).replace(/\/$/,""));
      const d=await ogAirtable(env,encodeURIComponent("tbltBxmUUVIfPYLCs")+"/"+encodeURIComponent(id)+"?returnFieldsByFieldId=true");
      const f=d.fields||{};const pseudo=f["fld7S8WadtrhtitNs"]||"Joueur";const content=f["fldfNdaDjLNPExWu4"]||"";let img="";const raw=f["fldGcsqV9Hgh6JMqA"]||"";try{const a=JSON.parse(raw);img=Array.isArray(a)?(a[0]||""):raw;}catch(e){img=raw;}
      return ogHtml({title:pseudo+" · HASH",desc:content?String(content).slice(0,160):"Publication de la communauté Free Fire Hash.",image:img,redirect:origin+"/#post-"+encodeURIComponent(id)});
    }
    const pseudo=decodeURIComponent(url.pathname.slice(3).replace(/\/$/,""));
    const d=await ogAirtable(env,"Inscriptions?maxRecords=1&filterByFormula="+encodeURIComponent('LOWER({Pseudo Free Fire})="'+pseudo.toLowerCase().replace(/"/g,"")+'"'));
    const rec=(d.records||[])[0];const f=rec?(rec.fields||{}):{};const name=f["Pseudo Free Fire"]||pseudo;let photo=f["Photo"];if(Array.isArray(photo))photo=(photo[0]&&photo[0].url)||"";if(typeof photo!=="string")photo="";
    return ogHtml({title:name+" · HASH",desc:"Profil joueur Free Fire sur HASH.",image:photo,redirect:origin+"/#player-"+encodeURIComponent(name)});
  }catch(e){
    const isPost=url.pathname.startsWith("/post/");const id=decodeURIComponent((url.pathname.split("/").filter(Boolean).pop())||"");
    return ogHtml({title:"HASH",desc:"Communauté e-sport Free Fire.",image:"",redirect:origin+(isPost?"/#post-":"/#player-")+encodeURIComponent(id)});
  }
}

export default {
  async scheduled(controller, env, ctx) {
    globalThis.__MOU_ENV = {
      ADMIN_CODE: env.ADMIN_CODE,
      DB: env.DB,
      DB_BACKEND: env.DB_BACKEND, AI: env.AI, BREVO_API_KEY: env.BREVO_API_KEY, BREVO_SENDER: env.BREVO_SENDER,
      AIRTABLE_TOKEN: env.AIRTABLE_TOKEN,
      AIRTABLE_BASE_ID: env.AIRTABLE_BASE_ID,
      VAPID_PRIVATE_KEY: env.VAPID_PRIVATE_KEY,
      VAPID_PUBLIC_KEY: env.VAPID_PUBLIC_KEY,
      VAPID_SUBJECT: env.VAPID_SUBJECT,
      FIREBASE_SERVICE_ACCOUNT_JSON: env.FIREBASE_SERVICE_ACCOUNT_JSON,
      FREE_FIRE_API_KEY: env.FREE_FIRE_API_KEY,
      TURN_URLS: env.TURN_URLS,
      TURN_USERNAME: env.TURN_USERNAME,
      TURN_CREDENTIAL: env.TURN_CREDENTIAL
    };
    // Vérifications Free Fire deux fois par jour, espacées de 12 heures.
    // Le cron général reste toutes les 15 minutes pour les autres tâches.
    const scheduledAt = new Date(controller.scheduledTime || Date.now());
    const runTwiceDailyFreeFireSync = [6, 18].includes(scheduledAt.getUTCHours()) && scheduledAt.getUTCMinutes() === 0;
    const tasks = [
      handlers.tournaments({httpMethod:"GET",headers:{},body:""}),
      notifications.processScheduledNotifications(env),
      db.deleteExpiredCalls()
    ];
    if (runTwiceDailyFreeFireSync) {
      tasks.push(handlers.players({
        httpMethod:"GET",
        headers:{},
        body:"",
        queryStringParameters:{syncOnly:"1"},
        isScheduled:true
      }));
      tasks.push(handlers.guildInfo({
        httpMethod:"GET",
        headers:{},
        body:"",
        queryStringParameters:{syncOnly:"1"},
        isScheduled:true
      }));
    }
    ctx.waitUntil(Promise.allSettled(tasks));
  },
  async fetch(request, env) {
    const url = new URL(request.url);
    const corsHeaders = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET, POST, PATCH, DELETE, OPTIONS","Access-Control-Allow-Headers":"Content-Type, Authorization","Access-Control-Max-Age":"86400"};
    if (request.method === "OPTIONS") return new Response(null, {status:204, headers:corsHeaders});

    // Stable public APK download endpoint. Redirects every app version to the current signed release.
    if (url.pathname === "/download/android/latest") {
      if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method not allowed", { status: 405 });
      return new Response(null, { status: 302, headers: { "Location": "https://github.com/briramamonjisoa-oss/malawy-open-up/releases/download/android-v1.0.31-original-updater/app-release.apk", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
    }

    // Safe diagnostic: reports presence only, never returns secret values.
    if (url.pathname === "/__health") {
      return json({
        worker: "malawy-open-up",
        dataBackend: String(env.DB_BACKEND || "airtable"),
        bindings: {
          DB_BOUND: Boolean(env.DB),
          AI_BOUND: Boolean(env.AI),
          ADMIN_CODE: Boolean(env.ADMIN_CODE),
          AIRTABLE_TOKEN: Boolean(env.AIRTABLE_TOKEN),
          AIRTABLE_BASE_ID: Boolean(env.AIRTABLE_BASE_ID),
          VAPID_PUBLIC_KEY: Boolean(env.VAPID_PUBLIC_KEY),
          VAPID_PRIVATE_KEY: Boolean(env.VAPID_PRIVATE_KEY),
          FIREBASE_SERVICE_ACCOUNT_JSON: Boolean(env.FIREBASE_SERVICE_ACCOUNT_JSON),
          FREE_FIRE_API_KEY: Boolean(env.FREE_FIRE_API_KEY),
          TURN_CONFIGURED: Boolean(env.TURN_URLS && env.TURN_USERNAME && env.TURN_CREDENTIAL),
          BREVO_API_KEY: Boolean(env.BREVO_API_KEY),
          BREVO_SENDER: Boolean(env.BREVO_SENDER)
        }
      });
    }

    // Liens de partage social avec apercu (Open Graph) : /p/<pseudo> et /post/<id>.
    // On renvoie une page avec les meta og:image/og:title (photo + nom) puis on
    // redirige le navigateur vers l'app (#player-/#post-) geree cote client.
    if ((url.pathname.startsWith("/p/") || url.pathname.startsWith("/post/")) && (request.method === "GET" || request.method === "HEAD")) {
      return await ogShare(url, env);
    }

    const prefix = "/.netlify/functions/";
    if (url.pathname.startsWith(prefix)) {
      const name = url.pathname.slice(prefix.length).replace(/\/$/, "");
      const handler = handlers[name];
      if (!handler) return json({ error: "Fonction API introuvable" }, 404);

      try {
        globalThis.__MOU_ENV = {
          ADMIN_CODE: env.ADMIN_CODE,
          DB: env.DB,
          DB_BACKEND: env.DB_BACKEND, AI: env.AI, BREVO_API_KEY: env.BREVO_API_KEY, BREVO_SENDER: env.BREVO_SENDER,
          AIRTABLE_TOKEN: env.AIRTABLE_TOKEN,
          AIRTABLE_BASE_ID: env.AIRTABLE_BASE_ID,
          VAPID_PRIVATE_KEY: env.VAPID_PRIVATE_KEY,
          VAPID_PUBLIC_KEY: env.VAPID_PUBLIC_KEY,
          VAPID_SUBJECT: env.VAPID_SUBJECT,
          FIREBASE_SERVICE_ACCOUNT_JSON: env.FIREBASE_SERVICE_ACCOUNT_JSON,
      FREE_FIRE_API_KEY: env.FREE_FIRE_API_KEY,
          TURN_URLS: env.TURN_URLS,
          TURN_USERNAME: env.TURN_USERNAME,
          TURN_CREDENTIAL: env.TURN_CREDENTIAL
        };
        const body = ["GET", "HEAD"].includes(request.method) ? "" : await request.text();
        const event = {
          httpMethod: request.method,
          headers: Object.fromEntries(request.headers.entries()),
          body,
          path: url.pathname,
          rawUrl: request.url,
          queryStringParameters: Object.fromEntries(url.searchParams.entries()),
          multiValueQueryStringParameters: {}
        };
        const result = await handler(event);
        const responseHeaders = new Headers(result.headers || {});
        for (const [key, value] of Object.entries(corsHeaders)) responseHeaders.set(key, value);
        if (!responseHeaders.has("Content-Type")) {
          responseHeaders.set("Content-Type", "application/json; charset=utf-8");
        }
        return new Response(result.body ?? "", {
          status: result.statusCode || 200,
          headers: responseHeaders
        });
      } catch (error) {
        console.error("API worker error:", name, error);
        return json({ error: "Erreur serveur" }, 500);
      }
    }

    return env.ASSETS.fetch(request);
  }
};
