from .base import *  # noqa: F401,F403

DEBUG = True

INSTALLED_APPS += ["debug_toolbar"]  # noqa: F405
MIDDLEWARE = ["debug_toolbar.middleware.DebugToolbarMiddleware"] + MIDDLEWARE  # noqa: F405
INTERNAL_IPS = ["127.0.0.1"]

# EMAIL_BACKEND is env-driven from base.py (console unless overridden in
# .env) so a real SMTP account can be tested locally without a code change.

# In dev, Next.js and Django run on different ports (127.0.0.1:8000 here,
# localhost:3000 there), proxied by next.config.mjs so the browser treats
# the API as same-origin. But the browser's Origin header still reflects
# its own tab -- localhost:3000 -- and Django's CSRF middleware checks that
# header against request.get_host() for *every* request from an already
# -authenticated session (DRF's SessionAuthentication only runs enforce_csrf
# once request.user exists, which is why register/login slide through but
# logout, comments, photo uploads and suggestions all 403 without this).
CSRF_TRUSTED_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]
