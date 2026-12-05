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
  "profile-visits": profileVisits.handler
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Authorization" }
  });
}

export default {
  async scheduled(controller, env, ctx) {
    globalThis.__MOU_ENV = {
      ADMIN_CODE: env.ADMIN_CODE,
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
    ctx.waitUntil(Promise.allSettled([
      handlers.tournaments({httpMethod:"GET",headers:{},body:""}),
      handlers.players({httpMethod:"GET",headers:{},body:"",queryStringParameters:{syncOnly:"1"}}),
      notifications.processScheduledNotifications(env)
    ]));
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
        bindings: {
          ADMIN_CODE: Boolean(env.ADMIN_CODE),
          AIRTABLE_TOKEN: Boolean(env.AIRTABLE_TOKEN),
          AIRTABLE_BASE_ID: Boolean(env.AIRTABLE_BASE_ID),
          VAPID_PUBLIC_KEY: Boolean(env.VAPID_PUBLIC_KEY),
          VAPID_PRIVATE_KEY: Boolean(env.VAPID_PRIVATE_KEY),
          FIREBASE_SERVICE_ACCOUNT_JSON: Boolean(env.FIREBASE_SERVICE_ACCOUNT_JSON),
          FREE_FIRE_API_KEY: Boolean(env.FREE_FIRE_API_KEY),
          TURN_CONFIGURED: Boolean(env.TURN_URLS && env.TURN_USERNAME && env.TURN_CREDENTIAL)
        }
      });
    }

    const prefix = "/.netlify/functions/";
    if (url.pathname.startsWith(prefix)) {
      const name = url.pathname.slice(prefix.length).replace(/\/$/, "");
      const handler = handlers[name];
      if (!handler) return json({ error: "Fonction API introuvable" }, 404);

      try {
        globalThis.__MOU_ENV = {
          ADMIN_CODE: env.ADMIN_CODE,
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
