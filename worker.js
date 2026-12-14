
const APPS_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbyIPrypfFdCLyB-ggskOs736udc2fmIJr91IeEDTWz3AGB93IhSKeS4FGCw_apKnnLQ/exec";

const ALLOWED_ORIGIN = "https://shivaa-art.github.io";

function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}

function jsonResponse(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders(origin),
      "Content-Type": "application/json",
      "Cache-Control": "no-store"
    }
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (new URL(request.url).pathname === "/api/config-check") {
  return jsonResponse({
    workerRunning: true,
    secretAvailable: Boolean(env.SMARTSTOCK_WORKER_SECRET)
  }, 200, origin);
}

    if (origin !== ALLOWED_ORIGIN) {
      return new Response("Forbidden origin", { status: 403 });
    }

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders(origin)
      });
    }

    if (request.method !== "POST") {
      return jsonResponse(
        { success: false, message: "POST requests only." },
        405,
        origin
      );
    }

    const routes = {
      "/api/login": "login",
      "/api/validate": "validate",
      "/api/logout": "logout",
      "/api/lookup": "lookup"
    };

    const action = routes[new URL(request.url).pathname];

    if (!action) {
      return jsonResponse(
        { success: false, message: "Unknown API endpoint." },
        404,
        origin
      );
    }

    try {
      const input = await request.json();
      let payload = { action };

      if (action === "login") {
        payload.employee_id = input.employee_id;
        payload.pin = input.pin;
      } else if (action === "validate" || action === "logout") {
        payload.token = input.token;
      } else if (action === "lookup") {
        payload.token = input.token;
        payload.qr = input.qr;
      }

      payload.worker_secret = env.SMARTSTOCK_WORKER_SECRET;

      if (!payload.worker_secret) {
        return jsonResponse(
          { success: false, message: "Worker configuration error." },
          500,
          origin
        );
      }

      const upstream = await fetch(APPS_SCRIPT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload),
        redirect: "follow"
      });

      const responseText = await upstream.text();

      return new Response(responseText, {
        status: upstream.status,
        headers: {
          ...corsHeaders(origin),
          "Content-Type":
            upstream.headers.get("Content-Type") || "application/json",
          "Cache-Control": "no-store"
        }
      });

    } catch (error) {
      return jsonResponse(
        { success: false, message: "The API request failed." },
        500,
        origin
      );
    }
  }
};
