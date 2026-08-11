"""
Session authentication for the Next.js app.

Deliberately Django's own session, not a token. Both apps sit behind one
domain, so the session cookie already reaches the API; it is `HttpOnly`, so
no script can read it, and staff keep the same login for `/admin/` and
`/manage/`. There is one user table and one way in.

The client's only obligation is CSRF: call `/auth/csrf/` once, then send the
token back as `X-CSRFToken` on every write.

Email is the identifier a visitor types. Django's `User` still wants a
username, so one is derived and never shown.
"""

import re

from django.conf import settings
from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth import login as django_login
from django.contrib.auth import logout as django_logout
from django.contrib.auth import update_session_auth_hash
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core import signing
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import validate_email
from django.db import transaction
from django.middleware.csrf import get_token
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from accounts.emails import send_password_reset_email, send_verification_email
from accounts.tokens import read_verification_token
from core.i18n_content import DEFAULT_LANG, LANGUAGE_CODES

User = get_user_model()


def _username_for(email: str) -> str:
    """A stable, unique username derived from the email. Never displayed --
    `Profile.display_name` is what a reader sees."""
    base = re.sub(r"[^\w.@+-]", "", email.split("@")[0])[:120] or "visitor"
    candidate, n = base, 1
    while User.objects.filter(username=candidate).exists():
        n += 1
        suffix = str(n)
        candidate = f"{base[: 150 - len(suffix)]}{suffix}"
    return candidate


def _session_payload(request, user):
    profile = user.profile
    return {
        "authenticated": True,
        "username": user.username,
        "email": user.email,
        "name": profile.name,
        "initials": profile.initials,
        "is_staff": user.is_staff,
        "email_verified": profile.email_verified,
        "avatar": request.build_absolute_uri(profile.avatar.url) if profile.avatar else None,
    }


@api_view(["GET"])
@permission_classes([AllowAny])
@ensure_csrf_cookie
def csrf(request):
    """Sets the CSRF cookie and hands back the token to echo in the header."""
    return Response({"csrfToken": get_token(request)})


@api_view(["POST"])
@permission_classes([AllowAny])
def register(request):
    email = (request.data.get("email") or "").strip().lower()
    password = request.data.get("password") or ""
    display_name = (request.data.get("display_name") or "").strip()
    home_town = (request.data.get("home_town") or "").strip()

    errors = {}
    try:
        validate_email(email)
    except DjangoValidationError:
        errors["email"] = "That doesn't look like an email address."
    if email and User.objects.filter(email__iexact=email).exists():
        errors["email"] = "An account already uses that address. Try signing in."
    try:
        validate_password(password)
    except DjangoValidationError as exc:
        errors["password"] = list(exc.messages)
    if errors:
        return Response(errors, status=status.HTTP_400_BAD_REQUEST)

    with transaction.atomic():
        user = User.objects.create_user(
            username=_username_for(email), email=email, password=password
        )
        # The post_save signal in accounts.signals already made the profile.
        profile = user.profile
        profile.display_name = display_name
        profile.home_town = home_town
        profile.save(update_fields=["display_name", "home_town"])

    django_login(request, user)

    lang = request.data.get("lang")
    lang = lang if lang in LANGUAGE_CODES else DEFAULT_LANG
    send_verification_email(user, lang)

    return Response(_session_payload(request, user), status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([AllowAny])
def login_view(request):
    email = (request.data.get("email") or "").strip().lower()
    password = request.data.get("password") or ""

    # `authenticate` matches on username; look the account up by email first
    # so the visitor never has to know a username exists.
    match = User.objects.filter(email__iexact=email).first()
    user = authenticate(request, username=match.username, password=password) if match else None

    if user is None:
        return Response(
            {"detail": "That email and password don't match an account."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    django_login(request, user)
    return Response(_session_payload(request, user))


@api_view(["POST"])
@permission_classes([AllowAny])
def logout_view(request):
    django_logout(request)
    return Response({"authenticated": False})


@api_view(["POST"])
@permission_classes([AllowAny])
def verify_email(request):
    """
    `POST /api/v1/auth/verify-email/` -- the link from the email lands on
    the Next.js /verify-email page, which calls this with the token.

    AllowAny on purpose: the token itself proves which account this is for
    (it's signed, not guessable), so the visitor doesn't need an active
    session on *this* browser to confirm an address they read on another
    device.
    """
    token = request.data.get("token") or ""
    try:
        payload = read_verification_token(token)
    except signing.SignatureExpired:
        return Response({"detail": "That link has expired. Request a new one."}, status=400)
    except signing.BadSignature:
        return Response({"detail": "That link isn't valid."}, status=400)

    user = User.objects.filter(pk=payload["uid"], email__iexact=payload["email"]).first()
    if user is None:
        # The account was deleted, or the email changed since the link was
        # sent -- either way the token no longer points at anything real.
        return Response({"detail": "That link isn't valid."}, status=400)

    profile = user.profile
    if not profile.email_verified:
        profile.email_verified = True
        profile.save(update_fields=["email_verified"])
    return Response({"verified": True, "email": user.email})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def resend_verification(request):
    profile = request.user.profile
    if profile.email_verified:
        return Response({"detail": "That address is already verified."}, status=400)
    lang = request.data.get("lang")
    lang = lang if lang in LANGUAGE_CODES else DEFAULT_LANG
    send_verification_email(request.user, lang)
    return Response({"sent": True})


# ---------------------------------------------------------------------------
# Password reset
# ---------------------------------------------------------------------------
# Uses Django's own default_token_generator (the same one
# PasswordResetConfirmView relies on) rather than the signing scheme
# above: it folds the current password hash and last_login into the
# token, so unlike the email-verification token it goes invalid the
# moment it's used once, or the moment the password changes any other
# way -- exactly the property a reset link needs and verification doesn't.
@api_view(["POST"])
@permission_classes([AllowAny])
def request_password_reset(request):
    email = (request.data.get("email") or "").strip().lower()
    lang = request.data.get("lang")
    lang = lang if lang in LANGUAGE_CODES else DEFAULT_LANG

    user = User.objects.filter(email__iexact=email).first()
    if user is not None:
        uid = urlsafe_base64_encode(force_bytes(user.pk))
        token = default_token_generator.make_token(user)
        link = f"{settings.SITE_ORIGIN}/{lang}/reset-password?uid={uid}&token={token}"
        send_password_reset_email(user, link)

    # Same response whether or not the address has an account -- doesn't
    # confirm or deny one exists.
    return Response({"sent": True})


@api_view(["POST"])
@permission_classes([AllowAny])
def confirm_password_reset(request):
    uid = request.data.get("uid") or ""
    token = request.data.get("token") or ""
    password = request.data.get("password") or ""

    try:
        pk = force_str(urlsafe_base64_decode(uid))
        user = User.objects.get(pk=pk)
    except (TypeError, ValueError, OverflowError, User.DoesNotExist):
        return Response({"detail": "That link isn't valid."}, status=400)

    if not default_token_generator.check_token(user, token):
        return Response({"detail": "That link isn't valid or has expired."}, status=400)

    try:
        validate_password(password, user=user)
    except DjangoValidationError as exc:
        return Response({"password": list(exc.messages)}, status=400)

    user.set_password(password)
    user.save(update_fields=["password"])
    # Signing them in immediately keeps this consistent with the rest of
    # the auth flow: no extra step, no redirect back through /login/.
    django_login(request, user)
    return Response(_session_payload(request, user))


# ---------------------------------------------------------------------------
# Account settings -- change password, avatar
# ---------------------------------------------------------------------------
@api_view(["POST"])
@permission_classes([IsAuthenticated])
def change_password(request):
    current = request.data.get("current_password") or ""
    new = request.data.get("new_password") or ""

    if not request.user.check_password(current):
        return Response({"current_password": "That's not your current password."}, status=400)
    try:
        validate_password(new, user=request.user)
    except DjangoValidationError as exc:
        return Response({"new_password": list(exc.messages)}, status=400)

    request.user.set_password(new)
    request.user.save(update_fields=["password"])
    # set_password() changes the hash the session's auth check compares
    # against -- without this the visitor would be logged out by their own
    # password change.
    update_session_auth_hash(request, request.user)
    return Response({"changed": True})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def update_avatar(request):
    file = request.FILES.get("avatar")
    if not file:
        return Response({"detail": "No image was attached."}, status=400)

    profile = request.user.profile
    profile.avatar = file
    profile.save(update_fields=["avatar"])
    return Response({"avatar": request.build_absolute_uri(profile.avatar.url)})
