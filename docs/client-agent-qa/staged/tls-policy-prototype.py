"""Experimental fail-closed policy: safe only with isolated networks and an IP-checking upstream."""
import os
import re
from mitmproxy import http

ALLOWED = frozenset(filter(None, os.environ.get("TEST_ALLOWED_HOSTS", "").split(",")))
if not ALLOWED or not all(re.fullmatch(r"[a-z0-9.-]+", h) and "." in h for h in ALLOWED):
    raise RuntimeError("Missing exact test hosts")

def denied(flow):
    flow.response = http.Response.make(403, b"blocked by test policy", {"content-type": "text/plain"})

def http_connect(flow: http.HTTPFlow):
    if flow.request.host not in ALLOWED or flow.request.port != 443:
        denied(flow)

def restok_allowed(request, is_backend, stage):
    method = request.method
    path = request.path.split("?", 1)[0]
    if stage not in ("bootstrap", "read-only") or request.headers.get("upgrade"):
        return False
    if not is_backend:
        return method in ("GET", "HEAD", "OPTIONS")
    if request.headers.get("sec-fetch-mode", "").lower() == "navigate":
        return False
    if method == "POST" and stage == "bootstrap":
        if request.path == "/auth/v1/token?grant_type=password":
            return True
    if method == "POST":
        return request.path in (
            "/rest/v1/rpc/get_household_members",
            "/rest/v1/rpc/get_household_member_names",
            "/rest/v1/rpc/get_household_invites",
        )
    if method not in ("GET", "HEAD", "OPTIONS"):
        return False
    return path in (
        "/auth/v1/user", "/auth/v1/token", "/rest/v1/profiles", "/rest/v1/households",
        "/rest/v1/household_members", "/rest/v1/categories", "/rest/v1/products",
        "/rest/v1/shopping_lists", "/rest/v1/shopping_list_items",
        "/rest/v1/rpc/get_household_members", "/rest/v1/rpc/get_household_member_names",
        "/rest/v1/rpc/get_household_invites",
    )


def response(flow: http.HTTPFlow):
    backend = os.environ.get("QA_RESTOK_BACKEND")
    if (backend and flow.request.host == backend and
            flow.request.path == "/auth/v1/token?grant_type=password" and
            flow.request.method == "POST" and 300 <= flow.response.status_code < 400):
        denied(flow)


def request(flow: http.HTTPFlow):
    try:
        host = flow.request.host.lower()
        authority = flow.request.authority or flow.request.headers.get("host", "")
        authority = authority.lower()
        host_headers = flow.request.headers.get_all("host")
        sni = (flow.client_conn.sni or "").lower()
        readonly_host = os.environ.get("QA_READ_ONLY_HOST")
        restok_backend = os.environ.get("QA_RESTOK_BACKEND")
        if restok_backend and host in (readonly_host, restok_backend):
            with open("/control/stage.txt", encoding="ascii") as stage_file:
                stage = stage_file.read().strip()
            if not restok_allowed(flow.request, host == restok_backend, stage):
                flow.response = http.Response.make(403, b"read-only QA session", {
                    "content-type": "text/plain", "x-qa-read-only": "1"})
                return
        elif readonly_host and host == readonly_host:
            with open("/control/stage.txt", encoding="ascii") as stage_file:
                stage = stage_file.read().strip()
            if stage not in ("bootstrap", "read-only"):
                denied(flow)
                return
            if stage == "read-only" and (flow.request.method not in ("GET", "HEAD", "OPTIONS") or
                                         flow.request.headers.get("upgrade", "").lower() == "websocket"):
                flow.response = http.Response.make(403, b"read-only QA session", {
                    "content-type": "text/plain", "x-qa-read-only": "1"})
                return
        if (flow.request.scheme != "https" or flow.request.port != 443 or
            host not in ALLOWED or authority not in (host, host + ":443") or sni != host or
            len(host_headers) > 1 or any(h.lower() not in (host, host + ":443") for h in host_headers)):
            denied(flow)
    except Exception:
        denied(flow)
